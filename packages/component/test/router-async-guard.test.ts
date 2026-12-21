// RT-02: a guard may answer later (`Promise<boolean | string>`): "is the session
// still valid?", "may this user open this project?". The rules:
// - the screen that was there stays until every guard has answered; `pending()`
//   says a navigation is waiting;
// - the loaders run only after the last guard said yes (ADR 0021 still holds);
// - a newer navigation wins: a late verdict of an older one changes nothing, and
//   the older one's `ctx.signal` is aborted so its check can stop;
// - a guard that rejects blocks (fail closed) and its error is `router.error()`.
// Synchronous guards keep landing synchronously.
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "@dxjs/dom";
import { component } from "../src/index.ts";
import { createRouter, type RouteContext } from "../src/router.ts";

void body;
function reset(path = "/") {
  (globalThis as { history: History }).history.replaceState(null, "", path);
}
const Page = component<RouteContext>((c) => html`<p>${c.path}</p>`);
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const leaf = (r: ReturnType<typeof createRouter>) => r.current()?.route.path;

function deferred<T>(): { promise: Promise<T>; resolve: (v: T) => void; reject: (e: unknown) => void } {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
}

test("an async guard that allows: the old screen stays while it thinks, then the route lands", async () => {
  reset("/home");
  const check = deferred<boolean>();
  const order: string[] = [];
  const r = createRouter([
    { path: "/home", component: Page },
    {
      path: "/admin",
      component: Page,
      guard: () => (order.push("guard"), check.promise),
      loader: () => void order.push("loader"),
    },
  ]);
  assert.equal(r.pending(), false);
  r.navigate("/admin");
  assert.equal(leaf(r), "/home", "nothing changed on screen yet");
  assert.equal(r.pending(), true, "the router says a navigation is waiting");
  assert.deepEqual(order, ["guard"], "the loader waits for the verdict (ADR 0021)");
  check.resolve(true);
  await tick();
  assert.equal(leaf(r), "/admin");
  assert.equal(r.pending(), false);
  assert.deepEqual(order, ["guard", "loader"]);
  r.dispose();
});

test("an async guard that says no: fallback, the loader never runs, the check's signal is aborted", async () => {
  reset("/home");
  const check = deferred<boolean>();
  let loaded = false;
  let sig: AbortSignal | undefined;
  const r = createRouter(
    [
      { path: "/home", component: Page },
      { path: "/login", component: Page },
      {
        path: "/admin",
        component: Page,
        guard: (c) => ((sig = c.signal), check.promise),
        loader: () => void (loaded = true),
      },
    ],
    { fallback: "/login" },
  );
  r.navigate("/admin");
  check.resolve(false);
  await tick();
  assert.equal(leaf(r), "/login");
  assert.equal(loaded, false);
  assert.equal(sig?.aborted, true, "the level that never landed releases its signal");
  assert.equal(r.pending(), false);
  r.dispose();
});

test("an async guard may redirect", async () => {
  reset("/home");
  const r = createRouter([
    { path: "/home", component: Page },
    { path: "/login", component: Page },
    { path: "/admin", component: Page, guard: async () => "/login" },
  ]);
  r.navigate("/admin");
  await tick();
  assert.equal(leaf(r), "/login");
  assert.equal(globalThis.location.pathname, "/login");
  r.dispose();
});

test("a newer navigation wins: the late verdict of the older one changes nothing", async () => {
  reset("/home");
  const slow = deferred<boolean>();
  let sig: AbortSignal | undefined;
  let loaded = 0;
  const r = createRouter([
    { path: "/home", component: Page },
    { path: "/other", component: Page },
    { path: "/admin", component: Page, guard: (c) => ((sig = c.signal), slow.promise), loader: () => void loaded++ },
  ]);
  r.navigate("/admin");
  r.navigate("/other");
  assert.equal(leaf(r), "/other", "the newer navigation landed at once");
  assert.equal(r.pending(), false, "nothing is waiting any more");
  assert.equal(sig?.aborted, true, "the superseded check was told to stop");
  slow.resolve(true);
  await tick();
  assert.equal(leaf(r), "/other", "the late yes did not drag the user back");
  assert.equal(loaded, 0);
  r.dispose();
});

test("a newer navigation wins over a late rejection too: no fallback, no stale error", async () => {
  reset("/home");
  const slow = deferred<boolean>();
  const r = createRouter(
    [
      { path: "/home", component: Page },
      { path: "/login", component: Page },
      { path: "/other", component: Page },
      { path: "/admin", component: Page, guard: () => slow.promise },
    ],
    { fallback: "/login" },
  );
  r.navigate("/admin");
  r.navigate("/other");
  slow.reject(new Error("too late"));
  await tick();
  assert.equal(leaf(r), "/other", "the user was not sent to the fallback");
  assert.equal(r.error(), undefined, "and no error from a navigation that no longer exists");
  r.dispose();
});

test("a guard that rejects blocks the navigation and says why", async () => {
  reset("/home");
  const boom = new Error("session service down");
  const r = createRouter(
    [
      { path: "/home", component: Page },
      { path: "/login", component: Page },
      { path: "/admin", component: Page, guard: async () => Promise.reject(boom) },
    ],
    { fallback: "/login" },
  );
  r.navigate("/admin");
  await tick();
  assert.equal(leaf(r), "/login", "fail closed: the route did not land");
  assert.equal(r.error(), boom, "and the reason is visible");
  assert.equal(r.pending(), false);
  r.dispose();
});

test("guards run root → leaf: a child's guard waits for its parent's async verdict", async () => {
  reset("/home");
  const parent = deferred<boolean>();
  const order: string[] = [];
  const r = createRouter([
    { path: "/home", component: Page },
    {
      path: "/org",
      component: Page,
      guard: () => (order.push("parent"), parent.promise),
      children: [{ path: "billing", component: Page, guard: () => (order.push("child"), true) }],
    },
  ]);
  r.navigate("/org/billing");
  assert.deepEqual(order, ["parent"], "the child is not asked before the parent answers");
  parent.resolve(true);
  await tick();
  assert.deepEqual(order, ["parent", "child"]);
  assert.equal(leaf(r), "billing");
  r.dispose();
});

test("dispose() while a guard is waiting: nothing lands afterwards", async () => {
  reset("/home");
  const check = deferred<boolean>();
  let sig: AbortSignal | undefined;
  const r = createRouter([
    { path: "/home", component: Page },
    { path: "/admin", component: Page, guard: (c) => ((sig = c.signal), check.promise) },
  ]);
  r.navigate("/admin");
  r.dispose();
  assert.equal(sig?.aborted, true);
  check.resolve(true);
  await tick();
  assert.notEqual(leaf(r), "/admin");
});

test("synchronous guards still land synchronously", () => {
  reset("/home");
  const r = createRouter([
    { path: "/home", component: Page },
    { path: "/a", component: Page, guard: () => true },
  ]);
  r.navigate("/a");
  assert.equal(leaf(r), "/a");
  assert.equal(r.pending(), false);
  r.dispose();
});
