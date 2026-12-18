// R-01 (ADR 0025): streamFeed reports the same LiveStatus as liveSignal,
// createLiveSource and liveInvalidation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot, type LiveStatus } from "@dxjs/core";
import { streamFeed, fromWebSocket, fromEventSource, type StreamSource, type StreamController } from "../src/index.ts";

const micro = (): Promise<void> => new Promise((r) => queueMicrotask(r));

function manualSource<T>() {
  let sink: (item: T) => void = () => {};
  let ctl!: StreamController;
  const src: StreamSource<T> = {
    subscribe(s, c) {
      sink = s;
      ctl = c;
      return () => {};
    },
  };
  return { src, push: (v: T) => sink(v), ctl: () => ctl };
}

test("a feed is connecting until it hears from the source, then connected", async () => {
  const m = manualSource<number>();
  await createRoot(async (dispose) => {
    const f = streamFeed({ source: m.src });
    assert.equal(f.status(), "connecting");
    m.push(1);
    assert.equal(f.status(), "connected", "an item proves the source is up");
    await micro();
    assert.deepEqual(f(), [1]);
    dispose();
  });
});

test("a source can report its own state: connected on open, reconnecting while it retries", () => {
  const m = manualSource<number>();
  createRoot((dispose) => {
    const f = streamFeed({ source: m.src });
    m.ctl().status?.("connected");
    assert.equal(f.status(), "connected");
    m.ctl().status?.("reconnecting");
    assert.equal(f.status(), "reconnecting");
    m.push(2);
    assert.equal(f.status(), "connected");
    dispose();
  });
});

test("a failed source is `failed`, a finished one `closed`, a stopped feed `closed`", () => {
  createRoot((dispose) => {
    const a = manualSource<number>();
    const fa = streamFeed({ source: a.src });
    a.ctl().error(new Error("down"));
    assert.equal(fa.status(), "failed", "the stop() inside error must not paint it closed");

    const b = manualSource<number>();
    const fb = streamFeed({ source: b.src });
    b.ctl().done();
    assert.equal(fb.status(), "closed");

    const c = manualSource<number>();
    const fc = streamFeed({ source: c.src });
    fc.stop();
    assert.equal(fc.status(), "closed");
    dispose();
  });
});

test("a status reported after the feed stopped is ignored", () => {
  const m = manualSource<number>();
  createRoot((dispose) => {
    const f = streamFeed({ source: m.src });
    f.stop();
    m.ctl().status?.("connected");
    assert.equal(f.status(), "closed");
    dispose();
  });
});

// --- the bundled sources report it ------------------------------------------
class FakeWS {
  static last: FakeWS;
  onopen: (() => void) | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  constructor() {
    FakeWS.last = this;
  }
  send(): void {}
  close(): void {}
}

test("fromWebSocket: open is connected, close is closed", () => {
  createRoot((dispose) => {
    const f = streamFeed({ source: fromWebSocket<number>("ws://x", { WebSocket: FakeWS as unknown as typeof WebSocket }) });
    assert.equal(f.status(), "connecting");
    FakeWS.last.onopen!();
    assert.equal(f.status(), "connected");
    FakeWS.last.onclose!();
    assert.equal(f.status(), "closed");
    dispose();
  });
});

class FakeES {
  static last: FakeES;
  readyState = 0;
  listeners: Record<string, Array<() => void>> = {};
  constructor() {
    FakeES.last = this;
  }
  addEventListener(type: string, h: () => void): void {
    (this.listeners[type] ||= []).push(h);
  }
  removeEventListener(): void {}
  close(): void {}
  fire(type: string, readyState: number): void {
    this.readyState = readyState;
    for (const h of this.listeners[type] || []) h();
  }
}

test("fromEventSource: open is connected, a retrying drop is reconnecting, a closed one failed", () => {
  createRoot((dispose) => {
    const f = streamFeed({ source: fromEventSource<number>("/e", { EventSource: FakeES as unknown as typeof EventSource }) });
    let seen: LiveStatus = f.status();
    assert.equal(seen, "connecting");
    FakeES.last.fire("open", 1);
    assert.equal(f.status(), "connected");
    FakeES.last.fire("error", 0); // CONNECTING: the browser retries
    assert.equal(f.status(), "reconnecting");
    FakeES.last.fire("open", 1);
    assert.equal(f.status(), "connected");
    FakeES.last.fire("error", 2); // CLOSED: terminal
    seen = f.status();
    assert.equal(seen, "failed");
    dispose();
  });
});

test("an error a source reports after the feed was stopped leaves it closed", () => {
  const m = manualSource<number>();
  createRoot((dispose) => {
    const f = streamFeed({ source: m.src });
    f.stop();
    m.ctl().error(new Error("late"));
    assert.equal(f.status(), "closed");
    dispose();
  });
});
