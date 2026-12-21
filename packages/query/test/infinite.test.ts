// Q-02 (infinite / cursor): a list read page by page. The pages live in the query
// cache under one key, so invalidate, clear() and gcTime apply to them as to any
// query. The rules this file pins:
// - the first page loads with `initialPageParam`; `getNextPageParam` says what
//   comes next (undefined / null: there is no next page);
// - a refetch (invalidate) reloads every page held, in order, from the first;
// - `maxPages` keeps memory bounded: the oldest pages are dropped;
// - a next page that arrives after the cached list changed (a refetch, an
//   optimistic setData, clear()) is dropped, never glued onto a stale list.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createQueryClient, infiniteQuery } from "../src/index.ts";

const flush = (): Promise<void> => new Promise((r) => setImmediate(r));

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

interface Page {
  items: number[];
  next?: number;
}
/** A server with `total` items, `size` per page, cursor = offset. */
function server(total: number, size = 2) {
  const calls: number[] = [];
  const fetchPage = async ({ pageParam }: { pageParam: number }): Promise<Page> => {
    calls.push(pageParam);
    const items = Array.from({ length: Math.max(0, Math.min(size, total - pageParam)) }, (_, i) => pageParam + i);
    return pageParam + size < total ? { items, next: pageParam + size } : { items };
  };
  return { calls, fetchPage };
}
const opts = { initialPageParam: 0, getNextPageParam: (last: Page) => last.next };

test("first page, then the next ones, until there is no next", async () => {
  const client = createQueryClient();
  const s = server(5);
  await createRoot(async (dispose) => {
    const list = infiniteQuery(client, ["items"], s.fetchPage, opts);
    assert.equal(list.isLoading(), true);
    assert.deepEqual(list.pages(), []);
    await flush();
    assert.deepEqual(list.pages().map((p) => p.items), [[0, 1]]);
    assert.equal(list.hasNextPage(), true);
    await list.fetchNextPage();
    await list.fetchNextPage();
    assert.deepEqual(list.pages().map((p) => p.items), [[0, 1], [2, 3], [4]]);
    assert.deepEqual(list.data()?.pageParams, [0, 2, 4]);
    assert.equal(list.hasNextPage(), false);
    await list.fetchNextPage();
    assert.deepEqual(s.calls, [0, 2, 4], "no request when there is no next page");
    dispose();
  });
});

test("isFetchingNextPage while the next page loads; two calls share one request", async () => {
  const client = createQueryClient();
  const gate = deferred<Page>();
  const calls: number[] = [];
  await createRoot(async (dispose) => {
    const list = infiniteQuery(
      client,
      ["k"],
      ({ pageParam }: { pageParam: number }) => (calls.push(pageParam), pageParam === 0 ? Promise.resolve({ items: [0], next: 1 }) : gate.promise),
      opts,
    );
    await flush();
    const a = list.fetchNextPage();
    const b = list.fetchNextPage();
    assert.equal(list.isFetchingNextPage(), true);
    gate.resolve({ items: [1] });
    await Promise.all([a, b]);
    assert.equal(list.isFetchingNextPage(), false);
    assert.deepEqual(calls, [0, 1], "the second call did not fetch the same page again");
    assert.deepEqual(list.pages().map((p) => p.items), [[0], [1]]);
    dispose();
  });
});

test("invalidate reloads every page held, in order, from the first", async () => {
  const client = createQueryClient();
  const s = server(10);
  await createRoot(async (dispose) => {
    const list = infiniteQuery(client, ["items"], s.fetchPage, opts);
    await flush();
    await list.fetchNextPage();
    await list.fetchNextPage();
    s.calls.length = 0;
    await client.invalidate(["items"]);
    assert.deepEqual(s.calls, [0, 2, 4], "three pages held, three reloaded, in order");
    assert.equal(list.pages().length, 3);
    dispose();
  });
});

test("maxPages keeps the newest pages; a refetch starts from the oldest one kept", async () => {
  const client = createQueryClient();
  const s = server(20);
  await createRoot(async (dispose) => {
    const list = infiniteQuery(client, ["items"], s.fetchPage, { ...opts, maxPages: 2 });
    await flush();
    await list.fetchNextPage();
    await list.fetchNextPage();
    assert.deepEqual(list.pages().map((p) => p.items), [[2, 3], [4, 5]], "the oldest page was dropped");
    assert.deepEqual(list.data()?.pageParams, [2, 4]);
    s.calls.length = 0;
    await client.invalidate(["items"]);
    assert.deepEqual(s.calls, [2, 4]);
    dispose();
  });
});

test("a next page that lands after a refetch replaced the list is dropped", async () => {
  const client = createQueryClient();
  const slow = deferred<Page>();
  let version = "v1";
  await createRoot(async (dispose) => {
    const list = infiniteQuery(
      client,
      ["k"],
      ({ pageParam }: { pageParam: number }) => (pageParam === 0 ? Promise.resolve({ items: [0], next: 1, v: version } as Page) : slow.promise),
      opts,
    );
    await flush();
    const next = list.fetchNextPage();
    version = "v2";
    client.setData(["k"], { pages: [{ items: [9], next: 1 }], pageParams: [0] }); // e.g. an optimistic edit
    slow.resolve({ items: [1] });
    await next;
    assert.deepEqual(list.pages().map((p) => p.items), [[9]], "the late page was not glued onto the old list");
    dispose();
  });
});

test("fetchNextPage does nothing while a refetch is in flight", async () => {
  const client = createQueryClient();
  let refetch = deferred<Page>();
  const calls: number[] = [];
  let first = true;
  await createRoot(async (dispose) => {
    const list = infiniteQuery(
      client,
      ["k"],
      ({ pageParam }: { pageParam: number }) => {
        calls.push(pageParam);
        if (first) return (first = false), Promise.resolve({ items: [0], next: 1 });
        return refetch.promise;
      },
      opts,
    );
    await flush();
    void client.invalidate(["k"]);
    assert.equal(list.isFetching(), true);
    const next = list.fetchNextPage();
    assert.deepEqual(calls, [0, 0], "no next-page request on top of the refetch");
    refetch.resolve({ items: [0], next: 1 });
    await next;
    await flush();
    refetch = deferred<Page>();
    dispose();
  });
});

test("ADR 0019: a next page of the old session never reaches the new one", async () => {
  const client = createQueryClient();
  const slow = deferred<Page>();
  let who = "alice";
  let seen: AbortSignal | undefined;
  await createRoot(async (dispose) => {
    const list = infiniteQuery(
      client,
      ["inbox"],
      ({ pageParam, signal }: { pageParam: number; signal: AbortSignal }) => {
        if (pageParam === 0) return Promise.resolve({ items: [who === "alice" ? 100 : 200], next: 1 });
        seen = signal;
        return slow.promise;
      },
      opts,
    );
    await flush();
    const next = list.fetchNextPage();
    who = "bob";
    client.clear();
    assert.equal(seen?.aborted, true, "the old session's request was told to stop");
    await flush();
    slow.resolve({ items: [101] }); // alice's second page, late
    await next;
    assert.deepEqual(list.pages().map((p) => p.items), [[200]], "bob sees only bob's first page");
    assert.equal(list.isFetchingNextPage(), false);
    dispose();
  });
});

test("a failed next page: nextPageError, the pages stay, a retry works", async () => {
  const client = createQueryClient();
  let fail = true;
  await createRoot(async (dispose) => {
    const list = infiniteQuery(
      client,
      ["k"],
      async ({ pageParam }: { pageParam: number }) => {
        if (pageParam === 1 && fail) throw new Error("503");
        return { items: [pageParam], next: pageParam + 1 };
      },
      opts,
    );
    await flush();
    await list.fetchNextPage(); // never rejects: the error is state
    assert.equal((list.nextPageError() as Error).message, "503");
    assert.deepEqual(list.pages().map((p) => p.items), [[0]]);
    fail = false;
    await list.fetchNextPage();
    assert.equal(list.nextPageError(), undefined, "a new attempt clears it");
    assert.deepEqual(list.pages().map((p) => p.items), [[0], [1]]);
    dispose();
  });
});

test("ADR 0019: a next page of the old session that fails shows no error in the new one", async () => {
  const client = createQueryClient();
  const slow = deferred<Page>();
  await createRoot(async (dispose) => {
    const list = infiniteQuery(
      client,
      ["inbox"],
      ({ pageParam }: { pageParam: number }) => (pageParam === 0 ? Promise.resolve({ items: [0], next: 1 }) : slow.promise),
      opts,
    );
    await flush();
    const next = list.fetchNextPage();
    client.clear();
    slow.reject(new Error("aborted with the old session"));
    await next;
    assert.equal(list.nextPageError(), undefined);
    dispose();
  });
});
