// Issue #97: an interactive terminal needs raw bytes both ways on one socket, and a
// ticket that does not travel in the URL. Real sockets: Node's WebSocket client
// against a small server.
import { test } from "node:test";
import assert from "node:assert/strict";
import { isTransportFailure, method, transportError, wsAdapter } from "../src/index.ts";
import { openChannel, type Channel } from "../src/channel.ts";
import { wsServer, type Peer } from "./helpers/ws-server.ts";

async function withServer(onPeer: (p: Peer) => void, body: (url: string) => Promise<void>, refuse?: number): Promise<void> {
  const s = await wsServer(onPeer, refuse);
  try {
    await body(s.url);
  } finally {
    await s.stop();
  }
}
async function read(ch: Channel, n = Infinity): Promise<Array<Uint8Array | string>> {
  const out: Array<Uint8Array | string> = [];
  for await (const f of ch) if (out.push(f) >= n) break;
  return out;
}
const every = Uint8Array.from({ length: 256 }, (_, i) => i);

test("#97: bytes go and come back as they are; text stays text and is not parsed", async () => {
  await withServer(
    (p) => (p.onFrame = (d) => p.send(d)),
    async (url) => {
      const ch = await openChannel(url);
      ch.send(every);
      ch.send('{"cols":80}');
      ch.send(new Uint8Array(70_000).fill(7));
      const [a, b, c] = await read(ch, 3);
      assert.ok(a instanceof Uint8Array);
      assert.deepEqual(a, every);
      assert.equal(b, '{"cols":80}');
      assert.equal((c as Uint8Array).length, 70_000);
      ch.close();
      assert.equal((await ch.closed).code, 1000);
    },
  );
});

test("#97: by default the ticket is the first frame, and is not in the URL", async () => {
  const got: unknown[] = [];
  let path = "";
  await withServer(
    (p) => {
      path = p.req.url!;
      p.onFrame = (d) => {
        got.push(d);
        if (got.length === 2) p.close(1000);
      };
    },
    async (url) => {
      const ch = await openChannel(url, { ticket: async () => "T1" });
      ch.send("ls\r");
      assert.deepEqual(await read(ch), []);
      assert.equal(path, "/console");
      assert.deepEqual(got, ['{"type":"ticket","ticket":"T1"}', "ls\r"]);
    },
  );
});

test("#97: ticketIn 'url' puts it in the query, and sends no ticket frame", async () => {
  let path = "";
  const got: unknown[] = [];
  await withServer(
    (p) => ((path = p.req.url!), (p.onFrame = (d) => (got.push(d), p.close(1000)))),
    async (url) => {
      const ch = await openChannel(url, { ticket: async () => "a b&c", ticketIn: "url", ticketParam: "t" });
      ch.send("x");
      await read(ch);
      assert.equal(new URL(path, "http://h").searchParams.get("t"), "a b&c");
      assert.deepEqual(got, ["x"]);
    },
  );
});

test("#97: wsAdapter can keep the ticket out of the URL too", async () => {
  let path = "";
  const got: unknown[] = [];
  await withServer(
    (p) => ((path = p.req.url!), (p.onFrame = (d) => (got.push(d), got.length === 2 && p.close(1000)))),
    async (url) => {
      const t = wsAdapter({ url, ticket: async () => "T1", ticketIn: "message" });
      for await (const _ of t.serverStream(method({ id: "x.watch", kind: "serverStream" }), { room: 1 })) void _;
      assert.equal(path, "/console");
      assert.deepEqual(got, ['{"type":"ticket","ticket":"T1"}', '{"room":1}']);
    },
  );
});

test("#97: a close with a code is an error with a kind, after the frames before it", async () => {
  await withServer(
    (p) => {
      p.send("bye");
      p.close(1008, "ticket spent");
    },
    async (url) => {
      const ch = await openChannel(url);
      assert.deepEqual(await ch.closed, { code: 1008, reason: "ticket spent" });
      const got: unknown[] = [];
      await assert.rejects(
        async () => {
          for await (const f of ch) got.push(f);
        },
        (e) => isTransportFailure(e) && e.kind === "forbidden" && /1008 ticket spent/.test(e.message),
      );
      assert.deepEqual(got, ["bye"]);
      assert.throws(() => ch.send("x"), /closed/);
    },
  );
});

test("#97: a cut connection is a network failure; a refused handshake rejects", async () => {
  await withServer(
    (p) => setTimeout(() => p.drop(), 10),
    async (url) => {
      const ch = await openChannel(url);
      await assert.rejects(read(ch), { kind: "network" });
    },
  );
  await withServer(() => {}, (url) => assert.rejects(openChannel(url), { kind: "network" }), 403);
});

test("#97: a reader that falls behind gets overflow, by frames and by bytes", async () => {
  for (const [opts, size] of [[{ maxQueue: 3 }, 1], [{ maxQueueBytes: 250 }, 100]] as const) {
    await withServer(
      (p) => {
        for (let i = 0; i < 10; i++) p.send(new Uint8Array(size));
      },
      async (url) => {
        const ch = await openChannel(url, opts);
        await ch.closed;
        let n = 0;
        await assert.rejects(
          async () => {
            for await (const _ of ch) n += _.length;
          },
          { kind: "overflow" },
        );
        assert.equal(n, size === 1 ? 3 : 200, "what was queued is still delivered");
      },
    );
  }
});

test("#97: aborting closes it, open or opening; a failed ticket keeps its own error", async () => {
  await withServer(
    () => {},
    async (url) => {
      const ac = new AbortController();
      const ch = await openChannel(url, { signal: ac.signal });
      const reading = read(ch);
      ac.abort();
      assert.deepEqual(await reading, [], "our own abort is a clean end");
      await assert.rejects(openChannel(url, { signal: ac.signal }), { kind: "aborted" });
      const opening = new AbortController();
      const p = openChannel(url, { signal: opening.signal });
      opening.abort();
      await assert.rejects(p, { kind: "aborted" });
      const denied = transportError("unauthenticated", "no session", "unauthorized");
      await assert.rejects(openChannel(url, { ticket: () => Promise.reject(denied) }), denied);
      await assert.rejects(openChannel(url, { ticket: async () => "" }), { kind: "unauthorized" });
    },
  );
});
