// Regression (Gate zero, N1): context is bound to the owner tree, not to the
// synchronous call stack. A computation created under `provide` reads the value
// it was created under every time it runs — including the re-runs a signal
// triggers long after `provide` returned. Before the fix, `inject` read a global
// stack, so any re-run (a list row added later, a branch shown later) fell back
// to the default value, silently: in a multi-tenant console, the wrong tenant.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  signal,
  computed,
  effect,
  batch,
  createRoot,
  createContext,
  provide,
  inject,
  captureContext,
} from "../src/index.ts";

test("an effect created under provide reads the provided value on later runs", () => {
  const Tenant = createContext("DEFAULT");
  const tick = signal(0);
  const seen: string[] = [];
  provide(Tenant, "luanda", () =>
    effect(() => {
      tick();
      seen.push(inject(Tenant));
    }),
  );
  tick.set(1);
  tick.set(2);
  assert.deepEqual(seen, ["luanda", "luanda", "luanda"]);
});

test("a computed first read outside provide still sees the value it was created under", () => {
  const Tenant = createContext("DEFAULT");
  const c = provide(Tenant, "windhoek", () => computed(() => inject(Tenant)));
  assert.equal(c(), "windhoek");
});

test("computations created during a re-run inherit the captured context", () => {
  const Tenant = createContext("DEFAULT");
  const show = signal(false);
  const seen: string[] = [];
  provide(Tenant, "luanda", () =>
    effect(() => {
      if (show()) effect(() => void seen.push(inject(Tenant)));
    }),
  );
  show.set(true);
  assert.deepEqual(seen, ["luanda"]);
});

test("nested providers resolve innermost-first on re-runs, per context", () => {
  const Tenant = createContext("DEFAULT");
  const Theme = createContext("light");
  const tick = signal(0);
  const seen: string[] = [];
  provide(Tenant, "outer", () =>
    provide(Theme, "dark", () =>
      provide(Tenant, "inner", () =>
        effect(() => {
          tick();
          seen.push(`${inject(Tenant)}/${inject(Theme)}`);
        }),
      ),
    ),
  );
  tick.set(1);
  assert.deepEqual(seen, ["inner/dark", "inner/dark"]);
});

test("two trees with different providers, one shared signal: no cross-talk", () => {
  const Tenant = createContext("DEFAULT");
  const shared = signal(0);
  const seen: string[] = [];
  const disposeA = provide(Tenant, "luanda", () =>
    createRoot((dispose) => {
      effect(() => void seen.push(`A${shared()}:${inject(Tenant)}`));
      return dispose;
    }),
  );
  const disposeB = provide(Tenant, "windhoek", () =>
    createRoot((dispose) => {
      effect(() => void seen.push(`B${shared()}:${inject(Tenant)}`));
      return dispose;
    }),
  );
  batch(() => shared.set(1));
  assert.deepEqual(seen.sort(), ["A0:luanda", "A1:luanda", "B0:windhoek", "B1:windhoek"]);
  disposeA();
  disposeB();
});

test("nothing leaks out of provide: after it returns, and in a plain callback", () => {
  const Tenant = createContext("DEFAULT");
  let later: (() => string) | undefined;
  provide(Tenant, "luanda", () => {
    later = () => inject(Tenant); // an event handler, a timer: not a computation
  });
  assert.equal(inject(Tenant), "DEFAULT");
  assert.equal(later!(), "DEFAULT", "a plain callback is not bound to the context it was written in");
});

test("provide restores the outer context when its function throws", () => {
  const Tenant = createContext("DEFAULT");
  assert.throws(() =>
    provide(Tenant, "luanda", () => {
      throw new Error("boom");
    }),
  );
  assert.equal(inject(Tenant), "DEFAULT");
  const seen: string[] = [];
  effect(() => void seen.push(inject(Tenant)));
  assert.deepEqual(seen, ["DEFAULT"], "a computation created after the throw is not under the failed provide");
});

test("captureContext resumes later work under the context it was taken in", async () => {
  const Tenant = createContext("DEFAULT");
  const run = provide(Tenant, "luanda", () => captureContext());
  assert.equal(inject(Tenant), "DEFAULT");
  const later = await Promise.resolve().then(() => run(() => inject(Tenant)));
  assert.equal(later, "luanda");
  assert.equal(inject(Tenant), "DEFAULT", "the snapshot is restored after the call");
  // Computations created inside the resumed call capture it too.
  const tick = signal(0);
  const seen: string[] = [];
  run(() => effect(() => void (tick(), seen.push(inject(Tenant)))));
  tick.set(1);
  assert.deepEqual(seen, ["luanda", "luanda"]);
});

test("captureContext taken inside a computation snapshots that computation's context", () => {
  const Tenant = createContext("DEFAULT");
  let run: (<T>(fn: () => T) => T) | undefined;
  provide(Tenant, "windhoek", () => effect(() => void (run = captureContext())));
  assert.equal(run!(() => inject(Tenant)), "windhoek");
});
