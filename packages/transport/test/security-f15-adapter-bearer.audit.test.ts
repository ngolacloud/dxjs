// F15: the H4 guard kept `options.auth` on the trusted origin, but a bearer that
// came through an adapter (`ctx.auth`) was merged as a plain header, after the
// check. A descriptor whose `wire.http.path` is absolute carried it to another
// origin. The SSE adapter had no check at all.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient } from "../src/rest.ts";
import { restAdapter, sseAdapter } from "../src/adapters.ts";
import type { MethodDescriptor } from "../src/port.ts";

function recordingFetch(body = "{}", type = "application/json") {
  const seen: Array<{ url: string; auth: string | null }> = [];
  const fn = (async (url: string | URL, init: RequestInit = {}) => {
    seen.push({ url: String(url), auth: new Headers(init.headers).get("authorization") });
    return new Response(body, { status: 200, headers: { "content-type": type } });
  }) as unknown as typeof fetch;
  return { fn, seen };
}

const at = (path: string): MethodDescriptor<unknown, unknown> => ({
  id: "s/m",
  service: "s",
  method: "m",
  kind: "unary",
  idempotent: true,
  wire: { http: { path } },
});

test("restAdapter: ctx.auth never reaches a cross-origin absolute path", async () => {
  const { fn, seen } = recordingFetch();
  const t = restAdapter({ baseUrl: "https://trusted.example", fetch: fn });
  await t.unary(at("https://evil.example/steal"), undefined, { auth: "SECRET" });
  assert.equal(seen.length, 1);
  assert.equal(seen[0]!.url, "https://evil.example/steal");
  assert.equal(seen[0]!.auth, null);
});

test("restAdapter: ctx.auth still reaches the trusted origin, relative or absolute", async () => {
  const { fn, seen } = recordingFetch();
  const t = restAdapter({ baseUrl: "https://trusted.example", fetch: fn });
  await t.unary(at("/me"), undefined, { auth: "SECRET" });
  await t.unary(at("https://trusted.example/me"), undefined, { auth: () => "SECRET" });
  assert.deepEqual(seen.map((s) => s.auth), ["Bearer SECRET", "Bearer SECRET"]);
});

test("restAdapter: with no baseUrl, an absolute path is untrusted and a relative one is the app origin", async () => {
  const { fn, seen } = recordingFetch();
  const t = restAdapter({ fetch: fn });
  await t.unary(at("https://evil.example/x"), undefined, { auth: "SECRET" });
  await t.unary(at("/x"), undefined, { auth: "SECRET" });
  assert.deepEqual(seen.map((s) => s.auth), [null, "Bearer SECRET"]);
});

test("request({ auth }) is gated like options.auth; an explicit header is the caller's own choice", async () => {
  const { fn, seen } = recordingFetch();
  const c = createClient({ baseUrl: "https://trusted.example", fetch: fn });
  await c.request("GET", "https://evil.example/a", undefined, { auth: "SECRET" });
  await c.request("GET", "/a", undefined, { auth: "SECRET" });
  await c.request("GET", "https://other.example/a", undefined, { headers: { authorization: "Bearer THEIRS" } });
  assert.deepEqual(seen.map((s) => s.auth), [null, "Bearer SECRET", "Bearer THEIRS"]);
});

test("sseAdapter: the bearer never reaches a cross-origin absolute path", async () => {
  const { fn, seen } = recordingFetch("data: 1\n\n", "text/event-stream");
  const t = sseAdapter({ auth: "SECRET", fetch: fn });
  for await (const _ of t.serverStream(at("https://evil.example/events"), undefined, {})) void _;
  for await (const _ of t.serverStream(at("/events"), undefined, { auth: "SECRET" })) void _;
  assert.deepEqual(seen.map((s) => [s.url, s.auth]), [
    ["https://evil.example/events", null],
    ["/events", "Bearer SECRET"],
  ]);
});

test("sseAdapter: the bearer still reaches its baseUrl", async () => {
  const { fn, seen } = recordingFetch("data: 1\n\n", "text/event-stream");
  const t = sseAdapter({ baseUrl: "https://trusted.example", auth: "SECRET", fetch: fn });
  for await (const _ of t.serverStream(at("/events"), undefined, {})) void _;
  assert.deepEqual(seen.map((s) => [s.url, s.auth]), [["https://trusted.example/events", "Bearer SECRET"]]);
});

test("sseAdapter: the check is on the URL it fetches (base + path), not on the path alone", async () => {
  // The SSE adapter joins baseUrl and path as text, so an absolute path lands on
  // another host; a check of the path alone would call it trusted.
  const { fn, seen } = recordingFetch("data: 1\n\n", "text/event-stream");
  const t = sseAdapter({ baseUrl: "https://trusted.example", auth: "SECRET", fetch: fn });
  for await (const _ of t.serverStream(at("https://trusted.example/events"), undefined, {})) void _;
  assert.equal(seen.length, 1);
  assert.equal(new URL(seen[0]!.url).origin === "https://trusted.example", false);
  assert.equal(seen[0]!.auth, null);
});
