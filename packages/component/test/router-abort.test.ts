// RT-03: a loader gets `ctx.signal`, aborted when its level leaves the screen —
// the user navigated elsewhere before a slow fetch came back — or the router is
// disposed. A level the outlet keeps (a shared layout) keeps its signal live.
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

function recordingRouter() {
  const signals: Record<string, AbortSignal> = {};
  const r = createRouter([
    {
      path: "/teams/:id",
      component: Page,
      loader: (c) => ((signals[`team${c.params.id}`] = c.signal), new Promise(() => {})), // slow: never settles
      children: [
        { path: "members", component: Page, loader: (c) => ((signals.members = c.signal), new Promise(() => {})) },
        { path: "settings", component: Page },
      ],
    },
    { path: "/home", component: Page },
  ]);
  return { r, signals };
}

test("navigating away aborts the slow loader of the level that left", () => {
  reset("/teams/7/members");
  const { r, signals } = recordingRouter();
  assert.ok(signals.members instanceof AbortSignal, "a loader gets ctx.signal");
  assert.equal(signals.members.aborted, false);
  r.navigate("/teams/7/settings");
  assert.equal(signals.members.aborted, true, "the members leaf left: its fetch is cancelled");
  assert.equal(signals.team7!.aborted, false, "the team layout stays mounted: its fetch goes on");
  r.dispose();
});

test("leaving the layout aborts it too", () => {
  reset("/teams/7/members");
  const { r, signals } = recordingRouter();
  r.navigate("/home");
  assert.equal(signals.team7!.aborted, true);
  assert.equal(signals.members!.aborted, true);
  r.dispose();
});

test("a blocked navigation (nothing lands) aborts what was on screen", () => {
  reset("/teams/7/members");
  const signals: AbortSignal[] = [];
  const r = createRouter([
    { path: "/a", component: Page, loader: (c) => (signals.push(c.signal), new Promise(() => {})) },
    { path: "/b", component: Page, guard: () => false },
  ]);
  r.navigate("/a");
  r.navigate("/b");
  assert.equal(signals[0]!.aborted, true);
  r.dispose();
});

test("dispose() aborts every level still loading", () => {
  reset("/teams/7/members");
  const { r, signals } = recordingRouter();
  r.dispose();
  assert.equal(signals.team7!.aborted, true);
  assert.equal(signals.members!.aborted, true);
});

test("an aborted loader's rejection does not reach a level that is gone", async () => {
  reset("/a");
  let ctxA!: RouteContext;
  const r = createRouter([
    {
      path: "/a",
      component: Page,
      loader: (c) => {
        ctxA = c;
        return new Promise((_, reject) => c.signal.addEventListener("abort", () => reject(c.signal.reason)));
      },
    },
    { path: "/b", component: Page },
  ]);
  r.navigate("/b");
  await new Promise((res) => setTimeout(res, 0));
  assert.equal(ctxA.error(), undefined, "a cancel is not a failure to show");
  r.dispose();
});
