// F91 (Reversa, seiva) and ADR 0018: a dead event stream is not silence. The
// handle reports status and error, reopens with backoff, revalidates what it
// governs after a gap (events were missed), and stops at `failed` on a failure no
// retry can fix.
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createQueryClient, query } from "@dxjs/query";
import { method, embeddedAdapter, transportError } from "@dxjs/transport";
import { liveInvalidation, type SeivaEvent, type LiveStatus } from "../src/index.ts";

const events = method<unknown, SeivaEvent>({ id: "events.stream", kind: "serverStream" });
const wait = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms));
const fast = { backoff: 1, maxBackoff: 5 };
/** Stop the handle when the test ends, pass or fail: a failing assertion must
 *  report, not leave a reconnect loop holding the process open. */
const owned = <H extends { stop(): void }>(t: TestContext, h: H): H => (t.after(() => h.stop()), h);

/** A stream whose n-th opening runs scripts[n] (the last one repeats). */
function scripted(scripts: Array<() => AsyncGenerator<SeivaEvent>>) {
  let opens = 0;
  const t = embeddedAdapter({ invoke: () => scripts[Math.min(opens++, scripts.length - 1)]!() });
  return { t, opens: () => opens };
}
const until = async (cond: () => boolean, ms = 500): Promise<void> => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error("condition not reached");
    await wait(2);
  }
};

test("a stream that dies is reported, reopened, and what it governs is revalidated", async (t) => {
  await createRoot(async (dispose) => {
    const client = createQueryClient();
    let hits = 0;
    query(client, ["accounts"], async () => ++hits, { staleTime: Infinity });
    await wait();
    const tc = t;
    const { t: tr, opens } = scripted([
      async function* () {
        yield { type: "changed", resource: "accounts" };
        throw Object.assign(new TypeError("Failed to fetch"), { kind: "network", retryable: true });
      },
      async function* () {
        await wait(1000); // quiet after reconnecting: no event comes to trigger a refetch
        yield { type: "noop" };
      },
    ]);
    const seen: LiveStatus[] = [];
    const errors: unknown[] = [];
    const h = owned(tc, liveInvalidation(tr, events, client, (e) => (e.resource ? [[e.resource]] : []), { reconnect: fast, onError: (e) => errors.push(e) }));
    await until(() => opens() === 2);
    seen.push(h.status());
    await until(() => hits === 3);
    // 1 = first fetch, 2 = the event, 3 = the revalidation on reopening: the
    // stream missed whatever happened while it was down.
    assert.equal(hits, 3);
    assert.equal(seen[0], "reconnecting");
    assert.equal(errors.length, 1);
    assert.ok(h.error() instanceof TypeError, "the failure is exposed, not swallowed");
    h.stop();
    assert.equal(h.status(), "closed");
    dispose();
  });
});

test("a failure no retry can fix stops at failed, without looping", async (tc) => {
  const { t: tr, opens } = scripted([
    async function* () {
      throw transportError("stream", "denied", "forbidden");
    },
  ]);
  const h = owned(tc, liveInvalidation(tr, events, createQueryClient(), () => [], { reconnect: fast }));
  await until(() => h.status() === "failed");
  await wait(30);
  assert.equal(opens(), 1, "no reconnection against a 403");
  assert.equal((h.error() as { kind?: string }).kind, "forbidden");
});

test("retries are bounded when asked, then failed", async (tc) => {
  const { t: tr, opens } = scripted([
    async function* () {
      throw new Error("down");
    },
  ]);
  const h = owned(tc, liveInvalidation(tr, events, createQueryClient(), () => [], { reconnect: { ...fast, retries: 2 } }));
  await until(() => h.status() === "failed");
  assert.equal(opens(), 3, "the first try and two retries");
});

test("stop() during the backoff ends it: closed, and no further opening", async (tc) => {
  // The backoff has full jitter: a random draw of 0–199 ms let the reopening win
  // the race with `until` on a busy CI runner (opens 2 !== 1, PR #40). Pin the draw
  // to the top of a 5 s backoff so stop() always lands inside it; stop() wakes the
  // sleep at once, so the test is no slower.
  tc.mock.method(Math, "random", () => 0.999);
  const { t: tr, opens } = scripted([
    async function* () {
      throw new Error("down");
    },
  ]);
  const h = owned(tc, liveInvalidation(tr, events, createQueryClient(), () => [], { reconnect: { backoff: 5000, maxBackoff: 5000 } }));
  await until(() => h.status() === "reconnecting");
  h.stop();
  await wait(300);
  assert.equal(h.status(), "closed");
  assert.equal(opens(), 1);
});

test("reconnect: false — a clean end is closed, a failure is failed", async (tc) => {
  const ends = scripted([async function* () {}]);
  const a = owned(tc, liveInvalidation(ends.t, events, createQueryClient(), () => [], { reconnect: false }));
  await until(() => a.status() === "closed");
  const dies = scripted([
    async function* () {
      throw new Error("down");
    },
  ]);
  const b = owned(tc, liveInvalidation(dies.t, events, createQueryClient(), () => [], { reconnect: false }));
  await until(() => b.status() === "failed");
  assert.equal(dies.opens(), 1);
});
