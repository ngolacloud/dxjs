// @dxjs/component/router — a small History-API router with NESTED routes,
// shared LAYOUTS and per-route LOADERS.
//
// Routes form a tree; a URL matches a CHAIN of routes (root layout → … → leaf).
// A layout renders `Outlet()` where its active child mounts. Navigating between
// sibling children re-mounts only the child — the shared layout (and its signals)
// is preserved, because each depth has its own reactive slot keyed by that
// level's own path/params. A `loader(ctx)` runs on activation and exposes its
// result reactively as `ctx.data()` (undefined until it resolves).
//
// Matching `/users/:id` style patterns; the current match is a signal; the
// outlet swaps the mounted component on navigation (disposing the previous one —
// no leaked effects/listeners). Routes may be lazy (`load: () => import(...)`).
//
// Guards are UX-only: they decide what to SHOW. Authorization is always enforced
// by the backend (the StillJS audit's SEC-007 lesson) — never trust a guard.

import {
  signal,
  effect,
  createRoot,
  onCleanup,
  createContext,
  provide,
  inject,
  captureContext,
  type Accessor,
} from "@dxjs/core";
import { html, type TemplateResult } from "@dxjs/dom";
import { mount, type Component } from "./index.ts";

/** Decode a path segment, falling back to the raw value on a malformed escape.
 *  `decodeURIComponent("%E0%A4")` throws `URIError`; an attacker-shaped URL must
 *  not crash the router, so a bad escape yields the undecoded segment. (Audit L3) */
function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}

/** Per-level context passed to a route's component. `data()` is this level's
 *  loader result (undefined until it resolves, or when there is no loader);
 *  `error()` is what the loader threw or rejected with — a 403 the screen can
 *  show as "forbidden", instead of an empty `data()` (S-03). */
export interface RouteContext<P extends Record<string, string> = Record<string, string>> {
  path: string;
  /** Decoded params. Declare the ones a component reads with
   *  `RouteContext<PathParams<"/users/:id">>` (RT-04). */
  params: P;
  query: URLSearchParams;
  data: Accessor<unknown>;
  error: Accessor<unknown>;
  /** Aborted when this level leaves the screen — the user navigated elsewhere, a
   *  guard blocked, the router was disposed — so a slow loader can cancel its
   *  fetch (RT-03). A level the outlet keeps mounted keeps it live. */
  signal: AbortSignal;
}

// --- typed paths (RT-04) -----------------------------------------------------
type SegName<S extends string> = S extends `:${infer N}` ? N : S extends "*" ? "rest" : never;
type Names<P extends string> = P extends `${infer H}/${infer T}` ? SegName<H> | Names<T> : SegName<P>;
/** The params of a route pattern, read segment by segment as the router reads
 *  them: `PathParams<"/orgs/:org/files/*">` is `{ org: string; rest: string }`.
 *  A pattern only known at run time (`string`) gives `Record<string, string>`. */
export type PathParams<P extends string> = string extends P ? Record<string, string> : { [K in Names<P>]: string };
type HrefArgs<P extends string> = string extends P
  ? [params: Record<string, string>]
  : [Names<P>] extends [never]
    ? []
    : [params: PathParams<P>];

/** The param a segment of a pattern introduces: `:id` is "id", `*` is "rest"; "" for neither. */
const nameOf = (seg: string): string => (seg[0] === ":" ? seg.slice(1) : seg === "*" ? "rest" : "");

/** Build a URL from a route pattern: each value is encoded, so it cannot add a
 *  path segment, a query or a fragment, and the router reads back exactly that
 *  value. `*` takes `rest`, whose slashes are kept. A missing param throws: the
 *  types reject it, and plain JS gets an error instead of "undefined" in the URL.
 *
 * ```ts
 * router.navigate(href("/users/:id", { id: user.id }));
 * ```
 */
export function href<P extends string>(pattern: P, ...[params]: HrefArgs<P>): string {
  return pattern
    .split("/")
    .map((seg) => {
      const name = nameOf(seg);
      if (!name) return seg;
      const v = (params as Record<string, unknown> | undefined)?.[name];
      // Missing, or a name only inherited from Object.prototype ("constructor").
      if (v == null || typeof v === "function") throw new Error(`href: "${name}" missing for ${pattern}`);
      // `rest` keeps its slashes; any other value is one segment.
      return (seg === "*" ? String(v).split("/") : [String(v)]).map(encodeURIComponent).join("/");
    })
    .join("/");
}

/** A guard returns true (allow), false (block), or a path string (redirect) —
 *  or a promise of one (RT-02): the screen that was there stays until it answers,
 *  `router.pending()` is true meanwhile, and a newer navigation discards the
 *  verdict and aborts `ctx.signal`. A guard that rejects blocks the navigation;
 *  the rejection is `router.error()`. */
export type Guard = (ctx: RouteContext) => boolean | string | Promise<boolean | string>;

export interface Route {
  path: string;
  /** A synchronous component… */
  component?: Component<RouteContext>;
  /** …or a lazy one for code-splitting. */
  load?: () => Promise<{ default: Component<RouteContext> }>;
  /** Runs once every guard of the matched chain has let the navigation through
   *  (never for a blocked or redirected route — ADR 0021); its result is exposed
   *  as `ctx.data()` and its failure as `ctx.error()` (reactive). Loaders of the
   *  chain start together. A guard therefore cannot read `ctx.data()`. */
  loader?: (ctx: RouteContext) => unknown | Promise<unknown>;
  guard?: Guard;
  /** `document.title` while this route is on screen. A function may read
   *  `ctx.data()` or a translation: the title follows. The deepest level that has
   *  one wins. */
  title?: string | ((ctx: RouteContext) => string);
  /** Child routes, mounted into this route's `Outlet()` (makes it a layout). */
  children?: Route[];
}

export interface RouterOptions {
  /** Path to redirect to when nothing matches or a guard blocks. */
  fallback?: string;
  /** After a navigation (a link, `navigate`, back or forward), move the focus to the
   *  first element that matches in the part of the page that changed: `true` is
   *  "h1". A screen reader then says the new page, and Tab starts from it. Not on the
   *  first load, and not when no level is mounted (only the query changed). */
  focus?: boolean | string;
}

/** One level of the matched chain (root layout first, leaf last). */
export interface MatchLevel {
  route: Route;
  ctx: RouteContext;
  /** Remount identity for this level: its own path + its own param values. Two
   *  navigations with the same key at a level keep that level mounted. */
  key: string;
}

export interface Match {
  route: Route;
  ctx: RouteContext;
}

export interface Router {
  /** Reactive current LEAF match (null before the first resolve or when blocked). */
  current: Accessor<Match | null>;
  /** Reactive full matched chain (root → leaf). */
  matches: Accessor<MatchLevel[]>;
  navigate(to: string, opts?: { replace?: boolean }): void;
  /** Why the last navigation did not land where it was sent: a redirect loop
   *  between guards (stopped after 10 redirects), the rejection of an async
   *  guard, a lazy route whose chunk failed to load, or — with no fallback, or a
   *  fallback that does not land either — a guard that blocked it or a path no
   *  route matches (F14). Undefined when it landed. */
  error: Accessor<unknown>;
  /** True while a navigation waits for an async guard (RT-02). */
  pending: Accessor<boolean>;
  /** Mount the matched chain into `host`; returns a disposer. */
  outlet(host: Element): () => void;
  dispose(): void;
}

// --- context (so a layout's Outlet knows which depth to render) ------------
interface RouterCtxValue {
  matches: Accessor<MatchLevel[]>;
  depth: number;
  /** Report why a level could not be shown (a lazy chunk that failed). */
  fail: (e: unknown) => void;
  /** A level is mounted in `host`. */
  shown: (lvl: MatchLevel, host: Element) => void;
}
const RouterContext = createContext<RouterCtxValue | null>(null);

// Reactively mount chain level `rc.depth` into `host`, keyed so an unchanged level
// is NOT remounted (shared-layout preservation). The router's outlet uses it at
// depth 0, a layout's Outlet() at its own depth. Must run inside an owner.
function mountAt(host: Element, rc: RouterCtxValue): void {
  let disposeCur: (() => void) | undefined;
  let curKey: string | undefined;
  let gen = 0;
  const stop = effect(() => {
    const lvl = rc.matches()[rc.depth];
    const key = lvl?.key;
    if (key === curKey) return; // same identity → keep this level mounted
    curKey = key;
    const token = ++gen;
    disposeCur?.();
    disposeCur = undefined;
    if (!lvl) return;
    const childCtx: RouterCtxValue = { ...rc, depth: rc.depth + 1 };
    const place = (comp: Component<RouteContext>): void => {
      if (token !== gen) return;
      disposeCur = provide(RouterContext, childCtx, () => mount(comp, host, lvl.ctx));
      rc.shown(lvl, host);
    };
    if (lvl.route.component) place(lvl.route.component);
    else if (lvl.route.load) {
      // The import settles outside the graph: resume under this effect's
      // context, so the route sees what the app provided around the outlet.
      const resume = captureContext();
      // A chunk that fails to load (gone after a deploy, network down) is the
      // router's error, so the app can say why the screen is empty (RT-05) —
      // unless the user already moved on.
      lvl.route.load().then(
        (mod) => resume(() => place(mod.default)),
        (e) => token === gen && rc.fail(e),
      );
    }
  });
  onCleanup(() => {
    stop();
    disposeCur?.();
  });
}

// --- pattern compilation + tree flattening --------------------------------
interface Flat {
  chain: Route[];
  pattern: string;
  /** Param names introduced at each chain level (parallel to `chain`). */
  levelNames: string[][];
}

/** Depth-first flatten the route tree into one entry per LEAF (a route with no
 *  children), carrying its full pattern and ancestor chain. */
function flatten(routes: Route[], prefix: string, chain: Route[]): Flat[] {
  const out: Flat[] = [];
  for (const r of routes) {
    const full = prefix + "/" + r.path; // `compile` skips the empty segments
    const nextChain = [...chain, r];
    if (r.children?.length) {
      out.push(...flatten(r.children, full, nextChain));
    } else {
      out.push({ chain: nextChain, pattern: full, levelNames: nextChain.map((c) => c.path.split("/").map(nameOf).filter(Boolean)) });
    }
  }
  return out;
}

function compile(pattern: string): RegExp {
  let rx = "^";
  for (const seg of pattern.split("/")) {
    if (seg === "") continue;
    rx += "/" + (seg[0] === ":" ? "([^/]+)" : seg === "*" ? "(.*)" : seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  }
  return new RegExp(rx + "/?$");
}

interface Compiled extends Flat {
  re: RegExp;
  names: string[];
}

const thenable = <T>(x: T | Promise<T>): x is Promise<T> => typeof (x as Promise<T> | undefined)?.then === "function";

/** Create a router over the given (possibly nested) routes. Resolves eagerly. */
export function createRouter(routes: Route[], options: RouterOptions = {}): Router {
  const compiled: Compiled[] = flatten(routes, "", []).map((f) => {
    // The capture groups follow the pattern's segments: each level's own names, in order.
    return { ...f, re: compile(f.pattern), names: f.levelNames.flat() };
  });
  const matchesSig = signal<MatchLevel[]>([]);
  const errorSig = signal<unknown>(undefined);
  const pendingSig = signal(false);
  // `drop` releases the levels of the navigation waiting for an async guard, and
  // identifies it: a newer navigation or dispose() replaces it, so the verdict of
  // the old one sees `drop !== release` and does nothing.
  let drop: (() => void) | undefined;
  const settle = (): void => {
    drop = undefined;
    pendingSig.set(false);
  };
  // Each level's AbortController, kept off the public MatchLevel shape.
  const ctls = new WeakMap<MatchLevel, AbortController>();
  // The levels mounted so far, root first: a lazy one is not until its chunk is here.
  const mounted = signal<MatchLevel[]>([]);
  const stopTitle = effect(() => {
    const l = mounted().filter((x) => x.route.title).pop();
    const title = l?.route.title;
    if (title) document.title = typeof title === "string" ? title : title(l!.ctx);
  });
  // What to focus once the navigation is on screen, if anything.
  let focus: string | false | undefined;
  let started = false;
  const shown = (l: MatchLevel, host: Element): void => {
    mounted.set(matchesSig.peek().filter((x) => x === l || mounted.peek().includes(x)));
    // A nested level mounts before its layout is in the document: the layout looks for both.
    const el = focus && host.isConnected && host.querySelector<HTMLElement>(focus);
    if (el) {
      focus = "";
      if (el.tabIndex < 0) el.setAttribute("tabindex", "-1"); // focusable by script, not a Tab stop
      el.focus();
    }
  };
  // Swap the chain on screen, aborting every level that leaves it (RT-03).
  const commit = (next: MatchLevel[]): void => {
    for (const l of matchesSig.peek()) if (!next.includes(l)) ctls.get(l)?.abort();
    matchesSig.set(next);
  };

  // Builds the matched chain WITHOUT running anything; `load` starts the loaders.
  // The caller runs the guards first and calls `load` only when every guard has
  // let the navigation through: a blocked or redirected route fetches nothing
  // (ADR 0021, F12).
  function buildLevels(
    c: Compiled,
    m: RegExpExecArray,
    pathname: string,
    query: URLSearchParams,
  ): { levels: MatchLevel[]; load: (from: number) => void } {
    const params: Record<string, string> = {};
    c.names.forEach((n, i) => {
      params[n] = safeDecode(m[i + 1] ?? "");
    });
    const loads: Array<(() => void) | undefined> = [];
    const levels = c.chain.map((route, i) => {
      const data = signal<unknown>(undefined);
      const error = signal<unknown>(undefined);
      const ctl = new AbortController();
      const ctx: RouteContext = { path: pathname, params, query, data: () => data(), error: () => error(), signal: ctl.signal };
      // The loader's result flows into ctx.data() reactively, and its failure into
      // ctx.error() — never swallowed into "no data".
      const loader = route.loader;
      loads[i] = loader && (() => {
        try {
          const out = loader(ctx);
          if (thenable(out)) {
            // A rejection caused by our own abort is a cancel, not a failure to show.
            out.then((v) => data.set(v), (e) => ctl.signal.aborted || error.set(e));
          } else {
            data.set(out);
          }
        } catch (e) {
          error.set(e);
        }
      });
      const own = c.levelNames[i] ?? [];
      const key = route.path + "|" + own.map((n) => params[n]).join(",");
      const level: MatchLevel = { route, ctx, key };
      ctls.set(level, ctl);
      return level;
    });
    // The loaders from level `from` down start together (in parallel), root first.
    return { levels, load: (from) => loads.slice(from).forEach((run) => run?.()) };
  }

  // Guards may redirect, and a redirect resolves again: two guards sending the user
  // to each other recursed until the stack overflowed. Each navigation counts its
  // hops and stops a loop after MAX_REDIRECTS (S-03).
  const MAX_REDIRECTS = 10;
  const resolve = (hops = 0): void => {
    drop?.();
    settle();
    if (hops === 0) {
      errorSig.set(undefined);
      focus = started && (options.focus === true ? "h1" : options.focus);
    }
    // No location on a server: "/".
    const { pathname = "/", search = "" } = (globalThis as { location?: Partial<Location> }).location ?? {};
    const query = new URLSearchParams(search);
    const fallback = (blocked: boolean): void => {
      if (options.fallback && pathname !== options.fallback) go(options.fallback, true, hops + 1);
      else {
        // Nothing mounts — but say why, so the app can show a 403/404 state instead
        // of an empty screen (F14). Whoever already said why keeps the word: a
        // redirect loop and a rejected guard both set their own error first.
        commit([]);
        if (errorSig.peek() === undefined) {
          errorSig.set(new Error(`router: ${blocked ? "blocked" : "no route matches"} ${pathname}`));
        }
      }
    };
    for (const c of compiled) {
      const m = c.re.exec(pathname);
      if (!m) continue;
      const { levels, load } = buildLevels(c, m, pathname, query);
      // None of these levels is on screen yet: releasing them aborts their signals.
      const release = (): void => levels.forEach((l) => ctls.get(l)?.abort());
      // Apply one verdict; true means "go on to the next guard".
      const judge = (verdict: boolean | string): boolean => {
        if (verdict !== false && typeof verdict !== "string") return true;
        release();
        if (typeof verdict !== "string") fallback(true);
        else if (hops < MAX_REDIRECTS) go(verdict, true, hops + 1);
        else {
          errorSig.set(new Error(`router: redirect loop — more than ${MAX_REDIRECTS} redirects, last at ${pathname}`));
          fallback(true);
        }
        return false;
      };
      // Guards run root → leaf; the first to block/redirect wins. An async verdict
      // resumes the walk where it stopped, unless a newer navigation took over.
      const walk = (from: number): void => {
        for (let i = from; i < levels.length; i++) {
          const verdict = levels[i]!.route.guard?.(levels[i]!.ctx);
          if (thenable(verdict)) {
            drop = release;
            pendingSig.set(true);
            verdict.then(
              (v) => drop === release && (settle(), judge(v) && walk(i + 1)),
              (e) => drop === release && (settle(), errorSig.set(e), judge(false)),
            );
            return;
          }
          if (!judge(verdict as boolean | string)) return;
        }
        // A level whose key matches the one already held, from the root down, is
        // the level the outlet keeps mounted: keep it — same ctx, no second fetch
        // into a ctx no one would display. Only the levels that change load.
        const held = matchesSig.peek();
        let kept = 0;
        while (kept < levels.length && held[kept]?.key === levels[kept]!.key) levels[kept] = held[kept]!, kept++;
        load(kept); // every guard said yes: only now fetch
        commit(levels);
      };
      walk(0);
      return;
    }
    fallback(false);
  };

  function go(to: string, replace: boolean | undefined, hops: number): void {
    (globalThis as { history?: History }).history?.[replace ? "replaceState" : "pushState"](null, "", to);
    resolve(hops);
  }
  function navigate(to: string, opts: { replace?: boolean } = {}): void {
    go(to, opts.replace, 0);
  }

  const onPop = (): void => resolve();
  // Absent on a server, where the router resolves once and listens to nothing.
  const win = globalThis as unknown as Partial<Window>;
  win.addEventListener?.("popstate", onPop);
  resolve();
  started = true;

  function outlet(host: Element): () => void {
    return createRoot((dispose) => {
      mountAt(host, { matches: () => matchesSig(), depth: 0, fail: (e) => errorSig.set(e), shown });
      return dispose;
    });
  }

  const current = (): Match | null => {
    const ms = matchesSig();
    const leaf = ms[ms.length - 1];
    return leaf ? { route: leaf.route, ctx: leaf.ctx } : null;
  };

  return {
    current,
    matches: () => matchesSig(),
    navigate,
    error: () => errorSig(),
    pending: () => pendingSig(),
    outlet,
    dispose() {
      win.removeEventListener?.("popstate", onPop);
      drop?.(); // a verdict still on its way lands nowhere
      settle();
      commit([]);
      stopTitle();
    },
  };
}

/** A layout's child slot. Place it in a layout's view (`html`…${Outlet()}…``)
 *  and the router mounts the active child route here, preserving THIS layout
 *  across sibling-child navigations. Resolves its depth from the router context,
 *  so it only works inside a routed component. */
export function Outlet(): TemplateResult {
  const rc = inject(RouterContext);
  return html`<dx-outlet
    ref=${(host: Element): void => {
      // Owned by the enclosing layout's root (we are inside its mount), so this
      // slot is torn down with the layout.
      if (rc) mountAt(host, rc);
    }}
  ></dx-outlet>`;
}
