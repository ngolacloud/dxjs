// Mutations (Gate zero Q-01): pending/success/error, optimistic update with
// rollback, and the session boundary of ADR 0019 applied to writes.
//
// The shape follows the TanStack Query mutation lifecycle (onMutate → mutationFn →
// onSuccess | onError → onSettled; what onMutate returns is handed to onError so
// it can roll the optimistic change back). A mutation is never retried (T-04).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createQueryClient, mutation, query } from "../src/index.ts";

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** A promise the test settles by hand: the "server" answers when told to. */
function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

test("pending → success: the lifecycle runs once, in order, and the handle reflects it", async () => {
  const client = createQueryClient();
  const server = deferred<string>();
  const seen: string[] = [];
  const m = mutation(client, {
    mutationFn: (name: string) => (seen.push(`fn:${name}`), server.promise),
    onMutate: (name) => (seen.push(`mutate:${name}`), { tag: 1 }),
    onSuccess: (data, name, ctx) => void seen.push(`success:${data}:${name}:${ctx?.tag}`),
    onError: () => void seen.push("error"),
    onSettled: (data, err, name) => void seen.push(`settled:${data}:${err}:${name}`),
  });
  assert.equal(m.isPending(), false);
  const done = m.mutateAsync("ana");
  assert.equal(m.isPending(), true, "pending from the moment mutate is called");
  await tick();
  server.resolve("ok");
  assert.equal(await done, "ok");
  assert.equal(m.isPending(), false);
  assert.equal(m.data(), "ok");
  assert.equal(m.error(), undefined);
  assert.deepEqual(seen, ["mutate:ana", "fn:ana", "success:ok:ana:1", "settled:ok:undefined:ana"]);
});

test("a failed mutation is not retried; error() holds the error; mutate() does not throw", async () => {
  const client = createQueryClient();
  let calls = 0;
  const boom = new Error("409");
  const m = mutation(client, { mutationFn: async (_: number) => (calls++, Promise.reject(boom)) });
  await assert.rejects(m.mutateAsync(1), boom);
  assert.equal(calls, 1, "the server was called exactly once");
  assert.equal(m.error(), boom);
  assert.equal(m.isPending(), false);
  // mutate() is for event handlers: the failure lands in error(), not as an
  // unhandled rejection.
  const r = m.mutate(2);
  assert.equal(r, undefined);
  await tick();
  await tick();
  assert.equal(calls, 2);
  m.reset();
  assert.equal(m.error(), undefined, "reset() clears the last result");
});

test("optimistic update shows at once and is rolled back when the server refuses", async () => {
  const client = createQueryClient();
  const server = deferred<string[]>();
  await createRoot(async (dispose) => {
    const todos = query(client, ["todos"], async () => ["a"], { staleTime: Infinity });
    await tick();
    const add = mutation(client, {
      mutationFn: (_t: string) => server.promise,
      onMutate: (t) => {
        const prev = client.getData<string[]>(["todos"]);
        client.setData(["todos"], [...(prev ?? []), t]);
        return { prev };
      },
      onError: (_e, _t, ctx) => client.setData(["todos"], ctx?.prev),
    });
    add.mutate("b");
    await tick();
    assert.deepEqual(todos.data(), ["a", "b"], "the change is on screen before the server answers");
    server.reject(new Error("422"));
    await tick();
    await tick();
    assert.deepEqual(todos.data(), ["a"], "rolled back to what was there before");
    assert.equal((add.error() as Error).message, "422");
    dispose();
  });
});

test("cancel(): a refetch already in flight cannot overwrite the optimistic value", async () => {
  const client = createQueryClient();
  let answer = deferred<string>();
  let seenSignal: AbortSignal | undefined;
  await createRoot(async (dispose) => {
    const q = query(client, ["name"], ({ signal }) => ((seenSignal = signal), answer.promise));
    answer.resolve("old");
    await tick();
    assert.equal(q.data(), "old");
    answer = deferred<string>();
    void client.invalidate(["name"]); // a background refetch starts...
    assert.equal(q.isFetching(), true);
    client.cancel(["name"]); // ...and onMutate cancels it before writing
    client.setData(["name"], "new (optimistic)");
    assert.equal(seenSignal?.aborted, true, "the fetch was told to stop");
    assert.equal(q.isFetching(), false);
    answer.resolve("old (late)");
    await tick();
    assert.equal(q.data(), "new (optimistic)", "the late answer was dropped");
    dispose();
  });
});

test("two calls in flight: pending until both settle; data is the latest call's", async () => {
  const client = createQueryClient();
  const slow = deferred<string>();
  const fast = deferred<string>();
  const m = mutation(client, { mutationFn: (v: string) => (v === "slow" ? slow.promise : fast.promise) });
  const a = m.mutateAsync("slow");
  const b = m.mutateAsync("fast");
  fast.resolve("fast");
  await b;
  assert.equal(m.isPending(), true, "the first call is still running");
  assert.equal(m.data(), "fast");
  slow.resolve("slow");
  await a;
  assert.equal(m.isPending(), false);
  assert.equal(m.data(), "fast", "an older call settling late does not overwrite the latest");
});

test("ADR 0019: clear() during a mutation — no rollback into the new session, no callbacks", async () => {
  const client = createQueryClient();
  const server = deferred<string>();
  let who = "alice";
  const calls: string[] = [];
  let seenSignal: AbortSignal | undefined;
  await createRoot(async (dispose) => {
    const me = query(client, ["me"], async () => who);
    await tick();
    const rename = mutation(client, {
      mutationFn: (_n: string, { signal }) => ((seenSignal = signal), server.promise),
      onMutate: () => ({ prev: client.getData<string>(["me"]) }),
      onError: (_e, _n, ctx) => (calls.push("error"), client.setData(["me"], ctx?.prev)),
      onSuccess: () => void calls.push("success"),
      onSettled: () => void calls.push("settled"),
    });
    const done = rename.mutateAsync("alicia");
    await tick();
    who = "bob";
    client.clear();
    assert.equal(seenSignal?.aborted, true, "the request of the old session was told to stop");
    assert.equal(rename.isPending(), false, "the new session has nothing pending");
    await tick();
    assert.equal(me.data(), "bob");
    server.reject(new Error("late failure"));
    await assert.rejects(done);
    assert.deepEqual(calls, [], "no callback ran for the old session");
    assert.equal(me.data(), "bob", "alice's snapshot was not rolled back onto bob's screen");
    assert.equal(rename.error(), undefined);
    dispose();
  });
});

test("ADR 0019: a late success of the old session writes nothing", async () => {
  const client = createQueryClient();
  const server = deferred<string>();
  let success = 0;
  let sent = 0;
  const m = mutation(client, {
    mutationFn: (_: number) => (sent++, server.promise),
    onSuccess: () => void success++,
  });
  const done = m.mutateAsync(1);
  await tick();
  assert.equal(sent, 1, "the request is on the wire when the session ends");
  client.clear();
  server.resolve("alice's result");
  await assert.rejects(done);
  assert.equal(success, 0);
  assert.equal(m.data(), undefined);
});

test("ADR 0019: clear() takes a finished mutation's result off the screen", async () => {
  const client = createQueryClient();
  const m = mutation(client, { mutationFn: async (v: string) => `saved ${v}` });
  await m.mutateAsync("alice's card");
  assert.equal(m.data(), "saved alice's card");
  let seen: unknown = "unset";
  await createRoot(async (dispose) => {
    const { effect } = await import("@dxjs/core");
    effect(() => void (seen = m.data()));
    client.clear();
    assert.equal(seen, undefined, "the old result left the screen reactively");
    dispose();
  });
  assert.equal(m.data(), undefined);
});

test("onMutate throwing: mutationFn never runs, onError gets no context", async () => {
  const client = createQueryClient();
  let ran = false;
  let ctxSeen: unknown = "unset";
  const m = mutation(client, {
    mutationFn: async (_: number) => ((ran = true), 1),
    onMutate: () => {
      throw new Error("bad input");
    },
    onError: (_e, _v, ctx) => void (ctxSeen = ctx),
  });
  await assert.rejects(m.mutateAsync(1), /bad input/);
  assert.equal(ran, false);
  assert.equal(ctxSeen, undefined);
});

test("ADR 0019: clear() while onMutate is still running — the old session's write is never sent", async () => {
  const client = createQueryClient();
  const gate = deferred<void>();
  let sent = 0;
  const m = mutation(client, {
    mutationFn: async (_: number) => (sent++, "x"),
    onMutate: () => gate.promise, // e.g. awaiting client.cancel + a snapshot
  });
  const done = m.mutateAsync(1);
  client.clear();
  gate.resolve();
  await assert.rejects(done);
  assert.equal(sent, 0, "mutationFn did not run for a session that already ended");
});
