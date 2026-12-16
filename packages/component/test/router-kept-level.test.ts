// A level the outlet keeps mounted (same key: a shared layout across sibling
// navigations) must BE the level the router holds: one ctx, one loader run. It
// used to be rebuilt on every navigation — its loader fetched again into a ctx
// no one displayed, while the mounted layout kept the first ctx.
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

function teamRouter() {
  let layoutLoads = 0;
  const r = createRouter([
    {
      path: "/teams/:id",
      component: Page,
      loader: (c) => ({ team: c.params.id, n: ++layoutLoads }),
      children: [
        { path: "members", component: Page },
        { path: "settings", component: Page },
      ],
    },
  ]);
  return { r, loads: () => layoutLoads };
}

test("a sibling navigation keeps the layout level: same ctx, its loader does not run again", () => {
  reset("/teams/7/members");
  const { r, loads } = teamRouter();
  const before = r.matches()[0]!;
  assert.equal(loads(), 1);
  r.navigate("/teams/7/settings");
  const after = r.matches()[0]!;
  assert.equal(after, before, "the router holds the level the outlet keeps mounted");
  assert.equal(after.ctx.data(), before.ctx.data());
  assert.equal(loads(), 1, "no fetch into a ctx no one displays");
  assert.equal(r.matches()[1]!.route.path, "settings", "the leaf did change");
  r.dispose();
});

test("a different layout key (another team) is a new level, and its loader runs", () => {
  reset("/teams/7/members");
  const { r, loads } = teamRouter();
  const [before, child] = r.matches();
  r.navigate("/teams/8/members");
  assert.notEqual(r.matches()[0], before);
  assert.notEqual(r.matches()[1], child, "a child under a new parent is new too, even with the same leaf key");
  assert.equal(loads(), 2);
  assert.deepEqual(r.matches()[0]!.ctx.data(), { team: "8", n: 2 });
  r.dispose();
});

test("navigating to the same URL again keeps every level", () => {
  reset("/teams/7/members");
  const { r, loads } = teamRouter();
  const [a, b] = r.matches();
  r.navigate("/teams/7/members");
  assert.equal(r.matches()[0], a);
  assert.equal(r.matches()[1], b);
  assert.equal(loads(), 1);
  r.dispose();
});
