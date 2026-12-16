// Gate zero R-05: a WebSocket authenticated by a short-lived ticket, obtained per
// connection over an already-authenticated channel. The long-lived token never
// travels on the socket nor in the URL; the server can refuse at the handshake,
// before any frame, because the ticket is in the URL it upgrades.
import { test } from "node:test";
import assert from "node:assert/strict";
import { method, wsAdapter, isTransportFailure, transportError } from "../src/index.ts";

const feed = method<object, unknown>({ id: "feed.watch", kind: "serverStream" });

class FakeWS {
  static opened: FakeWS[] = [];
  onopen: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onclose: ((ev: { code?: number; reason?: string }) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  readyState = 0;
  sent: string[] = [];
  url: string;
  constructor(url: string) {
    this.url = url;
    FakeWS.opened.push(this);
    queueMicrotask(() => {
      this.readyState = 1;
      this.onopen?.({});
      // The "server" answers one message and ends normally.
      queueMicrotask(() => {
        this.onmessage?.({ data: JSON.stringify({ ok: true }) });
        this.readyState = 3;
        this.onclose?.({ code: 1000 });
      });
    });
  }
  send(d: string): void {
    this.sent.push(d);
  }
  close(): void {
    this.readyState = 3;
  }
}
const WS = FakeWS as unknown as typeof WebSocket;

async function drain(it: AsyncIterable<unknown>): Promise<{ got: unknown[]; error?: unknown }> {
  const got: unknown[] = [];
  try {
    for await (const v of it) got.push(v);
    return { got };
  } catch (error) {
    return { got, error };
  }
}

test("the ticket goes in the handshake URL, the long token nowhere on the socket", async () => {
  FakeWS.opened = [];
  let n = 0;
  const t = wsAdapter({ url: "wss://api.test/feed?topic=pods", WebSocket: WS, ticket: async () => `tk ${++n}/é` });
  const { got, error } = await drain(t.serverStream(feed, { ns: "default" }));
  assert.equal(error, undefined);
  assert.deepEqual(got, [{ ok: true }]);
  const ws = FakeWS.opened[0]!;
  const url = new URL(ws.url);
  assert.equal(url.searchParams.get("topic"), "pods", "the URL's own query is kept");
  assert.equal(url.searchParams.get("ticket"), "tk 1/é", "the ticket is URL-encoded into the query");
  assert.deepEqual(ws.sent, [JSON.stringify({ ns: "default" })], "only the request frame: no authorization frame");
});

test("every connection asks for a fresh ticket (they are single-use)", async () => {
  FakeWS.opened = [];
  let n = 0;
  const t = wsAdapter({ url: "wss://api.test/feed", WebSocket: WS, ticket: async () => `t${++n}`, ticketParam: "wst" });
  await drain(t.serverStream(feed, {}));
  await drain(t.serverStream(feed, {}));
  assert.deepEqual(
    FakeWS.opened.map((w) => new URL(w.url).searchParams.get("wst")),
    ["t1", "t2"],
  );
});

test("the ticket request gets the call's signal, and an abort while it runs opens nothing", async () => {
  FakeWS.opened = [];
  const ac = new AbortController();
  let seen: AbortSignal | undefined;
  const t = wsAdapter({
    url: "wss://api.test/feed",
    WebSocket: WS,
    ticket: ({ signal }) => {
      seen = signal;
      return new Promise<string>((_r, reject) => signal?.addEventListener("abort", () => reject(new Error("aborted"))));
    },
  });
  const run = drain(t.serverStream(feed, {}, { signal: ac.signal }));
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(seen, ac.signal);
  ac.abort();
  const { got, error } = await run;
  assert.deepEqual(got, []);
  assert.equal(error, undefined, "the caller's own abort is a clean end");
  assert.equal(FakeWS.opened.length, 0, "no socket was opened");
});

test("a refused ticket fails the stream with its own kind, and opens no socket", async () => {
  FakeWS.opened = [];
  const refused = transportError("unauthenticated", "401 Unauthorized", "unauthorized");
  const t = wsAdapter({ url: "wss://api.test/feed", WebSocket: WS, ticket: async () => Promise.reject(refused) });
  const { error } = await drain(t.serverStream(feed, {}));
  assert.equal(error, refused, "the ticket channel's failure reaches the reader unchanged");
  assert.equal(FakeWS.opened.length, 0);
});

test("an empty ticket is a failure, not an unauthenticated socket", async () => {
  FakeWS.opened = [];
  const t = wsAdapter({ url: "wss://api.test/feed", WebSocket: WS, ticket: async () => "" });
  const { error } = await drain(t.serverStream(feed, {}));
  assert.ok(isTransportFailure(error));
  assert.equal(error.kind, "unauthorized");
  assert.equal(FakeWS.opened.length, 0);
});

test("ticket and a long-lived auth token together are refused at configuration", () => {
  assert.throws(
    () => wsAdapter({ url: "wss://x", WebSocket: WS, auth: "long-token", ticket: async () => "t" }),
    /either .*ticket.* or .*auth/i,
  );
});

test("without a ticket, the auth frame path is unchanged and the URL carries no credential", async () => {
  FakeWS.opened = [];
  const t = wsAdapter({ url: "wss://api.test/feed", WebSocket: WS, auth: "long-token" });
  await drain(t.serverStream(feed, {}));
  const ws = FakeWS.opened[0]!;
  assert.equal(ws.url, "wss://api.test/feed");
  assert.ok(!ws.url.includes("long-token"));
  assert.equal(JSON.parse(ws.sent[0]!).authorization, "Bearer long-token");
});

test("an abort that lands as the ticket arrives opens no socket either", async () => {
  FakeWS.opened = [];
  const ac = new AbortController();
  const t = wsAdapter({
    url: "wss://api.test/feed",
    WebSocket: WS,
    ticket: async () => {
      ac.abort(); // the caller leaves while the ticket is on its way back
      return "t1";
    },
  });
  const { got, error } = await drain(t.serverStream(feed, {}, { signal: ac.signal }));
  assert.deepEqual(got, []);
  assert.equal(error, undefined);
  assert.equal(FakeWS.opened.length, 0, "the ticket was not spent on a socket nobody reads");
});
