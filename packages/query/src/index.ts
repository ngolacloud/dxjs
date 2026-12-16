// @dxjs/query — cached, deduped, stale-while-revalidate async queries.
//
// The signal-reactive answer to react-query: a QueryClient holds a key→entry
// cache; `query()` subscribes an observer to an entry, returns its data/error/
// fetching as signals, and triggers a fetch only when the entry is stale.
// Concurrent queries for the same key share ONE in-flight promise (dedupe). Cached
// data is returned immediately while a background refetch runs (stale-while-
// revalidate). `invalidate(key)` marks entries stale and refetches live ones.
//
// No eval, no globals on window; built on @dxjs/core signals. Fetcher-agnostic —
// pass any `() => Promise<T>` (fetch, a @dxjs/transport Client, gRPC, …).

import { signal, onCleanup, untrack, type Accessor } from "@dxjs/core";

/** A query key: a string, or an array serialised deterministically. */
export type QueryKey = string | readonly unknown[];

/** What a fetcher receives. `signal` aborts when the client's session ends
 *  ({@link QueryClient.clear}); pass it to `fetch` so the old request is cancelled.
 *  `key` is the query's own key: take the fetcher's variables from it, so the key
 *  always describes what is loaded (ADR 0022). */
export interface QueryContext {
  signal: AbortSignal;
  key: QueryKey;
}

/** Loads the data of one key. Fetchers that ignore the context stay valid. */
export type Fetcher<T> = (ctx: QueryContext) => Promise<T>;

export interface QueryOptions<T> {
  /** Seed the cache before the first fetch resolves. */
  initialData?: T;
  /** How long (ms) cached data is considered fresh; within it, no refetch on a
   *  new observer. Default 0 (always revalidate on mount). Use Infinity to pin. */
  staleTime?: number;
  /** How long (ms) an entry nobody observes stays in the cache before it is
   *  removed (Q-02). Default 5 minutes in a browser and Infinity on the server,
   *  as in TanStack Query; Infinity never removes. A delay past setTimeout's
   *  limit (about 24 days) counts as Infinity: the timer would fire at once.
   *  When two users of a key ask different values, the longest is kept. */
  gcTime?: number;
}

/** The reactive handle a `query()` returns. Call it (or `.data()`) for the value. */
export interface Query<T> extends Accessor<T | undefined> {
  data: Accessor<T | undefined>;
  error: Accessor<unknown>;
  /** True until the first successful (or failed) load completes. */
  isLoading: Accessor<boolean>;
  /** True whenever a fetch (initial or background) is in flight. */
  isFetching: Accessor<boolean>;
  /** Force a refetch of this key now. */
  refetch(): Promise<void>;
}

interface Entry<T = unknown> {
  key: string;
  data: ReturnType<typeof signal<T | undefined>>;
  error: ReturnType<typeof signal<unknown>>;
  isFetching: ReturnType<typeof signal<boolean>>;
  hasData: ReturnType<typeof signal<boolean>>;
  qkey: QueryKey; // the key as given (handed to the fetcher)
  fetcher: Fetcher<T>;
  promise: Promise<void> | null; // in-flight (for dedupe)
  // The in-flight request's controller. A settling request whose controller is no
  // longer this one was superseded (clear() ended its session): it writes nothing.
  ctl: AbortController | null;
  updatedAt: number; // ms epoch of last successful load (0 = never/stale)
  observers: number;
  staleTime: number;
  gcTime: number;
  gc?: ReturnType<typeof setTimeout>; // the pending removal, while nobody observes
}

export interface QueryClient {
  /** Mark matching entries stale and refetch those with live observers.
   *  A string/array key matches by prefix (so ["todos"] invalidates
   *  ["todos", 1], ["todos", 2], …). */
  invalidate(key: QueryKey): Promise<void>;
  /** Warm the cache for `key` without an observer. */
  prefetch<T>(key: QueryKey, fetcher: Fetcher<T>, options?: QueryOptions<T>): Promise<void>;
  /** Read cached data for `key` without subscribing (undefined if absent). */
  getData<T>(key: QueryKey): T | undefined;
  /** Write cached data for `key` (optimistic updates); notifies observers. */
  setData<T>(key: QueryKey, data: T): void;
  /** Abort the in-flight fetches of matching keys (prefix match, as in
   *  `invalidate`); their late answers are dropped and the cached data stays.
   *  Call it in a mutation's `onMutate` before writing the optimistic value, so a
   *  refetch already on the wire cannot overwrite it. */
  cancel(key: QueryKey): void;
  /** End the session: call it when the identity changes (logout, another
   *  tenant). In-flight requests are aborted and their late answers dropped;
   *  every cached value is forgotten. Queries still mounted show no data
   *  (`isLoading()` again) and refetch under the new session; entries nobody
   *  observes are removed. (ADR 0019) */
  clear(): void;
  /** @internal The current session: aborted by `clear()`. Reactive. */
  _session(): AbortSignal;
  /** @internal */
  _query<T>(key: QueryKey, fetcher: Fetcher<T>, options?: QueryOptions<T>): Query<T>;
}

/** Deterministic string key (stable across property order for plain objects).
 *  A plain object is serialised as `{ o: sorted [key,value] pairs }`: rebuilding via
 *  `o[k] = …` lets a `__proto__`-named key hit the prototype setter and vanish (so
 *  `{["__proto__"]:"a"}` collapsed and collided), while a BARE pair-array would make
 *  an object alias an array-of-pairs (`[{a:1}]` vs `[[["a",1]]]`). The `{o:…}` wrapper
 *  keeps every own key (incl. `__proto__`) as data AND keeps objects structurally
 *  distinct from arrays (braces vs brackets). (Audit L8) */
export function keyOf(key: QueryKey): string {
  if (typeof key === "string") return key;
  return JSON.stringify(key, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? { o: Object.keys(v as Record<string, unknown>).sort().map((k) => [k, (v as Record<string, unknown>)[k]]) }
      : v,
  );
}

const now = (): number => (typeof Date !== "undefined" ? Date.now() : 0);

/** Create a query client (one cache). Pass it to {@link query}. */
export function createQueryClient(): QueryClient {
  const cache = new Map<string, Entry>();
  const session = signal(new AbortController());

  const ensure = <T>(qkey: QueryKey, fetcher: Fetcher<T>, o: QueryOptions<T>): Entry<T> => {
    const { staleTime = 0, initialData } = o;
    // On the server there is no "later": the client is per request (Infinity).
    const gcTime = o.gcTime ?? (typeof window === "undefined" ? Infinity : 300_000);
    const key = keyOf(qkey);
    let e = cache.get(key) as Entry<T> | undefined;
    if (!e) {
      e = {
        key,
        qkey,
        data: signal<T | undefined>(initialData),
        error: signal<unknown>(undefined),
        isFetching: signal(false),
        hasData: signal(initialData !== undefined),
        fetcher,
        promise: null,
        ctl: null,
        updatedAt: initialData !== undefined ? now() : 0,
        observers: 0,
        staleTime,
        gcTime,
      };
      cache.set(key, e as Entry);
    } else {
      // One key names one resource, so any fetcher of it loads the same data: the
      // latest closure is kept. Define key and fetcher together (queryOptions) so
      // they cannot drift apart (ADR 0022).
      e.fetcher = fetcher;
      e.staleTime = staleTime;
      // Two users of a key may ask different gcTimes: the longest is kept, so
      // nobody's entry goes earlier than asked (as in TanStack Query).
      e.gcTime = Math.max(e.gcTime, gcTime);
    }
    return e;
  };

  // Schedule the removal of an entry nobody observes. The timer removes only
  // this entry object: after clear(), the same key may name a new one.
  const collect = (e: Entry): void => {
    clearTimeout(e.gc);
    if (!(e.gcTime <= 0x7fffffff)) return;
    e.gc = setTimeout(() => e.observers || cache.get(e.key) !== e || cache.delete(e.key), e.gcTime);
    (e.gc as { unref?: () => void }).unref?.(); // never keep a Node process alive
  };

  const runFetch = <T>(e: Entry<T>): Promise<void> => {
    if (e.promise) return e.promise; // dedupe concurrent fetches for this key
    const ctl = new AbortController();
    e.ctl = ctl;
    untrack(() => e.isFetching.set(true));
    const current = (): boolean => e.ctl === ctl;
    const p = e
      .fetcher({ signal: ctl.signal, key: e.qkey })
      .then(
        (d) => {
          if (!current()) return; // a previous session's answer: drop it
          untrack(() => {
            e.data.set(d);
            e.hasData.set(true);
            e.error.set(undefined);
            e.updatedAt = now();
          });
        },
        (err) => {
          if (current()) untrack(() => e.error.set(err));
        },
      )
      .finally(() => {
        if (!current()) return;
        e.ctl = null;
        e.promise = null;
        untrack(() => e.isFetching.set(false));
      });
    e.promise = p;
    return p;
  };

  const isStale = <T>(e: Entry<T>): boolean => e.updatedAt === 0 || now() - e.updatedAt >= e.staleTime;

  const client: QueryClient = {
    async invalidate(key) {
      const prefix = keyOf(key);
      const jobs: Promise<void>[] = [];
      for (const e of cache.values()) {
        if (matchesPrefix(e.key, prefix)) {
          e.updatedAt = 0; // stale
          if (e.observers > 0) jobs.push(runFetch(e));
        }
      }
      await Promise.all(jobs);
    },
    async prefetch(key, fetcher, options = {}) {
      const e = ensure(key, fetcher, options);
      collect(e as Entry);
      if (isStale(e)) await runFetch(e);
    },
    getData(key) {
      const e = cache.get(keyOf(key));
      return e ? (untrack(() => e.data()) as never) : undefined;
    },
    setData(key, data) {
      const k = keyOf(key);
      const e = cache.get(k);
      if (e) {
        untrack(() => {
          e.data.set(data);
          e.hasData.set(true);
          e.updatedAt = now();
        });
      }
    },
    cancel(key) {
      const prefix = keyOf(key);
      for (const e of cache.values()) {
        const ctl = e.ctl;
        if (ctl && matchesPrefix(e.key, prefix)) {
          e.ctl = null; // first: the answer of this request is now ignored
          e.promise = null;
          untrack(() => e.isFetching.set(false));
          ctl.abort();
        }
      }
    },
    _session: () => session().signal,
    clear() {
      const live: Entry[] = [];
      for (const [k, e] of cache) {
        const ctl = e.ctl;
        e.ctl = null; // first: whatever the old request does now is ignored
        e.promise = null;
        e.updatedAt = 0;
        ctl?.abort();
        if (e.observers > 0) live.push(e);
        else cache.delete(k);
      }
      const old = session.peek();
      untrack(() => {
        session.set(new AbortController()); // mutations of the old session settle into nothing
        for (const e of live) {
          e.data.set(undefined);
          e.error.set(undefined);
          e.hasData.set(false);
          e.isFetching.set(false);
        }
      });
      old.abort();
      for (const e of live) void runFetch(e);
    },
    _query<T>(key: QueryKey, fetcher: Fetcher<T>, options: QueryOptions<T> = {}): Query<T> {
      const e = ensure(key, fetcher, options);
      e.observers++;
      onCleanup(() => {
        e.observers--;
        collect(e as Entry);
      });
      // Trigger a (deduped) fetch if the entry is stale. SWR: any cached data is
      // already exposed via e.data while this runs in the background.
      if (isStale(e)) void runFetch(e);

      const q = (() => e.data()) as Query<T>;
      q.data = () => e.data();
      q.error = () => e.error();
      q.isFetching = () => e.isFetching();
      q.isLoading = () => e.isFetching() && !e.hasData();
      q.refetch = () => {
        e.updatedAt = 0;
        return runFetch(e);
      };
      return q;
    },
  };
  return client;
}

/** Prefix match for array keys: ["todos"] matches ["todos",1] etc. */
function matchesPrefix(entryKey: string, prefix: string): boolean {
  if (prefix.endsWith("]")) {
    // array prefix: strip the closing bracket so ["todos"] → ["todos" matches ["todos",1]
    const open = prefix.slice(0, -1);
    return entryKey === prefix || entryKey.startsWith(open + ",") || entryKey === open + "]";
  }
  return entryKey === prefix;
}

/**
 * Observe an async query. Returns a reactive {@link Query}; reads of `.data()`
 * (or calling it) subscribe the caller. Cached + deduped + stale-while-revalidate
 * via `client`. Call inside a component so its observer is released on unmount.
 */
/**
 * Define a query once — its key, the fetcher that loads it, and its options —
 * and use the definition everywhere: `query(client, ...def)`,
 * `client.prefetch(...def)`. One key names one resource; two places that write
 * the key and fetcher separately can drift apart, and then whichever mounts last
 * loads the data for everyone (F97). This is the `queryOptions` pattern TanStack
 * Query documents. (ADR 0022)
 *
 * ```ts
 * const user = (id: number) =>
 *   queryOptions(["user", id], ({ key, signal }) => api.get(`/users/${key[1]}`, { signal }));
 * const u = query(client, ...user(7));
 * ```
 */
export function queryOptions<T, K extends QueryKey = QueryKey>(
  key: K,
  fetcher: (ctx: QueryContext & { key: K }) => Promise<T>,
  options?: QueryOptions<T>,
): readonly [key: K, fetcher: Fetcher<T>, options?: QueryOptions<T>] {
  return [key, fetcher as Fetcher<T>, options] as const;
}

export function query<T>(
  client: QueryClient,
  key: QueryKey,
  fetcher: Fetcher<T>,
  options?: QueryOptions<T>,
): Query<T> {
  return client._query(key, fetcher, options);
}

/** What a mutation function receives. `signal` aborts when the client's session
 *  ends ({@link QueryClient.clear}). */
export interface MutationContext {
  signal: AbortSignal;
}

/** One write to the server, with the TanStack Query lifecycle: `onMutate` runs
 *  first (apply the optimistic change there, and return what `onError` needs to
 *  roll it back); then `mutationFn`; then `onSuccess` or `onError`; then
 *  `onSettled`. Callbacks that return a promise are awaited. A mutation is never
 *  retried: repeating a write is the caller's decision (Gate zero T-04). */
export interface MutationOptions<V, R, C = unknown> {
  mutationFn: (vars: V, ctx: MutationContext) => Promise<R>;
  onMutate?: (vars: V) => C | Promise<C>;
  onSuccess?: (data: R, vars: V, context: C | undefined) => unknown;
  onError?: (error: unknown, vars: V, context: C | undefined) => unknown;
  onSettled?: (data: R | undefined, error: unknown, vars: V, context: C | undefined) => unknown;
}

/** The reactive handle {@link mutation} returns. */
export interface Mutation<V, R> {
  /** Run the mutation; the promise rejects on failure. */
  mutateAsync(vars: V): Promise<R>;
  /** Run the mutation from an event handler: a failure lands in `error()`, not
   *  as an unhandled rejection. */
  mutate(vars: V): void;
  /** True while any call of this mutation is in flight. */
  isPending: Accessor<boolean>;
  /** The result of the latest call that succeeded (an older call settling later
   *  does not overwrite it). */
  data: Accessor<R | undefined>;
  /** The error of the latest call, if it failed. */
  error: Accessor<unknown>;
  /** Forget the last result and error. */
  reset(): void;
}

interface MutationState<R> {
  s: AbortSignal; // the session these values belong to
  n: number; // calls in flight
  data?: R;
  error?: unknown;
}

/**
 * Declare a write. The session boundary of ADR 0019 holds for writes too: after
 * `client.clear()`, a call of the old session runs no callback (its rollback would
 * write the old user's snapshot onto the new user's screen), and the handle shows
 * nothing pending, no data and no error.
 *
 * ```ts
 * const add = mutation(client, {
 *   mutationFn: (t: Todo, { signal }) => api.post("/todos", t, { signal }),
 *   onMutate: (t) => {
 *     client.cancel(["todos"]);
 *     const prev = client.getData<Todo[]>(["todos"]);
 *     client.setData(["todos"], [...(prev ?? []), t]);
 *     return { prev };
 *   },
 *   onError: (_e, _t, ctx) => client.setData(["todos"], ctx?.prev),
 *   onSettled: () => client.invalidate(["todos"]),
 * });
 * ```
 */
export function mutation<V, R, C = unknown>(client: QueryClient, o: MutationOptions<V, R, C>): Mutation<V, R> {
  const st = signal<MutationState<R>>({ s: untrack(client._session), n: 0 });
  // The state of another session reads as empty, reactively: clear() swaps the session signal.
  const cur = (): MutationState<R> | undefined => {
    const v = st();
    return v.s === client._session() ? v : undefined;
  };
  const write = (s: AbortSignal, p: (v: MutationState<R>) => Partial<MutationState<R>>): void => {
    const v = st.peek();
    if (v.s === s) st.set({ ...v, ...p(v) });
  };
  let seq = 0;
  const mutateAsync = async (vars: V): Promise<R> => {
    const s = untrack(client._session);
    const id = ++seq;
    untrack(() => {
      const v = st.peek();
      st.set(v.s === s ? { ...v, n: v.n + 1, error: undefined } : { s, n: 1 });
    });
    let ctx: C | undefined;
    try {
      let r: R;
      try {
        ctx = await o.onMutate?.(vars);
        s.throwIfAborted();
        r = await o.mutationFn(vars, { signal: s });
        s.throwIfAborted();
      } catch (e) {
        if (!s.aborted) {
          await o.onError?.(e, vars, ctx);
          await o.onSettled?.(undefined, e, vars, ctx);
          if (id === seq) untrack(() => write(s, () => ({ error: e })));
        }
        throw e;
      }
      await o.onSuccess?.(r, vars, ctx);
      await o.onSettled?.(r, undefined, vars, ctx);
      if (id === seq) untrack(() => write(s, () => ({ data: r })));
      return r;
    } finally {
      untrack(() => write(s, (v) => ({ n: v.n - 1 })));
    }
  };
  return {
    mutateAsync,
    mutate: (vars) => void mutateAsync(vars).catch(() => {}),
    isPending: () => (cur()?.n ?? 0) > 0,
    data: () => cur()?.data,
    error: () => cur()?.error,
    reset: () => untrack(() => write(st.peek().s, () => ({ data: undefined, error: undefined }))),
  };
}

/** The cached value of an infinite query: the pages held and the param of each. */
export interface InfiniteData<T, P> {
  pages: T[];
  pageParams: P[];
}

export interface InfiniteQueryOptions<T, P> extends QueryOptions<InfiniteData<T, P>> {
  /** The param of the first page (an offset, a cursor, a page number). */
  initialPageParam: P;
  /** The param of the page after `last`; `undefined` or `null` when there is none. */
  getNextPageParam: (last: T, pages: T[]) => P | undefined | null;
  /** Keep at most this many pages: the oldest are dropped, so a long scroll does
   *  not hold every page it ever loaded. */
  maxPages?: number;
}

/** The reactive handle {@link infiniteQuery} returns. */
export interface InfiniteQuery<T, P> extends Query<InfiniteData<T, P>> {
  /** The pages held, oldest first (empty until the first one loads). */
  pages: Accessor<T[]>;
  hasNextPage: Accessor<boolean>;
  isFetchingNextPage: Accessor<boolean>;
  /** Why the last `fetchNextPage` failed; cleared by the next attempt. */
  nextPageError: Accessor<unknown>;
  /** Load the next page and append it. Never rejects (the failure is
   *  `nextPageError()`); does nothing without a next page or while a fetch of
   *  this key is in flight. */
  fetchNextPage(): Promise<void>;
}

/**
 * Observe a list read page by page (Gate zero Q-02). The pages live in the cache
 * under `key`, so `invalidate`, `clear()` and `gcTime` apply to them as to any
 * query; a refetch reloads every page held, in order, from the first one held.
 * A next page that arrives after the cached list changed (a refetch, an
 * optimistic `setData`, `clear()`) is dropped instead of glued onto a stale list.
 *
 * ```ts
 * const feed = infiniteQuery(client, ["feed"], ({ pageParam, signal }) => api.get(`/feed?cursor=${pageParam}`, { signal }), {
 *   initialPageParam: "",
 *   getNextPageParam: (last) => last.nextCursor,
 *   maxPages: 10,
 * });
 * ```
 */
export function infiniteQuery<T, P>(
  client: QueryClient,
  key: QueryKey,
  fetchPage: (ctx: QueryContext & { pageParam: P }) => Promise<T>,
  options: InfiniteQueryOptions<T, P>,
): InfiniteQuery<T, P> {
  const { initialPageParam, getNextPageParam, maxPages = Infinity } = options;
  const next = (d: InfiniteData<T, P> | undefined): P | undefined | null =>
    d?.pages.length ? getNextPageParam(d.pages[d.pages.length - 1]!, d.pages) : undefined;
  const keep = (pages: T[], pageParams: P[]): InfiniteData<T, P> =>
    pages.length > maxPages ? { pages: pages.slice(-maxPages), pageParams: pageParams.slice(-maxPages) } : { pages, pageParams };

  // A refetch reloads as many pages as are held, from the oldest one held.
  const fetcher: Fetcher<InfiniteData<T, P>> = async (ctx) => {
    const held = client.getData<InfiniteData<T, P>>(key);
    const pages: T[] = [];
    const pageParams: P[] = [];
    let param: P | undefined | null = held?.pageParams.length ? held.pageParams[0] : initialPageParam;
    for (let i = 0; i < Math.max(1, held?.pages.length ?? 0) && param != null; i++) {
      pages.push(await fetchPage({ ...ctx, pageParam: param }));
      pageParams.push(param);
      param = getNextPageParam(pages[i]!, pages);
    }
    return keep(pages, pageParams);
  };

  const q = query(client, key, fetcher, options) as InfiniteQuery<T, P>;
  const fetchingNext = signal(false);
  const nextError = signal<unknown>(undefined);
  let inFlight: Promise<void> | undefined;
  q.pages = () => q.data()?.pages ?? [];
  q.hasNextPage = () => next(q.data()) != null;
  q.isFetchingNextPage = () => fetchingNext();
  q.nextPageError = () => nextError();
  q.fetchNextPage = () => {
    const from = client.getData<InfiniteData<T, P>>(key);
    const param = next(from);
    if (inFlight || param == null || untrack(q.isFetching)) return inFlight ?? Promise.resolve();
    const session = untrack(client._session);
    untrack(() => {
      fetchingNext.set(true);
      nextError.set(undefined);
    });
    return (inFlight = fetchPage({ signal: session, key, pageParam: param })
      .then(
        (page) => {
          // The list changed under us (a refetch, a setData, clear() of the
          // session): this page belongs nowhere.
          if (client.getData(key) === from) {
            client.setData(key, keep([...from!.pages, page], [...from!.pageParams, param]));
          }
        },
        (e) => void (session.aborted || untrack(() => nextError.set(e))),
      )
      .finally(() => {
        inFlight = undefined;
        untrack(() => fetchingNext.set(false));
      }));
  };
  return q;
}
