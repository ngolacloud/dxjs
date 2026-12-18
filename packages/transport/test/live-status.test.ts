// R-01 (ADR 0025): liveSignal and createLiveSource report the same LiveStatus as
// liveInvalidation and streamFeed: connecting → connected → reconnecting → failed | closed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot, signal, type LiveStatus } from "@dxjs/core";
import { method, embeddedAdapter, liveSignal, createLiveSource, type Transport } from "../src/index.ts";

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const until = async (cond: () => boolean, ms = 500): Promise<void> => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error("condition not reached");
    await new Promise((r) => setTimeout(r, 2));
  }
};

const feed = method<number, number>({ id: "feed.watch", kind: "serverStream" });
const getN = method<number, number>({ id: "n.get" });

/** A stream whose items/end/failure the test drives. */
function drivenStream() {
  let push: (v: number) => void = () => {};
  let finish: (e?: unknown) => void = () => {};
  const t = embeddedAdapter({
    invoke: () =>
      (async function* () {
        const queue: number[] = [];
        let wake: () => void = () => {};
        let end: { e?: unknown } | undefined;
        push = (v) => (queue.push(v), wake());
        finish = (e) => ((end = { e }), wake());
        for (;;) {
          while (queue.length) yield queue.shift()!;
          if (end) {
            if (end.e !== undefined) throw end.e;
            return;
          }
          await new Promise<void>((r) => (wake = r));
        }
      })(),
  });
  return { t, push: (v: number) => push(v), finish: (e?: unknown) => finish(e) };
}

test("liveSignal over a stream: connecting → connected on the first item → closed on a clean end", async (t) => {
  const d = drivenStream();
  await createRoot(async (dispose) => {
    t.after(dispose); // a failing assertion must not leave a poll or stream running
    const s = liveSignal(d.t, feed, 0);
    assert.equal(s.status(), "connecting");
    await tick();
    d.push(1);
    await until(() => s.status() === "connected");
    assert.equal(s(), 1);
    d.finish();
    await until(() => s.status() === "closed");
    dispose();
  });
});

test("liveSignal over a stream: a failure is `failed`, stop() is `closed`", async (t) => {
  const d = drivenStream();
  await createRoot(async (dispose) => {
    t.after(dispose); // a failing assertion must not leave a poll or stream running
    const s = liveSignal(d.t, feed, 0);
    await tick();
    d.finish(new Error("down"));
    await until(() => s.status() === "failed");
    assert.equal((s.error() as Error).message, "down");
    s.stop();
    assert.equal(s.status(), "closed");
    dispose();
  });
});

test("liveSignal: a new request reconnects from `connecting`", async (t) => {
  const d = drivenStream();
  await createRoot(async (dispose) => {
    t.after(dispose); // a failing assertion must not leave a poll or stream running
    const n = signal(0);
    const s = liveSignal(d.t, feed, () => n());
    await tick();
    d.push(1);
    await until(() => s.status() === "connected");
    n.set(1);
    assert.equal(s.status(), "connecting");
    dispose();
  });
});

test("liveSignal polling: a failed poll is `reconnecting` (it polls again), a good one `connected`", async (t) => {
  let fail = true;
  const polled: Transport = {
    caps: { serverStream: false, bidi: false, binary: false, inProcess: true },
    async unary<Req, Res>() {
      if (fail) throw new Error("blip");
      return 5 as Res;
    },
    async *serverStream() {},
  };
  await createRoot(async (dispose) => {
    t.after(dispose); // a failing assertion must not leave a poll or stream running
    const s = liveSignal(polled, getN, 0, { pollMs: 5 });
    assert.equal(s.status(), "connecting");
    await until(() => s.status() === "reconnecting");
    fail = false;
    await until(() => s.status() === "connected");
    assert.equal(s(), 5);
    dispose();
    assert.equal(s.status(), "closed", "owner dispose stops it");
  });
});

// --- createLiveSource ------------------------------------------------------
class FakeES {
  static all: FakeES[] = [];
  readyState = 0; // CONNECTING
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  url: string;
  constructor(url: string) {
    this.url = url;
    FakeES.all.push(this);
  }
  addEventListener(): void {}
  removeEventListener(): void {}
  close(): void {
    this.readyState = 2;
  }
  open(): void {
    this.readyState = 1;
    this.onopen?.();
  }
  /** A drop: CONNECTING while the browser retries, CLOSED when it gave up. */
  drop(givenUp: boolean): void {
    this.readyState = givenUp ? 2 : 0;
    this.onerror?.();
  }
}

test("createLiveSource: closed until a topic opens it, then connecting → connected; idle is closed", () => {
  FakeES.all = [];
  let st!: () => LiveStatus;
  const dispose = createRoot((d) => {
    const live = createLiveSource("/events", { EventSource: FakeES as unknown as typeof EventSource });
    st = live.status;
    assert.equal(st(), "closed", "no topic, no connection");
    live.signal("a", { initial: 0 });
    assert.equal(st(), "connecting");
    FakeES.all[0]!.open();
    assert.equal(st(), "connected");
    return d;
  });
  dispose(); // the last topic goes: the source idles
  assert.equal(st(), "closed");
});

test("createLiveSource: a drop is `reconnecting`; out of attempts is `failed`; close() is `closed`", () => {
  FakeES.all = [];
  const pending: Array<() => void> = [];
  createRoot((dispose) => {
    const live = createLiveSource("/events", {
      EventSource: FakeES as unknown as typeof EventSource,
      maxReconnectAttempts: 1,
      schedule: (fn) => (pending.push(fn), () => {}),
    });
    live.signal("a", { initial: 0 });
    FakeES.all[0]!.open();
    FakeES.all[0]!.drop(false); // the browser retries on its own
    assert.equal(live.status(), "reconnecting");
    FakeES.all[0]!.drop(true); // it gave up: we reopen after a backoff
    assert.equal(live.status(), "reconnecting");
    pending.shift()!(); // the backoff elapses
    assert.equal(live.status(), "connecting");
    FakeES.all[1]!.drop(true); // the one attempt allowed fails too
    assert.equal(live.status(), "failed");
    live.close();
    assert.equal(live.status(), "closed");
    dispose();
  });
});

test("createLiveSource: a connection closed outright is `reconnecting` while the backoff waits", () => {
  FakeES.all = [];
  createRoot((dispose) => {
    const live = createLiveSource("/events", {
      EventSource: FakeES as unknown as typeof EventSource,
      schedule: () => () => {},
    });
    live.signal("a", { initial: 0 });
    FakeES.all[0]!.open();
    FakeES.all[0]!.drop(true); // straight from connected to CLOSED
    assert.equal(live.status(), "reconnecting");
    dispose();
  });
});
