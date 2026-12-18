// Security regression PoC — M6 (2026-11-25 audit): the SSE adapter let the server
// control the reconnect backoff. A hostile/misconfigured server that answers with a
// `retry:0` line and then immediately ends the stream drove the client into a tight
// reconnect loop (sleep(0) → fetch → close → sleep(0) → …), burning CPU and hammering
// the endpoint. The fix clamps the server `retry:` to [minRetryMs, maxRetryMs] and
// floors every backoff wait, so reconnection stays bounded no matter what the server says.

import { test } from "node:test";
import assert from "node:assert/strict";
import { method, sseAdapter } from "../src/index.ts";

const feed = method<Record<string, never>, { n: number }>({
  id: "feed.watch",
  kind: "serverStream",
  wire: { http: { path: "/events" } },
});

/** A fetch that always returns a stream carrying `retry:0` and then closing — the
 *  malicious shape. Counts how many times it is dialled. */
function retryZeroFetch(): { fetch: typeof fetch; count: () => number } {
  let n = 0;
  const fn = (async () => {
    n += 1;
    return new Response("retry:0\n\n", {
      status: 200,
      headers: { "content-type": "text/event-stream" },
    });
  }) as unknown as typeof fetch;
  return { fetch: fn, count: () => n };
}

test("M6: a `retry:0` server cannot drive a tight reconnect loop", async () => {
  // Measured per gap, not in a wall-clock window: every interval between two dials
  // must hold the floored wait. A loaded machine only makes gaps longer, so it can
  // never fail this (a 400 ms window used to: under the full suite one dial filled
  // it). A total-time bound is no good either: the first dial carries a warm-up of
  // ~100 ms that hides a hot loop. Measured here: floored gaps ~26 ms; without the
  // floor ~1 ms; with retry:0 not clamped up, anywhere in 2–23 ms.
  const DIALS = 5;
  const FLOOR = 25;
  const base = retryZeroFetch();
  const ac = new AbortController();
  const stamps: number[] = [];
  const fn = (async (...args: Parameters<typeof fetch>) => {
    stamps.push(performance.now());
    const res = await base.fetch(...args);
    if (base.count() >= DIALS) ac.abort();
    return res;
  }) as typeof fetch;
  // minRetryMs == maxRetryMs == FLOOR → a fixed, floored wait (no jitter spread).
  const t = sseAdapter({ fetch: fn, reconnect: true, minRetryMs: FLOOR, maxRetryMs: FLOOR });
  const deadline = setTimeout(() => ac.abort(), 5_000); // the client never reconnecting must not hang the suite
  try {
    // The stream never yields data; the loop just reconnects until we abort.
    for await (const _ of t.serverStream(feed, {}, { signal: ac.signal })) void _;
  } finally {
    clearTimeout(deadline);
  }
  assert.equal(base.count(), DIALS, `the client reconnected after retry:0 (dials: ${base.count()})`);
  const gaps = stamps.slice(1).map((at, i) => at - stamps[i]!);
  // 1 ms of slack for timer/clock granularity.
  const short = gaps.filter((g) => g < FLOOR - 1);
  assert.deepEqual(short, [], `every reconnect must wait the floor, not hot-loop (gaps: ${gaps.map((g) => g.toFixed(1)).join(", ")} ms)`);
});

test("M6: minRetryMs defaults keep a server retry:0 from meaning zero", async () => {
  // Same shape but relying on defaults (min 250ms): in a 160ms window the client
  // should dial at most twice (initial + maybe one reconnect), never a flood.
  const { fetch: fn, count } = retryZeroFetch();
  const t = sseAdapter({ fetch: fn, reconnect: true });

  const ac = new AbortController();
  const stop = setTimeout(() => ac.abort(), 160);
  try {
    for await (const _ of t.serverStream(feed, {}, { signal: ac.signal })) void _;
  } finally {
    clearTimeout(stop);
  }
  assert.ok(count() <= 3, `default floor must prevent a flood (got ${count()})`);
});
