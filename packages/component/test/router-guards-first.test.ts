// ADR 0021 (Reversa F12, owner's decision E10): guards run before loaders, as in
// TanStack Router (beforeLoad, then loaders), React Router (middleware, then
// loaders) and Vue Router (guards, then the data fetch). A route a guard blocks
// or redirects fetches nothing. Red before: every loader of the matched chain had
// already run when the first guard was asked.
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "@dxjs/dom";
import { component } from "../src/index.ts";
import { createRouter, type RouteContext } from "../src/router.ts";

function reset(path = "/") {
  (globalThis as { history: History }).history.replaceState(null, "", path);
}
const Page = component<RouteContext>((c) => html`<p>${c.path}</p>`);

test("a route its guard blocks never calls its loader", () => {
  reset("/admin");
  const log: string[] = [];
  const r = createRouter([
    { path: "/admin", component: Page, guard: () => (log.push("guard"), false), loader: () => log.push("loader") },
  ]);
  assert.deepEqual(log, ["guard"]);
  assert.equal(r.current(), null);
  r.dispose();
});

test("a redirecting guard: the origin fetches nothing, the destination fetches once", () => {
  reset("/old");
  const log: string[] = [];
  const r = createRouter([
    { path: "/old", component: Page, guard: () => "/new", loader: () => log.push("old") },
    { path: "/new", component: Page, loader: () => log.push("new") },
  ]);
  assert.deepEqual(log, ["new"]);
  assert.equal(r.current()?.ctx.path, "/new");
  r.dispose();
});

test("a parent guard that blocks stops the loaders of the parent and of the child", () => {
  reset("/org/7");
  const log: string[] = [];
  const r = createRouter([
    {
      path: "/org",
      component: Page,
      guard: () => (log.push("guard:org"), false),
      loader: () => log.push("loader:org"),
      children: [{ path: ":id", component: Page, loader: () => log.push("loader:id") }],
    },
  ]);
  assert.deepEqual(log, ["guard:org"]);
  r.dispose();
});

test("allowed: every guard runs, root first, and only then every loader", () => {
  reset("/org/7");
  const log: string[] = [];
  const r = createRouter([
    {
      path: "/org",
      component: Page,
      guard: () => (log.push("guard:org"), true),
      loader: () => log.push("loader:org"),
      children: [
        { path: ":id", component: Page, guard: () => (log.push("guard:id"), true), loader: () => log.push("loader:id") },
      ],
    },
  ]);
  assert.deepEqual(log, ["guard:org", "guard:id", "loader:org", "loader:id"]);
  assert.equal(r.matches().length, 2);
  r.dispose();
});

test("a synchronous loader's data is there when the page mounts, as before", () => {
  reset("/n");
  const r = createRouter([{ path: "/n", component: Page, loader: () => 42 }]);
  assert.equal(r.current()!.ctx.data(), 42);
  r.dispose();
});
