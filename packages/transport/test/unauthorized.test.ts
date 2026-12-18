// S-03 (ADR 0024): a 401 sends the user to sign in ONCE, however many calls see it.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  method, withInterceptors, inMemoryAdapter, transportError, onUnauthorized, isTransportFailure,
  type TransportFailure,
} from "../src/index.ts";

const me = method<void, string>({ id: "users.me" });
const feed = method<void, number>({ id: "feed.watch", kind: "serverStream" });

const denied = () => transportError("unauthenticated", "session expired", "unauthorized");

/** A deferred promise: settle it from the test. */
function deferred<T>() {
  let resolve!: (v: T) => void, reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

/** Each call to `users.me` takes the next scripted outcome. */
function scripted(outcomes: Array<() => Promise<string>>) {
  let n = 0;
  return inMemoryAdapter({ handlers: { "users.me": () => outcomes[n++]!() } });
}

test("five calls that hit a 401 together send the user to sign in once", async () => {
  const seen: TransportFailure[] = [];
  const t = withInterceptors(scripted(Array.from({ length: 5 }, () => async () => { throw denied(); })), onUnauthorized((f) => seen.push(f)));
  const results = await Promise.allSettled(Array.from({ length: 5 }, () => t.unary(me, undefined)));
  assert.equal(seen.length, 1, "one redirect, not five");
  assert.equal(seen[0]!.kind, "unauthorized");
  for (const r of results) {
    assert.equal(r.status, "rejected", "every caller still gets its failure");
    assert.ok(isTransportFailure((r as PromiseRejectedResult).reason));
    assert.equal(((r as PromiseRejectedResult).reason as TransportFailure).kind, "unauthorized");
  }
});

test("a failed sign-in (another 401) does not redirect again", async () => {
  let fired = 0;
  const t = withInterceptors(scripted([async () => { throw denied(); }, async () => { throw denied(); }]), onUnauthorized(() => fired++));
  await assert.rejects(t.unary(me, undefined));
  await assert.rejects(t.unary(me, undefined)); // e.g. the login form's wrong password
  assert.equal(fired, 1);
});

test("a success after the 401 re-arms it: the next expiry redirects again", async () => {
  let fired = 0;
  const t = withInterceptors(
    scripted([async () => { throw denied(); }, async () => "ana", async () => { throw denied(); }]),
    onUnauthorized(() => fired++),
  );
  await assert.rejects(t.unary(me, undefined));
  assert.equal(await t.unary(me, undefined), "ana"); // signed in again
  await assert.rejects(t.unary(me, undefined)); // the new session expires
  assert.equal(fired, 2);
});

test("a slow call started before the 401 does not re-arm it when it succeeds late", async () => {
  let fired = 0;
  const slow = deferred<string>();
  const t = withInterceptors(
    scripted([() => slow.promise, async () => { throw denied(); }, async () => { throw denied(); }]),
    onUnauthorized(() => fired++),
  );
  const early = t.unary(me, undefined); // in flight under the old session
  await assert.rejects(t.unary(me, undefined)); // 401: redirect
  slow.resolve("public data");
  assert.equal(await early, "public data");
  await assert.rejects(t.unary(me, undefined)); // still signed out
  assert.equal(fired, 1, "the late success proved nothing about the new session");
});

test("other failures (403, network) never redirect", async () => {
  let fired = 0;
  const t = withInterceptors(
    scripted([
      async () => { throw transportError("permission_denied", "no", "forbidden"); },
      async () => { throw transportError("unavailable", "down", "network"); },
      async () => { throw new Error("plain"); },
    ]),
    onUnauthorized(() => fired++),
  );
  for (let i = 0; i < 3; i++) await assert.rejects(t.unary(me, undefined));
  assert.equal(fired, 0);
});

test("a stream that fails with 401 redirects once; one that yields re-arms it", async () => {
  let fired = 0;
  let opens = 0;
  const base = inMemoryAdapter({
    handlers: {
      "feed.watch": () =>
        (async function* () {
          opens++;
          if (opens === 2) yield 7; // the second opening is authorised
          throw denied();
        })(),
    },
  });
  const t = withInterceptors(base, onUnauthorized(() => fired++));
  const drain = async () => {
    const got: number[] = [];
    try {
      for await (const v of t.serverStream(feed, undefined)) got.push(v);
    } catch (e) {
      assert.equal((e as TransportFailure).kind, "unauthorized");
    }
    return got;
  };
  assert.deepEqual(await drain(), []);
  assert.equal(fired, 1);
  assert.deepEqual(await drain(), [7], "the item reaches the caller, then the 401");
  assert.equal(fired, 2, "a yielded item proved the session, so its later 401 redirects");
});

test("one interceptor value shared by two transports redirects once for both", async () => {
  let fired = 0;
  const gate = onUnauthorized(() => fired++);
  const a = withInterceptors(scripted([async () => { throw denied(); }]), gate);
  const b = withInterceptors(scripted([async () => { throw denied(); }]), gate);
  await Promise.allSettled([a.unary(me, undefined), b.unary(me, undefined)]);
  assert.equal(fired, 1);
});
