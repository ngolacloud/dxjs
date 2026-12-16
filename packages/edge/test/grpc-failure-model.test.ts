// ADR 0017 at the gRPC edge, against a real HTTP/2 server: a non-OK status is a
// GrpcError tagged from its NUMERIC code, a malformed grpc-message no longer
// takes the process down (F43), and the native adapter decides `retryable` from
// the descriptor.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as http2 from "node:http2";
import type { AddressInfo } from "node:net";
import { method, isTransportFailure } from "@dxjs/transport";
import { createGrpcChannel, type GrpcError } from "../src/grpc.ts";
import { grpcNativeAdapter } from "../src/grpc-adapter.ts";

async function serverSending(status: string, message: string, where: "trailers" | "headers") {
  const server = http2.createServer();
  server.on("stream", (stream) => {
    stream.on("data", () => {});
    stream.on("end", () => {
      if (where === "headers") {
        // Trailers-only response: the status rides in the HEADERS frame.
        stream.respond({ ":status": 200, "content-type": "application/grpc+proto", "grpc-status": status, "grpc-message": message }, { endStream: true });
        return;
      }
      stream.respond({ ":status": 200, "content-type": "application/grpc+proto" }, { waitForTrailers: true });
      stream.on("wantTrailers", () => stream.sendTrailers({ "grpc-status": status, "grpc-message": message }));
      stream.end();
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise<void>((r) => server.close(() => r())) };
}

async function rejection(p: Promise<unknown>): Promise<GrpcError> {
  try {
    await p;
  } catch (e) {
    return e as GrpcError;
  }
  throw new Error("expected a rejection");
}

test("a non-OK status is a GrpcError tagged from its numeric code", async () => {
  const s = await serverSending("7", encodeURIComponent("access denied"), "trailers");
  try {
    const e = await rejection(createGrpcChannel({ url: s.url }).unary("svc", "Get", new Uint8Array()));
    assert.equal(e.name, "GrpcError");
    assert.equal(e.code, 7);
    assert.equal(e.details, "access denied");
    assert.ok(isTransportFailure(e));
    assert.equal(e.kind, "forbidden");
    assert.equal(e.retryable, false, "a channel cannot know whether replaying is safe");
  } finally {
    await s.close();
  }
});

for (const where of ["trailers", "headers"] as const) {
  test(`a malformed grpc-message in the ${where} is kept raw, not thrown (F43)`, async () => {
    const crashes: unknown[] = [];
    const onCrash = (e: unknown) => crashes.push(e);
    process.on("uncaughtException", onCrash);
    const s = await serverSending("14", "%E0%A4%A", where);
    try {
      const e = await rejection(createGrpcChannel({ url: s.url }).unary("svc", "Get", new Uint8Array()));
      assert.equal(e.code, 14);
      assert.equal(e.details, "%E0%A4%A");
      assert.equal(e.kind, "unavailable");
      await new Promise((r) => setTimeout(r, 20));
      assert.deepEqual(crashes.map(String), [], "nothing escaped as an uncaught exception");
    } finally {
      process.off("uncaughtException", onCrash);
      await s.close();
    }
  });
}

test("the native adapter marks a transient failure retryable only for an idempotent method", async () => {
  const s = await serverSending("14", "down", "trailers");
  const codec = { encode: () => new Uint8Array(), decode: () => null };
  try {
    const t = grpcNativeAdapter({ url: s.url, codec });
    const read = await rejection(t.unary(method({ id: "svc.Get", idempotent: true }), {}));
    const write = await rejection(t.unary(method({ id: "svc.Put" }), {}));
    assert.equal(read.kind, "unavailable");
    assert.equal(read.retryable, true);
    assert.equal(write.retryable, false);
  } finally {
    await s.close();
  }
});
