// Issue #85: resource() cleared `error` when each attempt started, so a view that
// refreshes during an outage went from "down" to "fine" and back on every attempt.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot, effect, signal } from "@dxjs/core";
import { resource } from "../src/index.ts";

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 5));

test("#85: the error stays until an attempt succeeds, and no state is mixed", async () => {
  await createRoot(async (dispose) => {
    let bad = false;
    let n = 0;
    const r = resource(async () => {
      if (bad) throw new Error("503");
      return `ok${++n}`;
    });
    const seen: string[] = [];
    effect(() => {
      seen.push(`${r()} ${(r.error() as Error | undefined)?.message ?? "-"} ${r.loading()}`);
    });
    await settle();
    bad = true;
    r.refetch();
    await settle();
    r.refetch(); // still down
    await settle();
    bad = false;
    r.refetch();
    await settle();
    assert.deepEqual(seen, [
      "undefined - true",
      "ok1 - false",
      "ok1 - true",
      "ok1 503 false",
      "ok1 503 true", // was "ok1 - true": nothing had succeeded
      "ok1 503 false",
      "ok1 503 true",
      "ok2 - false",
    ]);
    dispose();
  });
});

test("#85: the error stays when a dependency starts the new attempt", async () => {
  await createRoot(async (dispose) => {
    const id = signal(1);
    const r = resource(async () => {
      if (id() === 1) throw new Error("gone");
      return id.peek();
    });
    await settle();
    id.set(2);
    assert.equal((r.error() as Error).message, "gone");
    await settle();
    assert.equal(r.error(), undefined);
    assert.equal(r(), 2);
    dispose();
  });
});
