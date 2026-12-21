// Session boundary of the query cache (ADR 0019, Gate zero S-01 / Q-04).
//
// `clear()` is what an app calls when the identity changes (logout, switching
// tenant). Each test below pins one way data from the previous session could
// outlive that call. Five of them were red before the fix (F98, the late answer,
// the late failure, the request nobody could cancel).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createQueryClient, query } from "../src/index.ts";

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** A promise the test resolves by hand: the "server" answers when told to. */
function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void } {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

test("F98: clear() empties the screen of a query that is still mounted", async () => {
  const client = createQueryClient();
  let who = "alice";
  await createRoot(async (dispose) => {
    const q = query(client, ["me"], async () => who);
    await tick();
    assert.equal(q.data(), "alice");
    who = "bob";
    client.clear();
    assert.equal(q.data(), undefined, "the previous user's data left the screen at once");
    assert.equal(q.isLoading(), true, "and the handle says it is loading again");
    await tick();
    assert.equal(q.data(), "bob", "the live handle refetched under the new session");
    dispose();
  });
});

test("F98: after clear(), invalidate and setData still reach a live handle", async () => {
  const client = createQueryClient();
  let n = 0;
  await createRoot(async (dispose) => {
    const q = query(client, ["z"], async () => ++n);
    await tick();
    client.clear();
    await tick();
    const before = n;
    await client.invalidate(["z"]);
    assert.equal(n, before + 1, "invalidate ran the fetcher of the live handle");
    assert.equal(q.data(), n);
    client.setData(["z"], 99);
    assert.equal(q.data(), 99, "setData reached the live handle");
    dispose();
  });
});

test("clear() drops entries nobody observes (nothing to refetch, nothing kept)", async () => {
  const client = createQueryClient();
  let calls = 0;
  await client.prefetch(["warm"], async () => (calls++, "old"));
  assert.equal(client.getData(["warm"]), "old");
  client.clear();
  await tick();
  assert.equal(client.getData(["warm"]), undefined);
  assert.equal(calls, 1, "an unobserved entry is not refetched");
});

test("a response from the previous session does not repopulate the new one", async () => {
  const client = createQueryClient();
  const slowA = deferred<string>();
  let fetches = 0;
  await createRoot(async (dispose) => {
    const q = query(client, ["me"], () => (++fetches === 1 ? slowA.promise : Promise.resolve("bob")));
    client.clear(); // identity changes while A's request is in flight
    await tick();
    assert.equal(q.data(), "bob");
    slowA.resolve("alice"); // A's answer arrives late
    await tick();
    await tick();
    assert.equal(q.data(), "bob", "the late answer of the old session was dropped");
    assert.equal(q.isFetching(), false, "and it did not leave the handle stuck fetching");
    dispose();
  });
});

test("a failure from the previous session does not land on the new one", async () => {
  const client = createQueryClient();
  let rejectA!: (e: unknown) => void;
  let fetches = 0;
  await createRoot(async (dispose) => {
    const q = query(client, ["me"], () =>
      ++fetches === 1 ? new Promise<string>((_r, j) => (rejectA = j)) : Promise.resolve("bob"),
    );
    client.clear();
    await tick();
    rejectA(new Error("401 for alice"));
    await tick();
    assert.equal(q.error(), undefined);
    assert.equal(q.data(), "bob");
    dispose();
  });
});

test("clear() aborts the requests of the previous session", async () => {
  const client = createQueryClient();
  const seen: AbortSignal[] = [];
  await createRoot(async (dispose) => {
    query(client, ["me"], ({ signal }) => {
      seen.push(signal);
      return new Promise<string>(() => {}); // never answers
    });
    assert.equal(seen.length, 1);
    assert.equal(seen[0]!.aborted, false);
    client.clear();
    assert.equal(seen[0]!.aborted, true, "the old request was cancelled, not left to finish");
    assert.equal(seen.length, 2, "the live handle asked again");
    assert.equal(seen[1]!.aborted, false);
    dispose();
  });
});

test("the old request settling does not cancel the new session's request", async () => {
  const client = createQueryClient();
  const a = deferred<string>();
  const b = deferred<string>();
  let fetches = 0;
  await createRoot(async (dispose) => {
    const q = query(client, ["me"], () => (++fetches === 1 ? a.promise : b.promise));
    client.clear(); // both requests are now in flight: A (old) and B (new)
    a.resolve("alice"); // A settles first
    await tick();
    assert.equal(q.isFetching(), true, "B is still in flight and the handle says so");
    b.resolve("bob");
    await tick();
    assert.equal(q.data(), "bob", "B's answer was kept, not taken for a stale one");
    assert.equal(q.isFetching(), false);
    dispose();
  });
});
