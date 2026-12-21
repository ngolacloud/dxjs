// Q-02 (GC/TTL): an entry nobody observes was kept forever, so a long-lived SPA
// grew its cache with every key it ever visited. Now, as in TanStack Query, an
// entry with no observer is removed `gcTime` after its last observer left
// (default 5 minutes in a browser, Infinity on the server, Infinity = never).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createQueryClient, query } from "../src/index.ts";

const flush = (): Promise<void> => new Promise((r) => setImmediate(r));
const MIN = 60_000;

/** Mount a query under its own root; returns the root's disposer. */
function mounted<T>(client: ReturnType<typeof createQueryClient>, key: string, fetcher: () => Promise<T>, gcTime?: number) {
  return createRoot((dispose) => {
    query(client, [key], fetcher, gcTime === undefined ? {} : { gcTime });
    return dispose;
  });
}

test("an entry is removed gcTime after its last observer left, and refetched when mounted again", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  let calls = 0;
  const unmount = mounted(client, "k", async () => ++calls, 5 * MIN);
  await flush();
  assert.equal(client.getData(["k"]), 1);
  unmount();
  t.mock.timers.tick(5 * MIN - 1);
  assert.equal(client.getData(["k"]), 1, "kept while gcTime has not run out");
  t.mock.timers.tick(1);
  assert.equal(client.getData(["k"]), undefined, "removed when it ran out");
  const again = mounted(client, "k", async () => ++calls, 5 * MIN);
  await flush();
  assert.equal(calls, 2, "a new observer loads it again");
  again();
});

test("an observer that comes back within gcTime keeps the entry", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  mounted(client, "k", async () => "v", MIN)();
  await flush();
  t.mock.timers.tick(MIN / 2);
  const back = mounted(client, "k", async () => "v", MIN);
  t.mock.timers.tick(2 * MIN);
  assert.equal(client.getData(["k"]), "v", "the pending removal was cancelled");
  back();
});

test("with two observers, one leaving does not schedule the removal", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  const a = mounted(client, "k", async () => "v", MIN);
  const b = mounted(client, "k", async () => "v", MIN);
  await flush();
  a();
  t.mock.timers.tick(10 * MIN);
  assert.equal(client.getData(["k"]), "v");
  b();
  t.mock.timers.tick(MIN);
  assert.equal(client.getData(["k"]), undefined);
});

test("prefetch with nobody observing is collected too", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  await client.prefetch(["warm"], async () => "v", { gcTime: MIN });
  assert.equal(client.getData(["warm"]), "v");
  t.mock.timers.tick(MIN);
  assert.equal(client.getData(["warm"]), undefined);
});

test("gcTime: Infinity never collects; a delay past setTimeout's limit counts as Infinity", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  mounted(client, "inf", async () => "v", Infinity)();
  // 30 days: setTimeout would overflow its 32-bit delay and fire at once.
  mounted(client, "huge", async () => "v", 30 * 24 * 60 * MIN)();
  await flush();
  t.mock.timers.tick(1);
  assert.equal(client.getData(["huge"]), "v", "not removed at once by an overflowed timer");
  t.mock.timers.tick(24 * 60 * MIN);
  assert.equal(client.getData(["inf"]), "v");
  assert.equal(client.getData(["huge"]), "v");
});

test("default gcTime: 5 minutes in a browser, Infinity on the server", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const g = globalThis as { window?: unknown };
  assert.equal(g.window, undefined, "this test runs as on a server");
  const server = createQueryClient();
  mounted(server, "k", async () => "v")();
  await flush();
  t.mock.timers.tick(60 * MIN);
  assert.equal(server.getData(["k"]), "v", "on the server nothing is collected by default");

  g.window = globalThis;
  t.after(() => delete g.window);
  const browser = createQueryClient();
  mounted(browser, "k", async () => "v")();
  await flush();
  t.mock.timers.tick(5 * MIN - 1);
  assert.equal(browser.getData(["k"]), "v");
  t.mock.timers.tick(1);
  assert.equal(browser.getData(["k"]), undefined, "in a browser, 5 minutes");
});

test("a removal scheduled for an old entry does not remove the new entry of the same key", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  mounted(client, "k", async () => "old", MIN)(); // removal of the old entry scheduled
  await flush();
  client.clear(); // the old entry is gone; its timer is still out there
  const now = mounted(client, "k", async () => "new", 10 * MIN);
  await flush();
  t.mock.timers.tick(MIN);
  assert.equal(client.getData(["k"]), "new", "the observed new entry stays");
  now();
});

test("two users of a key with different gcTimes: the longest is kept", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  const long = mounted(client, "k", async () => "v", 10 * MIN);
  const short = mounted(client, "k", async () => "v", MIN);
  await flush();
  short();
  long();
  t.mock.timers.tick(MIN);
  assert.equal(client.getData(["k"]), "v", "the shorter gcTime did not shorten the other's");
  t.mock.timers.tick(9 * MIN);
  assert.equal(client.getData(["k"]), undefined);
});

test("leave, come back, leave again: the countdown starts from the last departure", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const client = createQueryClient();
  mounted(client, "k", async () => "v", MIN)(); // first departure at 0
  await flush();
  t.mock.timers.tick(MIN / 2);
  mounted(client, "k", async () => "v", MIN)(); // back and gone again at MIN/2
  t.mock.timers.tick(MIN / 2);
  assert.equal(client.getData(["k"]), "v", "the first departure's timer did not fire");
  t.mock.timers.tick(MIN / 2);
  assert.equal(client.getData(["k"]), undefined);
});
