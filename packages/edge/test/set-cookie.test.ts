// Gate zero S-05 / Reversa F44: several Set-Cookie headers must all reach the
// client. nodeListener copied headers with setHeader, which REPLACES: a session
// cookie and a CSRF cookie in one response arrived as the last one only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, get, type IncomingHttpHeaders } from "node:http";
import type { AddressInfo } from "node:net";
import { nodeListener } from "../src/edge.ts";

async function serve(make: () => Response): Promise<IncomingHttpHeaders> {
  const server = createServer(nodeListener(async () => make()));
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  try {
    const { port } = server.address() as AddressInfo;
    // node:http keeps each Set-Cookie apart (fetch() would join them).
    return await new Promise((resolve, reject) => {
      get({ host: "127.0.0.1", port, path: "/" }, (res) => {
        res.resume();
        res.on("end", () => resolve(res.headers));
      }).on("error", reject);
    });
  } finally {
    server.close();
  }
}

test("F44: every Set-Cookie of the response reaches the client", async () => {
  const headers = await serve(() => {
    const h = new Headers({ "content-type": "text/plain" });
    h.append("set-cookie", "session=abc; Path=/; HttpOnly; Secure; SameSite=Lax");
    h.append("set-cookie", "csrf=xyz; Path=/; Secure; SameSite=Strict");
    return new Response("ok", { headers: h });
  });
  assert.deepEqual(headers["set-cookie"], [
    "session=abc; Path=/; HttpOnly; Secure; SameSite=Lax",
    "csrf=xyz; Path=/; Secure; SameSite=Strict",
  ]);
  assert.equal(headers["content-type"], "text/plain");
});

test("a single Set-Cookie and the other headers are unchanged", async () => {
  const headers = await serve(
    () => new Response("ok", { headers: { "set-cookie": "a=1; Path=/", "x-request-id": "r1", vary: "accept" } }),
  );
  assert.deepEqual(headers["set-cookie"], ["a=1; Path=/"]);
  assert.equal(headers["x-request-id"], "r1");
  assert.equal(headers.vary, "accept");
});

test("a response without Set-Cookie sends none", async () => {
  const headers = await serve(() => new Response("ok"));
  assert.equal(headers["set-cookie"], undefined);
});
