// Gate zero S-03: guards and loaders decide what the user SEES (the backend
// authorises). Two ways that went wrong, both red before the fix:
//  - guards that redirect to each other recursed until the stack blew
//    (navigate → resolve → guard → navigate …), taking the app down;
//  - a loader that failed (a 403, say) was turned into "no data": the screen
//    could not tell "forbidden" from "still loading" or "empty".
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "@dxjs/dom";
import { component } from "../src/index.ts";
import { createRouter, type RouteContext } from "../src/router.ts";

function reset(path = "/") {
  (globalThis as { history: History }).history.replaceState(null, "", path);
}
const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const Page = component<RouteContext>((c) => html`<p>${c.path}</p>`);

test("guards that redirect to each other stop, instead of recursing forever", () => {
  reset("/a");
  let calls = 0;
  const r = createRouter(
    [
      { path: "/a", component: Page, guard: () => (calls++, "/b") },
      { path: "/b", component: Page, guard: () => (calls++, "/a") },
      { path: "/oops", component: Page },
    ],
    { fallback: "/oops" },
  );
  assert.ok(calls < 50, `the guards ran ${calls} times`);
  assert.equal(r.current()?.ctx.path, "/oops", "a redirect cycle lands on the fallback");
  assert.match(String(r.error()), /redirect/i, "and the router says why");
  r.navigate("/oops");
  assert.equal(r.error(), undefined, "the next navigation starts clean");
  r.dispose();
});

test("a guard that redirects to its own path stops too, even with no fallback", () => {
  reset("/self");
  const r = createRouter([{ path: "/self", component: Page, guard: () => "/self" }]);
  assert.equal(r.current(), null, "nothing is shown");
  assert.match(String(r.error()), /redirect/i);
  r.dispose();
});

test("a fallback that is itself in a redirect loop still terminates", () => {
  reset("/start");
  const r = createRouter(
    [
      { path: "/start", component: Page, guard: () => false },
      { path: "/login", component: Page, guard: () => "/app" },
      { path: "/app", component: Page, guard: () => "/login" },
    ],
    { fallback: "/login" },
  );
  assert.equal(r.current(), null);
  assert.match(String(r.error()), /redirect/i);
  r.dispose();
});

test("an ordinary redirect chain still works, and leaves no error", () => {
  reset("/old");
  const r = createRouter([
    { path: "/old", component: Page, guard: () => "/older" },
    { path: "/older", component: Page, guard: () => "/new" },
    { path: "/new", component: Page },
  ]);
  assert.equal(r.current()?.ctx.path, "/new");
  assert.equal(r.error(), undefined);
  r.navigate("/old");
  assert.equal(r.current()?.ctx.path, "/new", "the hop count starts afresh on every navigation");
  r.dispose();
});

test("a loader failure is visible on ctx.error(), not disguised as no data", async () => {
  reset("/secret");
  const forbidden = Object.assign(new Error("403 Forbidden"), { status: 403, kind: "forbidden" });
  const r = createRouter([{ path: "/secret", component: Page, loader: () => Promise.reject(forbidden) }]);
  const ctx = r.current()!.ctx;
  assert.equal(ctx.error(), undefined, "no error before it settles");
  await tick();
  assert.equal(ctx.error(), forbidden, "the screen can show 'forbidden'");
  assert.equal(ctx.data(), undefined);
  r.dispose();
});

test("a loader that throws synchronously is visible too, and does not break navigation", () => {
  reset("/boom");
  const err = new Error("bad params");
  const r = createRouter([
    { path: "/boom", component: Page, loader: () => {
      throw err;
    } },
    { path: "/ok", component: Page },
  ]);
  assert.equal(r.current()?.ctx.error(), err);
  r.navigate("/ok");
  assert.equal(r.current()?.ctx.path, "/ok");
  r.dispose();
});

test("a successful loader leaves error() undefined", async () => {
  reset("/fine");
  const r = createRouter([{ path: "/fine", component: Page, loader: async () => 42 }]);
  await tick();
  assert.equal(r.current()!.ctx.data(), 42);
  assert.equal(r.current()!.ctx.error(), undefined);
  r.dispose();
});
