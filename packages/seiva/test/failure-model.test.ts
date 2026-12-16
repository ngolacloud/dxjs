// F89 / F90 (Reversa, seiva) and ADR 0017: toSeivaError reads the transport's
// tagged failure, recognises the GrpcError the monorepo's own @dxjs/edge produces
// (a NUMERIC code), and no longer reports a programming TypeError as a network
// failure worth retrying.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { createGrpcChannel } from "@dxjs/edge";
import { createClient } from "@dxjs/transport";
import { toSeivaError } from "../src/index.ts";

async function grpcFailing(status: string) {
  const server = http2.createServer();
  server.on("stream", (stream) => {
    stream.on("data", () => {});
    stream.on("end", () => {
      stream.respond({ ":status": 200, "content-type": "application/grpc+proto" }, { waitForTrailers: true });
      stream.on("wantTrailers", () => stream.sendTrailers({ "grpc-status": status, "grpc-message": "x" }));
      stream.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  try {
    await createGrpcChannel({ url }).unary("svc", "M", new Uint8Array());
  } catch (e) {
    return e;
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
  throw new Error("expected a failure");
}

test("the GrpcError @dxjs/edge produces is recognised by its numeric code (F89)", async () => {
  const expected: Array<[string, string]> = [["7", "forbidden"], ["14", "server"], ["5", "not-found"], ["16", "unauthorized"], ["8", "rate-limit"]];
  for (const [code, kind] of expected) {
    const s = toSeivaError(await grpcFailing(code));
    assert.equal(s.kind, kind, `grpc-status ${code}`);
    assert.equal(s.code, code);
    assert.equal(s.retryable, false, "the bare channel never claims a replay is safe");
  }
});

test("an untagged GrpcError with a numeric code is still mapped (older producers)", () => {
  const e = Object.assign(new Error("x"), { name: "GrpcError", code: 7 });
  assert.equal(toSeivaError(e).kind, "forbidden");
});

test("a programming TypeError is not the network and not retryable (F90)", () => {
  const s = toSeivaError(new TypeError("x.y is not a function"));
  assert.equal(s.kind, "unknown");
  assert.equal(s.retryable, false);
});

test("a fetch failure tagged by the transport keeps its kind and its idempotency verdict", async () => {
  const fetchFails = (async () => {
    throw new TypeError("Failed to fetch");
  }) as unknown as typeof fetch;
  const api = createClient({ fetch: fetchFails });
  const viaGet = await api.get("/x").catch((e: unknown) => toSeivaError(e));
  const viaPost = await api.post("/x", {}).catch((e: unknown) => toSeivaError(e));
  assert.equal(viaGet.kind, "network");
  assert.equal(viaGet.retryable, true);
  assert.equal(viaPost.kind, "network");
  assert.equal(viaPost.retryable, false, "a POST that may have reached the server is not replayed");
});

test("request id and trace id reach the SeivaError, separately", async () => {
  const f = (async () =>
    new Response(JSON.stringify({ title: "Conflict", status: 409, trace_id: "t-1" }), {
      status: 409,
      headers: { "content-type": "application/problem+json", "x-request-id": "r-1" },
    })) as unknown as typeof fetch;
  const s = await createClient({ fetch: f }).put("/x", {}).catch((e: unknown) => toSeivaError(e));
  assert.equal(s.kind, "conflict");
  assert.equal(s.requestId, "r-1");
  assert.equal(s.traceId, "t-1");
});
