// ADR 0017 — one failure model across adapters: kind, retryable (transient AND
// safe to replay), requestId distinct from traceId, Retry-After, RFC 9457.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createClient,
  createConnectClient,
  connectAdapter,
  method,
  transportError,
  kindFromStatus,
  kindFromGrpc,
  kindFromConnect,
  parseRetryAfter,
  problemOf,
  isTransportFailure,
  retryDelayMs,
  type HttpError,
  type TransportFailure,
} from "../src/index.ts";

type Reply = { status?: number; body?: unknown; headers?: Record<string, string> } | Error;
function fakeFetch(replies: Reply[]) {
  const calls: RequestInit[] = [];
  const fn = (async (_url: string, init: RequestInit = {}) => {
    calls.push(init);
    const r = replies[Math.min(calls.length - 1, replies.length - 1)]!;
    if (r instanceof Error) throw r;
    return new Response(r.body == null ? "" : JSON.stringify(r.body), {
      status: r.status ?? 200,
      headers: { "content-type": "application/json", ...r.headers },
    });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

async function failure(p: Promise<unknown>): Promise<TransportFailure> {
  try {
    await p;
  } catch (e) {
    assert.ok(isTransportFailure(e), `not a tagged failure: ${String(e)}`);
    return e;
  }
  throw new Error("expected a failure");
}

test("HTTP statuses map to protocol-neutral kinds", () => {
  const table: Array<[number, string]> = [
    [400, "validation"], [422, "validation"], [401, "unauthorized"], [403, "forbidden"],
    [404, "not-found"], [409, "conflict"], [412, "precondition"], [429, "rate-limit"],
    [408, "timeout"], [504, "timeout"], [502, "unavailable"], [503, "unavailable"],
    [500, "server"], [418, "protocol"],
  ];
  for (const [status, kind] of table) assert.equal(kindFromStatus(status), kind, `HTTP ${status}`);
});

test("gRPC numeric codes and Connect names map to the same kinds", () => {
  assert.equal(kindFromGrpc(7), "forbidden");
  assert.equal(kindFromGrpc(14), "unavailable");
  assert.equal(kindFromGrpc(5), "not-found");
  assert.equal(kindFromGrpc(16), "unauthorized");
  assert.equal(kindFromGrpc(8), "rate-limit");
  assert.equal(kindFromGrpc(99), "unknown");
  assert.equal(kindFromConnect("permission_denied"), "forbidden");
  assert.equal(kindFromConnect("unavailable"), "unavailable");
  assert.equal(kindFromConnect("unauthenticated"), "unauthorized");
  assert.equal(kindFromConnect("nope"), "unknown");
});

test("Retry-After: delay-seconds, HTTP-date, and garbage", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  assert.equal(parseRetryAfter("120", now), 120_000);
  assert.equal(parseRetryAfter("Wed, 16 Dec 2026 12:00:30 GMT", now), 30_000);
  assert.equal(parseRetryAfter("Wed, 16 Dec 2026 11:00:00 GMT", now), 0, "a date in the past means now");
  assert.equal(parseRetryAfter("soon", now), undefined);
  assert.equal(parseRetryAfter("", now), undefined);
  assert.equal(parseRetryAfter(null, now), undefined);
});

test("RFC 9457: recognised by media type or by shape, not from any object", () => {
  assert.ok(problemOf({ title: "x" }, "application/problem+json"));
  assert.ok(problemOf({ type: "about:blank", title: "Bad", status: 400 }, "application/json"));
  assert.equal(problemOf({ title: "x" }, "application/json"), undefined);
  assert.equal(problemOf([1], "application/problem+json"), undefined);
});

test("an HTTP error carries kind, problem, request id and trace id — distinct", async () => {
  const problem = { type: "https://errors.test/quota", title: "Quota", status: 503, detail: "busy", trace_id: "body-trace" };
  const { fn } = fakeFetch([{ status: 503, body: problem, headers: { "content-type": "application/problem+json", "x-request-id": "req-42" } }]);
  const e = (await failure(createClient({ fetch: fn }).get("/x"))) as HttpError;
  assert.equal(e.name, "HttpError", "the protocol error keeps its name");
  assert.equal(e.status, 503);
  assert.equal(e.kind, "unavailable");
  assert.equal(e.requestId, "req-42");
  assert.equal(e.traceId, "body-trace");
  assert.notEqual(e.requestId, e.traceId);
  assert.equal(e.problem?.type, "https://errors.test/quota");
});

test("retryable is transient AND safe: a GET 503 is, a POST 503 is not", async () => {
  const { fn } = fakeFetch([{ status: 503 }]);
  const api = createClient({ fetch: fn });
  assert.equal((await failure(api.get("/x"))).retryable, true);
  assert.equal((await failure(api.post("/x", {}))).retryable, false);
  assert.equal((await failure(api.post("/x", {}, { headers: { "Idempotency-Key": "k1" } }))).retryable, true);
  const { fn: f403 } = fakeFetch([{ status: 403 }]);
  assert.equal((await failure(createClient({ fetch: f403 }).get("/x"))).retryable, false, "403 is not transient");
});

test("a Retry-After longer than the caller will wait stops the retries and is reported", async () => {
  const { fn, calls } = fakeFetch([{ status: 429, headers: { "retry-after": "120" } }]);
  const e = await failure(createClient({ fetch: fn, retries: 3 }).get("/x"));
  assert.equal(calls.length, 1, "no retry against a 2-minute Retry-After");
  assert.equal(e.kind, "rate-limit");
  assert.equal(e.retryAfterMs, 120_000);
});

test("a Retry-After within the limit is honoured and the call retried", async () => {
  const { fn, calls } = fakeFetch([{ status: 503, headers: { "retry-after": "0" } }, { body: { ok: 1 } }]);
  assert.deepEqual(await createClient({ fetch: fn, retries: 1 }).get("/x"), { ok: 1 });
  assert.equal(calls.length, 2);
});

test("the wait never undercuts Retry-After; full jitter scales the backoff", () => {
  assert.equal(retryDelayMs(100, 3), 400, "exact exponential backoff by default");
  assert.equal(retryDelayMs(100, 3, true, 0, () => 0.25), 100, "jitter: a fraction of the backoff");
  assert.equal(retryDelayMs(100, 1, true, 5_000, () => 0.25), 5_000, "Retry-After is the floor");
  assert.equal(retryDelayMs(0, 4), 0);
});

test("a rejected fetch() is tagged as the network, keeping the original error", async () => {
  const boom = new TypeError("Failed to fetch");
  const { fn, calls } = fakeFetch([boom]);
  const post = await failure(createClient({ fetch: fn, retries: 3 }).post("/x", {}));
  assert.equal(calls.length, 1, "a POST is never replayed without opt-in");
  assert.ok(post === boom, "the same object, so name/instanceof checks still hold");
  assert.equal(post.name, "TypeError");
  assert.equal(post.kind, "network");
  assert.equal(post.retryable, false);

  const { fn: fg, calls: cg } = fakeFetch([new TypeError("Failed to fetch")]);
  const get = await failure(createClient({ fetch: fg, retries: 2 }).get("/x"));
  assert.equal(cg.length, 3);
  assert.equal(get.kind, "network");
  assert.equal(get.retryable, true);
});

test("a caller's abort is tagged aborted and never retryable", async () => {
  const ac = new AbortController();
  const fn = (async (_u: string, init: RequestInit) => {
    ac.abort();
    throw Object.assign(new Error("aborted"), { name: "AbortError" });
  }) as unknown as typeof fetch;
  const e = await failure(createClient({ fetch: fn, retries: 3 }).get("/x", { signal: ac.signal }));
  assert.equal(e.kind, "aborted");
  assert.equal(e.retryable, false);
});

test("Connect: the client reports kind but not retryable; the adapter refines by descriptor", async () => {
  const deny = fakeFetch([{ status: 403, body: { code: "permission_denied", message: "no" } }]);
  const e = await failure(createConnectClient({ fetch: deny.fn }).unary("svc", "Get", {}));
  assert.equal(e.name, "ConnectError");
  assert.equal(e.kind, "forbidden");
  assert.equal(e.retryable, false);

  const down = () => fakeFetch([{ status: 503, body: { code: "unavailable", message: "down" } }]).fn;
  const read = method({ id: "svc.Get", idempotent: true });
  const write = method({ id: "svc.Put" });
  assert.equal((await failure(connectAdapter({ fetch: down() }).unary(read, {}))).retryable, true);
  assert.equal((await failure(connectAdapter({ fetch: down() }).unary(write, {}))).retryable, false);
});

test("TransportError carries the base fields too", () => {
  const e = transportError("unimplemented", "no");
  assert.ok(isTransportFailure(e));
  assert.equal(e.kind, "protocol");
  assert.equal(e.retryable, false);
});

test("a response without headers (a polyfill, a mock) is still an HTTP error, not the network", async () => {
  // Regression found by examples/seiva-console: reading headers threw inside the
  // retry loop and the TypeError was tagged as a network failure — the very
  // mislabelling ADR 0017 exists to stop.
  const bare = (async () => ({
    ok: false,
    status: 422,
    text: async () => JSON.stringify({ fields: { name: "is required" } }),
  })) as unknown as typeof fetch;
  const e = (await failure(createClient({ fetch: bare }).post("/x", {}))) as HttpError;
  assert.equal(e.name, "HttpError");
  assert.equal(e.kind, "validation");
});

test("a bug outside fetch() is not caught and tagged as the network", async () => {
  const weird = (async () => ({
    get ok(): boolean {
      throw new TypeError("x.y is not a function");
    },
    status: 200,
    text: async () => "",
  })) as unknown as typeof fetch;
  let thrown: unknown;
  await createClient({ fetch: weird, retries: 2 }).get("/x").catch((e: unknown) => (thrown = e));
  assert.ok(thrown instanceof TypeError);
  assert.equal((thrown as Partial<TransportFailure>).kind, undefined, "left untagged: it is a defect, not a connection problem");
});
