// SR-02 / Reversa F42: nodeListener must stream the Response body. It awaited
// `response.arrayBuffer()`, so in Node the SSR stream left only when the last
// boundary resolved, and the shell could not paint early (ADR 0011).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, get, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { html } from "@dxjs/dom";
import { renderToStream, suspense } from "@dxjs/server";
import { nodeListener } from "../src/edge.ts";

const enc = new TextEncoder();

async function listen(make: () => Response): Promise<{ server: Server; port: number }> {
  const server = createServer(nodeListener(async () => make()));
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return { server, port: (server.address() as AddressInfo).port };
}

/** The response head, which must not wait for the end of the body: after 2 s
 *  the test fails on an assertion instead of hanging. */
function request(port: number, method = "GET"): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new assert.AssertionError({ message: "no response head after 2 s: the body is buffered before anything is sent" })), 2000);
    const req = get({ host: "127.0.0.1", port, path: "/", method }, (res) => {
      clearTimeout(t);
      resolve(res);
    });
    req.on("error", reject);
  });
}

/** Close the listener and the connections a held body keeps open. */
function stop(server: Server): void {
  server.closeAllConnections();
  server.close();
}

/** Resolves with the first chunk, or with `null` if none comes within `ms`. */
function firstChunk(res: IncomingMessage, ms: number): Promise<string | null> {
  return new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), ms);
    res.once("data", (c: Buffer) => {
      clearTimeout(t);
      resolve(c.toString());
    });
  });
}

test("F42: the first chunk reaches the client before the handler writes the second", async () => {
  let release!: () => void;
  const gate = new Promise<void>((r) => (release = r));
  const { server, port } = await listen(
    () =>
      new Response(
        new ReadableStream<Uint8Array>({
          async start(c) {
            c.enqueue(enc.encode("<shell>"));
            await gate; // the second chunk waits for the client to have the first
            c.enqueue(enc.encode("<slot>"));
            c.close();
          },
        }),
        { headers: { "content-type": "text/html" } },
      ),
  );
  try {
    const res = await request(port);
    assert.equal(res.headers["content-type"], "text/html");
    const first = await firstChunk(res, 2000);
    release();
    assert.equal(first, "<shell>", "the shell is held until the whole body is ready");
    let rest = "";
    for await (const c of res) rest += c;
    assert.equal(rest, "<slot>");
  } finally {
    release();
    stop(server);
  }
});

test("ADR 0011 end to end: the SSR shell reaches the browser before the suspense resolves", async () => {
  let resolveData!: () => void;
  const data = new Promise<void>((r) => (resolveData = r));
  const view = html`<main><h1>Painel</h1>${suspense("a carregar…", async () => {
    await data; // resolves only once the client holds the shell
    return html`<p id="nos">3 nós</p>`;
  })}</main>`;
  const { server, port } = await listen(() => new Response(renderToStream(view), { headers: { "content-type": "text/html" } }));
  try {
    const res = await request(port);
    const first = await firstChunk(res, 2000);
    resolveData();
    assert.ok(first?.includes("<h1>Painel</h1>"), `the shell came first: ${first}`);
    assert.ok(!first?.includes("3 nós"));
    let rest = "";
    for await (const c of res) rest += c;
    assert.ok(rest.includes(`<p id="nos">3 nós</p>`));
  } finally {
    resolveData();
    stop(server);
  }
});

test("a client that goes away cancels the body, so the render stops", async () => {
  let cancelled!: (reason: unknown) => void;
  const wasCancelled = new Promise((r) => (cancelled = r));
  const { server, port } = await listen(
    () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(c) {
            c.enqueue(enc.encode("<shell>"));
          },
          cancel: (reason) => cancelled(reason),
        }),
      ),
  );
  try {
    const res = await request(port);
    assert.equal(await firstChunk(res, 2000), "<shell>");
    res.destroy();
    const outcome = await Promise.race([wasCancelled.then(() => "cancelled"), new Promise((r) => setTimeout(() => r("still running"), 2000))]);
    assert.equal(outcome, "cancelled");
  } finally {
    stop(server);
  }
});

test("a body that fails half-way cuts the connection instead of ending it cleanly", async () => {
  let fail!: () => void;
  const failNow = new Promise<void>((r) => (fail = r));
  const { server, port } = await listen(
    () =>
      new Response(
        new ReadableStream<Uint8Array>({
          async start(c) {
            c.enqueue(enc.encode("<shell>"));
            await failNow;
            c.error(new Error("boundary threw"));
          },
        }),
      ),
  );
  try {
    const res = await request(port);
    assert.equal(await firstChunk(res, 2000), "<shell>");
    const ended = new Promise<string>((resolve) => {
      res.on("end", () => resolve("clean end"));
      res.on("aborted", () => resolve("aborted"));
      res.on("error", () => resolve("aborted"));
      res.on("close", () => resolve(res.complete ? "clean end" : "aborted"));
      res.resume();
    });
    fail();
    assert.equal(await ended, "aborted", "a truncated page must not look complete");
  } finally {
    stop(server);
  }
});

test("a slow client applies backpressure: the body is not read ahead without bound", async () => {
  let pulls = 0;
  const chunk = new Uint8Array(16 * 1024);
  const { server, port } = await listen(
    () =>
      new Response(
        new ReadableStream<Uint8Array>(
          {
            pull(c) {
              pulls++;
              if (pulls >= 4096) c.close(); // 64 MiB if nothing holds it back
              else c.enqueue(chunk);
            },
          },
          { highWaterMark: 1 },
        ),
      ),
  );
  try {
    const res = await request(port);
    res.pause(); // the client reads nothing
    await new Promise((r) => setTimeout(r, 400));
    assert.ok(pulls < 1024, `read ${pulls} chunks of 16 KiB ahead of a client that reads nothing`);
    res.destroy();
  } finally {
    stop(server);
  }
});

test("a bodyless response and a HEAD request end at once", async () => {
  const { server, port } = await listen(() => new Response(null, { status: 204 }));
  try {
    const res = await request(port);
    assert.equal(res.statusCode, 204);
    res.resume();
    await new Promise((r) => res.on("end", r));
  } finally {
    stop(server);
  }
  // HEAD: a body that would never end is cancelled, not rendered for nothing.
  let cancelled = false;
  const head = await listen(
    () =>
      new Response(new ReadableStream<Uint8Array>({ cancel: () => void (cancelled = true) }), {
        headers: { "content-type": "text/html" },
      }),
  );
  try {
    const res = await request(head.port, "HEAD");
    assert.equal(res.statusCode, 200);
    assert.equal(res.headers["content-type"], "text/html");
    res.resume();
    const ended = await Promise.race([
      new Promise((r) => res.on("end", () => r("end"))),
      new Promise((r) => setTimeout(() => r("still open"), 2000)),
    ]);
    assert.equal(ended, "end");
    assert.equal(cancelled, true);
  } finally {
    stop(head.server);
  }
});
