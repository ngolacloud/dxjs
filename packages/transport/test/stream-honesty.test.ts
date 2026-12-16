// ADR 0018 — an adapter advertises only what can be called, the WebSocket queue is
// bounded and says so when it overflows, and a close the server did not mean as an
// end is an error the reader sees.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  method,
  restAdapter,
  connectAdapter,
  sseAdapter,
  wsAdapter,
  inMemoryAdapter,
  embeddedAdapter,
  composeTransport,
  isTransportFailure,
  type Transport,
} from "../src/index.ts";

const feed = method<object, unknown>({ id: "feed.watch", kind: "serverStream" });

class FakeWS {
  static last: FakeWS;
  onopen: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code?: number; reason?: string }) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  readyState = 0;
  constructor() {
    FakeWS.last = this;
    queueMicrotask(() => {
      this.readyState = 1;
      this.onopen?.({});
    });
  }
  send(): void {}
  close(code = 1000): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code });
  }
  emit(n: number): void {
    this.onmessage?.({ data: JSON.stringify({ n }) });
  }
  serverClose(code: number, reason = ""): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
}
const ws = (maxQueue?: number) => wsAdapter({ url: "ws://x", WebSocket: FakeWS as unknown as typeof WebSocket, maxQueue });
const opened = () => new Promise((r) => setTimeout(r, 0));

async function drain(t: Transport, signal?: AbortSignal): Promise<{ got: unknown[]; error?: unknown }> {
  const got: unknown[] = [];
  try {
    for await (const v of t.serverStream(feed, {}, { signal })) got.push(v);
    return { got };
  } catch (error) {
    return { got, error };
  }
}

test("no adapter advertises bidi without a bidi operation to call", () => {
  const all: Record<string, Transport> = {
    rest: restAdapter(),
    connect: connectAdapter(),
    sse: sseAdapter({ baseUrl: "" }),
    ws: ws(),
    inMemory: inMemoryAdapter({ handlers: {} }),
    embedded: embeddedAdapter({ invoke: async () => null }),
    composed: composeTransport(restAdapter(), ws()),
  };
  for (const [name, t] of Object.entries(all)) {
    if (t.caps.bidi) assert.equal(typeof (t as unknown as { bidi?: unknown }).bidi, "function", `${name} claims bidi`);
    assert.equal(t.caps.bidi, false, `${name}: the port has no bidi operation yet`);
  }
});

test("a reader that falls behind maxQueue gets an overflow error, after what was buffered", async () => {
  const run = drain(ws(3));
  await opened();
  for (let n = 1; n <= 5; n++) FakeWS.last.emit(n); // nobody has read yet
  const { got, error } = await run;
  assert.deepEqual(got, [{ n: 1 }, { n: 2 }, { n: 3 }], "the buffered messages are delivered, none silently dropped");
  assert.ok(isTransportFailure(error));
  assert.equal(error.kind, "overflow");
});

for (const [code, kind] of [[1006, "network"], [1008, "forbidden"], [1011, "server"], [1013, "unavailable"]] as const) {
  test(`a server close with ${code} is a ${kind} failure, not an end`, async () => {
    const run = drain(ws());
    await opened();
    FakeWS.last.emit(1);
    FakeWS.last.serverClose(code, "bye");
    const { got, error } = await run;
    assert.deepEqual(got, [{ n: 1 }]);
    assert.ok(isTransportFailure(error), `close ${code} ended the stream silently`);
    assert.equal(error.kind, kind);
    assert.match(String(error.message), new RegExp(String(code)));
  });
}

test("a normal close (1000) and the caller's own abort end the stream without error", async () => {
  const normal = drain(ws());
  await opened();
  FakeWS.last.serverClose(1000);
  assert.equal((await normal).error, undefined);

  const ac = new AbortController();
  const aborted = drain(ws(), ac.signal);
  await opened();
  ac.abort();
  assert.equal((await aborted).error, undefined);
});
