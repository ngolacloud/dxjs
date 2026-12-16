// @dxjs/core — fine-grained reactive graph.
//
// A push-pull reactive system (signals + computeds + effects) in the style of
// Solid/"reactively": signal writes PUSH invalidation (mark observers), values
// are PULLed lazily and validated through a CHECK/DIRTY colouring so effects
// re-run only when a dependency's VALUE actually changed (glitch-free).
//
// Hard rules (carried from the StillJS audit): no eval / new Function anywhere,
// no globals leaked onto `window`, deterministic teardown (every effect/computed
// is owned and disposed), no setTimeout-based sequencing.

export type Accessor<T> = () => T;

/** A writable reactive value. Call with no args to read; see methods to write. */
export interface Signal<T> {
  (): T;
  /** Set a literal value, or pass a function to derive from the previous value. */
  (next: T | ((prev: T) => T)): T;
  /** Set a literal value (never treated as an updater). */
  set(next: T): T;
  /** Derive the next value from the previous one. */
  update(fn: (prev: T) => T): T;
  /** Read without creating a dependency. */
  peek(): T;
}

export type EqualsFn<T> = (a: T, b: T) => boolean;
export interface SignalOptions<T> {
  /** Custom equality; `false` disables memoisation (every write notifies). */
  equals?: EqualsFn<T> | false;
  /** A label for DevTools (only used when an inspector is installed). */
  name?: string;
}

const CLEAN = 0;
const CHECK = 1;
const DIRTY = 2;
type State = typeof CLEAN | typeof CHECK | typeof DIRTY;

interface Scope {
  owned: Node[] | null;
  cleanups: Array<() => void> | null;
  parent: Node | null; // enclosing owner at creation (for error-boundary walk)
  errorHandlers: Array<(err: unknown) => void> | null;
  ignored: boolean; // this node (and its descendants) are hidden from the inspector
  context: ContextLink | null; // the provided values active when this node was created
}

interface Node extends Scope {
  value: unknown;
  fn: (() => unknown) | null; // null => plain signal (never recomputes)
  state: State;
  sources: Set<Node> | null; // dependencies (computations only)
  observers: Set<Node> | null; // dependents
  equals: EqualsFn<unknown>;
  effect: boolean;
  init: boolean; // a computed has produced at least one value
  disposed: boolean;
  queued: boolean;
  inspect: InspectNode | null; // dev inspector handle; null unless instrumented
}

// --- dev instrumentation (zero-cost when no inspector is installed) ---------
/** A stable handle a DevTools inspector sees for one reactive node. */
export interface InspectNode {
  readonly id: number;
  readonly kind: "signal" | "computed" | "effect";
  readonly name?: string;
}
/** Observe the reactive graph. Install via `setInspector` (dev-only). Nodes
 *  created while an inspector is set get a stable `InspectNode`; production code
 *  (no inspector) never allocates one, so the hot path is a single null check. */
export interface DxInspector {
  onCreate?(node: InspectNode): void;
  onUpdate?(node: InspectNode, value: unknown): void;
  onRun?(node: InspectNode): void;
  onDispose?(node: InspectNode): void;
}
let inspector: DxInspector | null = null;
let nextNodeId = 0;
let instrumentPaused = false;
/** Install (or clear with `null`) the reactive-graph inspector. */
export function setInspector(next: DxInspector | null): void {
  inspector = next;
}
/** Run `fn` with instrumentation suppressed: nodes created inside (and, via owner
 *  inheritance, their descendants — even ones created later) are invisible to the
 *  inspector. Use it to mount DevTools' own UI so it does not observe itself. */
export function withoutInspector<T>(fn: () => T): T {
  const prev = instrumentPaused;
  instrumentPaused = true;
  try {
    return fn();
  } finally {
    instrumentPaused = prev;
  }
}
function instrument(node: Node, kind: InspectNode["kind"], name?: string): void {
  if (!inspector || node.ignored) return;
  const handle: InspectNode = { id: ++nextNodeId, kind, name };
  node.inspect = handle;
  inspector.onCreate?.(handle);
}

// --- reactive context (module-scoped; never on window) --------------------
let Listener: Node | null = null; // the computation currently tracking reads
let CurrentScope: Scope | null = null; // the owner for new computations / cleanups
let batchDepth = 0;
const queue: Node[] = [];
let flushing = false;

// --- dependency-injection context (bound to the owner tree) ----------------
// `provide` prepends a link to an immutable chain; every node records the chain
// active when it is created and reinstates it whenever it runs. So `inject`
// inside a re-run — a list row added later, a branch shown later — reads what was
// provided around the code that CREATED the computation, not whatever happens to
// be on the call stack when a signal fires. Immutable links mean a snapshot is
// just a pointer: nothing to copy, nothing to restore but the pointer.
interface ContextLink {
  readonly id: symbol;
  readonly value: unknown;
  readonly next: ContextLink | null;
}
let CurrentContext: ContextLink | null = null;

/** @internal Run `fn` with `value` provided for the context `id` (see context.ts). */
export function provideContext<R>(id: symbol, value: unknown, fn: () => R): R {
  const prev = CurrentContext;
  CurrentContext = { id, value, next: prev };
  try {
    return fn();
  } finally {
    CurrentContext = prev;
  }
}

/** @internal The innermost value provided for `id`, or `missing`. */
export function readContext(id: symbol, missing: unknown): unknown {
  for (let l = CurrentContext; l; l = l.next) if (l.id === id) return l.value;
  return missing;
}

/**
 * Snapshot the provided context active right now. The returned function runs
 * `fn` under that snapshot — `inject` reads it, and computations created inside
 * capture it — then restores whatever was active before.
 *
 * Computations need none of this: they keep the context they were created under.
 * Use it for work that resumes OUTSIDE the reactive graph and builds UI there: a
 * promise callback (a lazy route's `import()`), a timer, a message handler.
 */
export function captureContext(): <T>(fn: () => T) => T {
  const snapshot = CurrentContext;
  return <T>(fn: () => T): T => {
    const prev = CurrentContext;
    CurrentContext = snapshot;
    try {
      return fn();
    } finally {
      CurrentContext = prev;
    }
  };
}

const identityFalse = (): boolean => false;

function makeNode<T>(
  value: T | undefined,
  fn: (() => unknown) | null,
  effect: boolean,
  options?: SignalOptions<T>,
): Node {
  const equals =
    options && options.equals === false
      ? identityFalse
      : (options && options.equals) || (Object.is as EqualsFn<unknown>);
  return {
    value,
    fn,
    state: CLEAN,
    sources: null,
    observers: null,
    equals: equals as EqualsFn<unknown>,
    effect,
    init: false,
    disposed: false,
    queued: false,
    owned: null,
    cleanups: null,
    parent: CurrentScope as Node | null, // the enclosing owner at creation time
    errorHandlers: null,
    inspect: null,
    // Hidden from the inspector if created under withoutInspector, or if the
    // enclosing owner is itself hidden (so a whole subtree stays invisible).
    ignored: instrumentPaused || !!(CurrentScope && (CurrentScope as Node).ignored),
    context: CurrentContext,
  };
}

function own(node: Node): void {
  if (CurrentScope) (CurrentScope.owned ||= []).push(node);
}

// --- reads / writes -------------------------------------------------------
function readNode(node: Node): unknown {
  if (node.fn && !node.effect) updateIfNecessary(node); // refresh a computed
  if (Listener) {
    (Listener.sources ||= new Set()).add(node);
    (node.observers ||= new Set()).add(Listener);
  }
  return node.value;
}

function writeNode(node: Node, next: unknown): unknown {
  if (node.equals(node.value, next)) return node.value;
  node.value = next;
  if (node.inspect) inspector?.onUpdate?.(node.inspect, next);
  if (node.observers) for (const o of node.observers) markStale(o, DIRTY);
  if (!batchDepth) flush();
  return node.value;
}

// --- invalidation (push) --------------------------------------------------
function markStale(node: Node, state: State): void {
  if (node.state < state) {
    const wasClean = node.state === CLEAN;
    node.state = state;
    if (wasClean) {
      if (node.effect) enqueue(node);
      else if (node.observers) for (const o of node.observers) markStale(o, CHECK);
    }
  }
}

function enqueue(node: Node): void {
  if (!node.queued) {
    node.queued = true;
    queue.push(node);
  }
}

// --- validation / recompute (pull) ---------------------------------------
function updateIfNecessary(node: Node): void {
  if (node.state === CLEAN) return;
  if (node.state === CHECK && node.sources) {
    for (const s of node.sources) {
      if (s.fn && !s.effect) updateIfNecessary(s);
      // `updateIfNecessary(s)` can escalate THIS node to DIRTY through an aliased
      // write (see `update`), which TS's flow-narrowing can't see — widen to read.
      if ((node.state as State) === DIRTY) break;
    }
  }
  if (node.state === DIRTY) update(node);
  node.state = CLEAN;
}

function update(node: Node): void {
  cleanupNode(node, false); // run cleanups + unlink old sources (keep the node)
  const prevListener = Listener;
  const prevScope = CurrentScope;
  const prevContext = CurrentContext;
  Listener = node;
  CurrentScope = node;
  CurrentContext = node.context;
  let result: unknown;
  let threw = false;
  let error: unknown;
  try {
    result = node.fn!();
  } catch (e) {
    threw = true;
    error = e;
  } finally {
    Listener = prevListener;
    CurrentScope = prevScope;
    CurrentContext = prevContext;
  }
  if (threw) {
    // A partial run may have created child nodes before throwing. Dispose them so
    // a HANDLED error leaves no orphaned/leaked effects: otherwise they stay live
    // until a re-run that may never come (the dep set is also truncated to what was
    // read before the throw — an inherent limit of a partial read; see report L6).
    if (node.owned) {
      for (const child of node.owned) disposeNode(child);
      node.owned = null;
    }
    // Route to the nearest error boundary (onError) up the owner tree; if none,
    // rethrow so it surfaces to the caller (a write's flush or the initial run).
    if (!runErrorHandlers(node, error)) throw error;
    return;
  }
  if (node.inspect) inspector?.onRun?.(node.inspect);
  if (node.effect) {
    // An effect may return a cleanup function (run before the next pass/dispose).
    if (typeof result === "function") (node.cleanups ||= []).push(result as () => void);
  } else if (!node.init || !node.equals(node.value, result)) {
    node.value = result;
    node.init = true;
    if (node.inspect) inspector?.onUpdate?.(node.inspect, result);
    // The value changed: escalate observers straight to DIRTY (they are already
    // CHECK from the push phase, so no re-propagation/scheduling is needed here).
    if (node.observers) for (const o of node.observers) if (o.state < DIRTY) o.state = DIRTY;
  }
}

// --- error boundaries -----------------------------------------------------
/** Walk from `node` up the owner tree to the nearest scope with error handlers;
 * run them (untracked) and report handled. Returns false if none exists. */
function runErrorHandlers(node: Node, err: unknown): boolean {
  let s: Node | null = node;
  while (s) {
    const hs = s.errorHandlers;
    if (hs && hs.length) {
      untrack(() => {
        for (const h of hs) h(err);
      });
      return true;
    }
    s = s.parent;
  }
  return false;
}

// --- teardown -------------------------------------------------------------
function cleanupNode(node: Node, dispose: boolean): void {
  if (node.owned) {
    for (const child of node.owned) disposeNode(child);
    node.owned = null;
  }
  if (node.cleanups) {
    for (const fn of node.cleanups) fn();
    node.cleanups = null;
  }
  if (node.sources) {
    for (const s of node.sources) s.observers && s.observers.delete(node);
    node.sources = null;
  }
  if (dispose) {
    node.disposed = true;
    if (node.observers) {
      for (const o of node.observers) o.sources && o.sources.delete(node);
      node.observers = null;
    }
  }
}

function disposeNode(node: Node): void {
  if (!node.disposed) {
    if (node.inspect) inspector?.onDispose?.(node.inspect);
    cleanupNode(node, true);
  }
}

// --- scheduler ------------------------------------------------------------
const LOOP_LIMIT = 1_000_000;
function flush(): void {
  if (flushing || batchDepth) return;
  flushing = true;
  // Isolate each effect: an effect that throws with no error boundary must not
  // abort the flush and strand the effects queued behind it (they would keep
  // queued=true/DIRTY, turning every future markStale/enqueue into a no-op — a
  // permanent freeze). We drain the whole queue, then surface the FIRST unhandled
  // error after the flush, exactly like Solid's per-effect error isolation.
  let firstError: unknown;
  let hasError = false;
  try {
    let i = 0;
    for (; i < queue.length; i++) {
      if (i > LOOP_LIMIT) throw new Error("dxjs: potential infinite update loop");
      const node = queue[i]!; // loop-bounded by queue.length; entries are never undefined
      node.queued = false;
      if (!node.disposed) {
        try {
          updateIfNecessary(node);
        } catch (err) {
          if (!hasError) {
            hasError = true;
            firstError = err;
          }
        }
      }
    }
  } finally {
    queue.length = 0;
    flushing = false;
  }
  if (hasError) throw firstError;
}

// --- public API -----------------------------------------------------------
/** Create a writable reactive value. */
export function signal<T>(value: T, options?: SignalOptions<T>): Signal<T> {
  const node = makeNode(value, null, false, options);
  if (inspector) {
    instrument(node, "signal", options?.name);
    // Seed the initial value so DevTools shows it before the first write.
    if (node.inspect) inspector.onUpdate?.(node.inspect, value);
  }
  const s = ((...args: [] | [T | ((prev: T) => T)]): T => {
    if (args.length === 0) return readNode(node) as T;
    const a = args[0];
    const next = typeof a === "function" ? (a as (p: T) => T)(node.value as T) : a;
    return writeNode(node, next) as T;
  }) as Signal<T>;
  s.set = (next: T): T => writeNode(node, next) as T;
  s.update = (fn: (prev: T) => T): T => writeNode(node, fn(node.value as T)) as T;
  s.peek = (): T => node.value as T;
  return s;
}

/** Create a memoised derived value; recomputes only when a dependency changes. */
export function computed<T>(fn: () => T, options?: SignalOptions<T>): Accessor<T> {
  const node = makeNode<T>(undefined, fn as () => unknown, false, options);
  node.state = DIRTY;
  own(node);
  if (inspector) instrument(node, "computed", options?.name);
  return (): T => readNode(node) as T;
}

/**
 * Run a side effect now and again whenever a tracked dependency's value
 * changes. Returns a disposer. The effect may return a cleanup function.
 */
export function effect(fn: () => void | (() => void), name?: string): () => void {
  const node = makeNode(undefined, fn as () => unknown, true);
  node.state = DIRTY;
  own(node);
  if (inspector) instrument(node, "effect", name);
  if (batchDepth) enqueue(node);
  else updateIfNecessary(node); // run synchronously to collect deps
  return (): void => disposeNode(node);
}

/** Batch multiple writes into a single effect flush. */
export function batch<T>(fn: () => T): T {
  if (batchDepth) return fn();
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    flush();
  }
}

/** Read reactive values inside `fn` without subscribing to them. */
export function untrack<T>(fn: () => T): T {
  const prev = Listener;
  Listener = null;
  try {
    return fn();
  } finally {
    Listener = prev;
  }
}

/** Register a cleanup for the current owner (effect, computed, or root). */
export function onCleanup(fn: () => void): void {
  if (CurrentScope) (CurrentScope.cleanups ||= []).push(fn);
}

/**
 * Register an error handler on the current owner scope — an error boundary. An
 * error thrown by a descendant effect/computed propagates up the owner tree to
 * the nearest handler (which runs untracked). With no handler the error is
 * rethrown to the caller. Register it BEFORE the work it should guard.
 */
export function onError(handler: (err: unknown) => void): void {
  if (CurrentScope) ((CurrentScope as Node).errorHandlers ||= []).push(handler);
}

/**
 * Create a disposable reactive scope. `fn` receives a `dispose` that tears down
 * every effect/computed/cleanup created within — deterministic teardown.
 */
export function createRoot<T>(fn: (dispose: () => void) => T): T {
  const scope = makeNode(undefined, null, false);
  const prevListener = Listener;
  const prevScope = CurrentScope;
  Listener = null;
  CurrentScope = scope;
  try {
    return fn(() => disposeNode(scope));
  } finally {
    Listener = prevListener;
    CurrentScope = prevScope;
  }
}
