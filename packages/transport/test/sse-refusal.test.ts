// Issue #90: with `reconnect: true`, a refusal (401, 403, 404, 410) was treated as a
// dropped connection: retried for ever, and never shown to the consumer. A real HTTP
// server, because the status, the body and the headers are the point (ADR 0029).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import { isTransportFailure, method, sseAdapter, type SseAdapterOptions, type CallCtx, type TransportFailure } from "../src/index.ts";

const events = method<Record<string, never>, unknown>({ id: "events.watch", kind: "serverStream", wire: { http: { path: "/events" } } });

type Answer = (req: IncomingMessage, res: ServerResponse, n: number) => void;

const problem = (status: number, headers: Record<string, string> = {}): Answer => (_req, res) => {
  res.writeHead(status, { "content-type": "application/problem+json", "x-request-id": "r-1", ...headers });
  res.end(JSON.stringify({ type: "about:blank", title: "Refused", status, code: "refused" }));
};
const stream = (text: string): Answer => (_req, res) => {
  res.writeHead(200, { "content-type": "text/event-stream" });
  res.end(text);
};

/** Serve `answers` in order (the last one repeats); read the stream until it ends,
 *  throws, or `stopAfter` requests arrived. */
async function run(
  answers: Answer[],
  { stopAfter = 5, ctx = {}, ...options }: SseAdapterOptions & { stopAfter?: number; ctx?: CallCtx } = {},
): Promise<{ got: unknown[]; error: (TransportFailure & { code?: string }) | undefined; sent: Array<string | undefined>; at: number[] }> {
  const ac = new AbortController();
  const sent: Array<string | undefined> = [];
  const at: number[] = [];
  const server = createServer((req, res) => {
    sent.push(req.headers["last-event-id"] as string | undefined);
    at.push(performance.now());
    answers[Math.min(sent.length, answers.length) - 1]!(req, res, sent.length);
    if (sent.length >= stopAfter) setTimeout(() => ac.abort(), 20);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const got: unknown[] = [];
  let error: TransportFailure | undefined;
  try {
    const t = sseAdapter({ baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, minRetryMs: 1, maxRetryMs: 5, ...options });
    for await (const v of t.serverStream(events, {}, { ...ctx, signal: ac.signal })) got.push(v);
  } catch (e) {
    assert.ok(isTransportFailure(e));
    error = e;
  } finally {
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
  return { got, error, sent, at };
}

for (const [status, kind] of [[401, "unauthorized"], [403, "forbidden"], [404, "not-found"], [410, "not-found"], [405, "protocol"]] as const) {
  for (const reconnect of [true, false]) {
    test(`#90: a ${status} ends the stream with its status and problem (reconnect: ${reconnect})`, async () => {
      const { got, error, sent } = await run([problem(status)], { reconnect });
      assert.equal(sent.length, 1, "one request: repeating it cannot change the answer");
      assert.deepEqual(got, []);
      assert.equal(error?.status, status);
      assert.equal(error?.kind, kind);
      assert.equal(error?.retryable, false);
      assert.equal(error?.problem?.code, "refused");
      assert.deepEqual(error?.body, { type: "about:blank", title: "Refused", status, code: "refused" });
      assert.equal(error?.requestId, "r-1");
      // What the error already was, it still is.
      assert.equal(error?.name, "TransportError");
      assert.equal(error?.code, "stream");
      assert.match(error!.message, new RegExp(String(status)));
    });
  }
}

test("#90: a 410 after events ends the stream; the rejected cursor is sent once", async () => {
  const { got, error, sent } = await run([stream('id: 41\ndata: {"n":1}\n\n'), problem(410)], { reconnect: true });
  assert.deepEqual(got, [{ n: 1 }]);
  assert.equal(error?.status, 410);
  assert.deepEqual(sent, [undefined, "41"]);
});

for (const status of [408, 429, 500, 503]) {
  test(`#90: a ${status} still reconnects, and resumes from the last id`, async () => {
    const { got, error, sent } = await run(
      [stream('id: 41\ndata: {"n":1}\n\n'), problem(status), stream('id: 42\ndata: {"n":2}\n\n')],
      { reconnect: true, stopAfter: 4 },
    );
    assert.equal(error, undefined);
    assert.deepEqual(got.slice(0, 2), [{ n: 1 }, { n: 2 }]);
    assert.deepEqual(sent.slice(0, 4), [undefined, "41", "41", "42"]);
  });
}

test("#90: a dropped connection still reconnects, and resumes from the last id", async () => {
  const drop: Answer = (_req, res) => {
    res.writeHead(200, { "content-type": "text/event-stream" });
    res.write('id: 7\ndata: {"n":1}\n\n', () => setTimeout(() => res.destroy(), 20)); // let the data arrive first
  };
  const { got, error, sent } = await run([drop, stream('data: {"n":2}\n\n')], { reconnect: true, stopAfter: 2 });
  assert.equal(error, undefined);
  assert.deepEqual(got.slice(0, 2), [{ n: 1 }, { n: 2 }]);
  assert.deepEqual(sent.slice(0, 2), [undefined, "7"]);
});

test("#90: without reconnect, a 503 is one error the caller may retry, with Retry-After", async () => {
  const { error, sent } = await run([problem(503, { "retry-after": "7" })]);
  assert.equal(sent.length, 1);
  assert.equal(error?.status, 503);
  assert.equal(error?.retryable, true);
  assert.equal(error?.retryAfterMs, 7000);
});

test("#90: Retry-After is a floor on the wait, within maxRetryMs", async () => {
  const { at } = await run([problem(503, { "retry-after": "60" }), stream("data: 1\n\n")], { reconnect: true, maxRetryMs: 120, stopAfter: 2 });
  const wait = at[1]! - at[0]!;
  assert.ok(wait >= 115, `waited ${wait} ms, at least maxRetryMs: the server asked for more`);
  assert.ok(wait < 5000, `waited ${wait} ms, not the minute the server asked for`);
});

test("#90: a refusal whose body is cut short still says its status", async () => {
  const cut: Answer = (_req, res) => {
    res.writeHead(401, { "content-type": "application/problem+json", "content-length": "500" });
    res.write('{"title":', () => res.destroy());
  };
  const { error, sent } = await run([cut], { reconnect: true });
  assert.equal(sent.length, 1);
  assert.equal(error?.status, 401);
});

test("#90/#92: onEventId gives the cursor, and lastEventId starts from one", async () => {
  const ids: string[] = [];
  const first = await run([stream('id: 41\ndata: 1\n\nid: 42\n\n')], { ctx: { onEventId: (id) => ids.push(id) } });
  assert.deepEqual(first.got, [1]);
  assert.deepEqual(ids, ["41", "42"], "an event without data moves the cursor too");
  const next = await run([stream("data: 2\n\n")], { ctx: { lastEventId: ids.at(-1) } });
  assert.deepEqual(next.sent, ["42"]);
});
