# @dxjs/query

Cached, deduped, **stale-while-revalidate** async queries for dxjs — the
signal-reactive answer to react-query, with key-based invalidation. Fetcher-agnostic
(any `({ signal }) => Promise`); no eval; built on `@dxjs/core`.

```ts
import { createQueryClient, query } from "@dxjs/query";

const client = createQueryClient();

// inside a component:
const todos = query(client, ["todos"], ({ signal }) => api.get("/todos", { signal }), { staleTime: 5000 });
todos.data();        // the value (reactive)
todos.isLoading();   // first load
todos.isFetching();  // any in-flight fetch
todos.refetch();

client.invalidate(["todos"]);         // refetch live observers (prefix match)
client.setData(["todos"], optimistic); // optimistic update
client.clear();                        // the session ended (logout, tenant switch)
```

- **Dedupe:** concurrent `query()` for one key share a single in-flight request.
- **Cache + SWR:** cached data shows immediately while a background refetch runs.
- **Invalidate by prefix:** `invalidate(["todos"])` also matches `["todos", 1]`.
- **Garbage collection:** an entry nobody observes is removed `gcTime` after its
  last observer left (default 5 minutes in a browser, `Infinity` on the server;
  `Infinity` never removes). When two users of a key ask different values, the
  longest is kept.
- **Session boundary:** `clear()` aborts every in-flight request (the `signal` the
  fetcher received), drops answers that arrive afterwards, forgets every cached
  value, and refetches the keys still on screen. Nothing of the previous user
  outlives it (ADR 0019).

## One key, one resource: define it once

A key names the data, so every variable the fetcher depends on belongs in the
key, and two places must not load the same key with different fetchers. When
they do, the last one to mount loads the data for everyone. Define key, fetcher
and options together, and take the fetcher's variables from the key it receives
([ADR 0022](../../docs/adr/0022-query-one-key-one-resource.md)):

```ts
import { queryOptions, query } from "@dxjs/query";

const user = (id: number) =>
  queryOptions(["user", id], ({ key, signal }) => api.get(`/users/${key[1]}`, { signal }), {
    staleTime: 30_000,
  });

const u = query(client, ...user(7));   // in a component
await client.prefetch(...user(8));     // anywhere else, the same definition
```

## Mutations: writes, optimistic update and rollback

`mutation()` declares a write. Its lifecycle is the one TanStack Query
documents: `onMutate` runs first (apply the optimistic change, and return what
the rollback needs), then `mutationFn`, then `onSuccess` or `onError`, then
`onSettled`. Callbacks that return a promise are awaited.

```ts
import { mutation } from "@dxjs/query";

const add = mutation(client, {
  mutationFn: (t: Todo, { signal }) => api.post("/todos", t, { signal }),
  onMutate: (t) => {
    client.cancel(["todos"]); // a refetch on the wire must not overwrite what follows
    const prev = client.getData<Todo[]>(["todos"]);
    client.setData(["todos"], [...(prev ?? []), t]);
    return { prev };
  },
  onError: (_err, _t, ctx) => client.setData(["todos"], ctx?.prev), // roll back
  onSettled: () => client.invalidate(["todos"]),                   // then reconcile
});

add.mutate(todo);   // from a click handler; a failure lands in add.error()
add.isPending();    // any call in flight
add.data();         // the latest call's result
await add.mutateAsync(todo); // rejects on failure
```

- **Never retried.** Repeating a write is the caller's decision.
- **The latest call wins.** With two calls in flight, `data()` is the latest
  call's result. An older call that settles later does not overwrite it.
- **Session boundary.** After `client.clear()`, the `signal` the mutation got is
  aborted and a call of the old session runs no callback: its rollback cannot
  write the previous user's snapshot onto the new user's screen. The handle
  shows nothing pending, no data and no error (ADR 0019).

## Infinite lists: `infiniteQuery()`

A list read page by page. The pages live in the cache under one key, so
`invalidate`, `clear()` and `gcTime` apply to them like any query.

```ts
import { infiniteQuery } from "@dxjs/query";

const feed = infiniteQuery(
  client,
  ["feed"],
  ({ pageParam, signal }) => api.get(`/feed?cursor=${pageParam}`, { signal }),
  { initialPageParam: "", getNextPageParam: (last) => last.nextCursor, maxPages: 10 },
);

feed.pages();              // the pages held, oldest first
feed.hasNextPage();
feed.fetchNextPage();      // never rejects: a failure is feed.nextPageError()
feed.isFetchingNextPage();
```

- **A refetch reloads every page held**, in order, from the oldest one held.
- **`maxPages`** drops the oldest pages, so a long scroll stays bounded.
- **A late page is never glued onto a stale list.** If the list changed while
  the next page was loading (a refetch, an optimistic `setData`, `clear()`), the
  page is dropped. Call `fetchNextPage()` again.
