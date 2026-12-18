// F14 (RT-06, owner question E11): a navigation that lands nowhere — a guard
// blocks it, or no route matches — with no `fallback` used to leave an empty
// screen and say nothing. The screen is unchanged (that part is legitimate), but
// router.error() now says why, so the app can render a 403/404 state.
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

test("a guard blocks and there is no fallback: nothing mounts, and error() says it was blocked", () => {
  reset("/admin");
  const r = createRouter([{ path: "/admin", component: Page, guard: () => false }, { path: "/", component: Page }]);
  assert.deepEqual(r.matches(), []);
  assert.match(String(r.error()), /blocked/);
  assert.match(String(r.error()), /\/admin/);
  r.navigate("/");
  assert.equal(r.error(), undefined, "the next navigation that lands starts clean");
  r.dispose();
});

test("no route matches and there is no fallback: error() says nothing matched", () => {
  reset("/nowhere");
  const r = createRouter([{ path: "/", component: Page }]);
  assert.deepEqual(r.matches(), []);
  assert.match(String(r.error()), /no route/);
  assert.match(String(r.error()), /\/nowhere/);
  r.dispose();
});

test("the fallback itself is blocked: error() says so instead of an empty silence", () => {
  reset("/x");
  const r = createRouter([{ path: "/login", component: Page, guard: () => false }], { fallback: "/login" });
  assert.deepEqual(r.matches(), []);
  assert.match(String(r.error()), /blocked/);
  r.dispose();
});

test("with a fallback that lands, nothing changes: no error", () => {
  reset("/admin");
  const r = createRouter(
    [{ path: "/admin", component: Page, guard: () => false }, { path: "/login", component: Page }],
    { fallback: "/login" },
  );
  assert.equal(r.current()?.route.path, "/login");
  assert.equal(r.error(), undefined);
  r.dispose();
});

test("a redirect loop keeps its own message (it is not overwritten as 'blocked')", () => {
  reset("/a");
  const r = createRouter([
    { path: "/a", component: Page, guard: () => "/b" },
    { path: "/b", component: Page, guard: () => "/a" },
  ]);
  assert.match(String(r.error()), /redirect loop/);
  r.dispose();
});
