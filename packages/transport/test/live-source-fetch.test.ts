// Issue #93: createLiveSource ended as `failed` with no reason after a refusal, because
// an EventSource hides the HTTP status. The fetch source has the same API and knows it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { createRoot, effect } from "@dxjs/core";
import { createLiveSource, transportError, type TransportFailure } from "../src/index.ts";
import { createFetchLiveSource, type FetchLiveSourceConfig } from "../src/live-source.ts";

type Answer = { status?: number; text?: string; hold?: boolean };

async function serve(answers: Answer[]): Promise<{ url: string; reqs: IncomingMessage[]; close: () => Promise<void> }> {
  const reqs: IncomingMessage[] = [];
  const server = createServer((req, res) => {
    reqs.push(req);
    const a = answers[Math.min(reqs.length, answers.length) - 1]!;
    const status = a.status ?? 200;
    res.writeHead(status, { "content-type": status === 200 ? "text/event-stream" : "application/problem+json" });
    res.write(a.text ?? (status === 200 ? ": hi\n\n" : JSON.stringify({ title: "no", status })));
    if (!a.hold) res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/events`,
    reqs,
    close: async () => {
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

async function until(ok: () => boolean): Promise<void> {
  for (let i = 0; i < 400 && !ok(); i++) await new Promise((r) => setTimeout(r, 5));
  assert.ok(ok(), "condition not reached in 2 s");
}

/** One topic `n` over a source, with every status it went through. */
async function source(
  answers: Answer[],
  config: FetchLiveSourceConfig,
  body: (s: { n: () => number; live: ReturnType<typeof createFetchLiveSource>; seen: string[]; reqs: IncomingMessage[] }) => Promise<void>,
): Promise<void> {
  const srv = await serve(answers);
  try {
    await createRoot(async (dispose) => {
      const live = createFetchLiveSource(srv.url, { minRetryMs: 1, maxRetryMs: 5, ...config });
      const seen: string[] = [];
      effect(() => {
        seen.push(live.status());
      });
      const n = live.signal<number>("n", { initial: 0, fold: (p, d) => p + (d as number) });
      try {
        await body({ n, live, seen, reqs: srv.reqs });
      } finally {
        dispose();
      }
    });
  } finally {
    await srv.close();
  }
}

test("#93: the EventSource one still cannot say why (documented limit)", () => {
  createRoot((dispose) => {
    class Refused {
      readyState = 2;
      onerror: (() => void) | null = null;
      constructor() {
        queued.push(() => this.onerror?.());
      }
      addEventListener(): void {}
      removeEventListener(): void {}
      close(): void {}
    }
    const queued: Array<() => void> = [];
    const live = createLiveSource("/e", { EventSource: Refused as unknown as typeof EventSource, schedule: (fn) => (fn(), () => {}) });
    live.signal("n", { initial: 0 });
    for (let f; (f = queued.shift()); ) f();
    assert.equal(live.status(), "failed");
    dispose();
  });
});

for (const status of [401, 403, 410]) {
  test(`#93: a ${status} stops the source, with the reason`, async () => {
    await source([{ status }], {}, async ({ live, reqs }) => {
      await until(() => live.status() === "failed");
      assert.equal(reqs.length, 1);
      assert.equal((live.error() as TransportFailure).status, status);
      assert.equal((live.error() as TransportFailure).problem?.title, "no");
    });
  });
}

test("#93: an outage is not a refusal: it reconnects and resumes, with no error", async () => {
  await source(
    [{ text: "id: 7\nevent: n\ndata: 1\n\n" }, { status: 503 }, { text: "id: 8\nevent: n\ndata: 2\n\n", hold: true }],
    {},
    async ({ n, live, seen, reqs }) => {
      await until(() => n() === 3);
      assert.equal(live.status(), "connected");
      assert.equal(live.error(), undefined);
      assert.ok(seen.includes("reconnecting"), seen.join(" "));
      assert.deepEqual(reqs.map((r) => r.headers["last-event-id"]), [undefined, "7", "7"]);
    },
  );
});

test("#93: after a 410, onRefused reads everything again and starts without a cursor", async () => {
  const asked: unknown[] = [];
  await source(
    [{ text: "id: 41\nevent: n\ndata: 1\n\n" }, { status: 410 }, { text: "event: n\ndata: 5\n\n", hold: true }],
    {
      onRefused: async (f, ctx) => {
        asked.push([f.status, ctx.lastEventId]);
        return { lastEventId: undefined };
      },
    },
    async ({ n, live, reqs }) => {
      await until(() => n() === 6);
      assert.deepEqual(asked, [[410, "41"]]);
      assert.deepEqual(reqs.map((r) => r.headers["last-event-id"]), [undefined, "41", undefined]);
      assert.equal(live.status(), "connected");
    },
  );
});

test("#93: after a 401, onRefused renews the session and the next connection carries it", async () => {
  let token = "old";
  const srv = await serve([{ status: 401 }, { text: "event: n\ndata: 1\n\n", hold: true }]);
  await createRoot(async (dispose) => {
    const live = createFetchLiveSource(srv.url, {
      trustedOrigin: new URL(srv.url).origin,
      auth: () => token,
      onRefused: async () => void (token = "new"),
    });
    const n = live.signal("n", { initial: 0 });
    await until(() => n() === 1);
    assert.deepEqual(srv.reqs.map((r) => r.headers.authorization), ["Bearer old", "Bearer new"]);
    dispose();
  });
  await srv.close();
});

test("#93: a remedy that does not work stops the source; it does not loop", async () => {
  let asked = 0;
  await source([{ status: 401 }], { onRefused: async () => void asked++ }, async ({ live, reqs }) => {
    await until(() => live.status() === "failed");
    assert.equal(asked, 1);
    assert.equal(reqs.length, 2);
    assert.equal((live.error() as TransportFailure).status, 401);
  });
});

test("#93: onRefused can stop the source with a reason of its own", async () => {
  const mine = transportError("signed-out", "signed out", "unauthorized");
  await source([{ status: 401 }], { onRefused: () => Promise.reject(mine) }, async ({ live }) => {
    await until(() => live.status() === "failed");
    assert.equal(live.error(), mine);
  });
});

test("#93: the bearer does not go to an origin nobody trusted", async () => {
  await source([{ text: "event: n\ndata: 1\n\n", hold: true }], { auth: "secret" }, async ({ n, reqs }) => {
    await until(() => n() === 1);
    assert.equal(reqs[0]!.headers.authorization, undefined);
  });
});

test("#93: closing the source ends the request, and nothing reopens", async () => {
  await source([{ text: "event: n\ndata: 1\n\n", hold: true }], {}, async ({ n, live, reqs }) => {
    await until(() => n() === 1);
    let gone = false;
    reqs[0]!.on("close", () => (gone = true));
    live.close();
    await until(() => gone);
    assert.equal(live.status(), "closed");
    await new Promise((r) => setTimeout(r, 30));
    assert.equal(reqs.length, 1);
  });
});
