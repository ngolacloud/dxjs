// ADR 0022 (Reversa F97, owner's decision E7). One key names one resource, so the
// key and the fetcher that loads it are defined once, together. That is the
// documented rule of TanStack Query ("include it in your query key" for every
// variable the query function depends on) and SWR (a fetcher closing over a value
// missing from the key is "incorrect"). `queryOptions` is the place to do it, and
// the fetcher receives its key, so the variables it needs come FROM the key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createQueryClient, query, queryOptions } from "../src/index.ts";

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

test("the fetcher receives its key, so its variables come from the key", async () => {
  const client = createQueryClient();
  const seen: unknown[] = [];
  await createRoot(async (dispose) => {
    const q = query(client, ["user", 7], ({ key }) => (seen.push(key), Promise.resolve(`user ${(key as [string, number])[1]}`)));
    await tick();
    assert.equal(q.data(), "user 7");
    assert.deepEqual(seen, [["user", 7]]);
    dispose();
  });
});

test("queryOptions defines key, fetcher and options once, for query and prefetch alike", async () => {
  const client = createQueryClient();
  let calls = 0;
  const user = (id: number) =>
    queryOptions(["user", id], async ({ key }) => (calls++, { id: (key as [string, number])[1] }), { staleTime: Infinity });

  await client.prefetch(...user(3));
  assert.equal(calls, 1);
  await createRoot(async (dispose) => {
    const q = query(client, ...user(3));
    await tick();
    assert.deepEqual(q.data(), { id: 3 });
    assert.equal(calls, 1, "the prefetched entry is fresh under the same definition: no second fetch");
    const other = query(client, ...user(4));
    await tick();
    assert.deepEqual(other.data(), { id: 4 });
    assert.equal(calls, 2);
    dispose();
  });
});

test("queryOptions without options still spreads into query()", async () => {
  const client = createQueryClient();
  await createRoot(async (dispose) => {
    const q = query(client, ...queryOptions("plain", async () => 1));
    await tick();
    assert.equal(q.data(), 1);
    dispose();
  });
});
