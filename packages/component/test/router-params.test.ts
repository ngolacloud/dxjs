// Params across levels: each level names its own segments, and the leaf's ctx
// carries all of them, with `*` as `rest`. Pins the order of the capture groups
// against the names (the names come from each level, the groups from the joined
// pattern).
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "@dxjs/dom";
import { component } from "../src/index.ts";
import { createRouter, type RouteContext } from "../src/router.ts";

void body;
const Page = component<RouteContext>((c) => html`<p>${c.path}</p>`);

test("params from every level of a nested route, in order, with * as rest", () => {
  (globalThis as { history: History }).history.replaceState(null, "", "/orgs/acme/projects/7/files/docs/a.md");
  const r = createRouter([
    {
      path: "/orgs/:org",
      component: Page,
      children: [
        {
          path: "projects/:id",
          component: Page,
          children: [{ path: "files/*", component: Page }],
        },
      ],
    },
  ]);
  assert.deepEqual({ ...r.current()!.ctx.params }, { org: "acme", id: "7", rest: "docs/a.md" });
  const keys = r.matches().map((l) => l.key);
  assert.deepEqual(keys, ["/orgs/:org|acme", "projects/:id|7", "files/*|docs/a.md"]);
  r.dispose();
});

test("a route at the root and a literal segment with regex characters", () => {
  (globalThis as { history: History }).history.replaceState(null, "", "/v1.0/x");
  const r = createRouter([
    { path: "/", component: Page },
    { path: "/v1.0/:k", component: Page },
  ]);
  assert.deepEqual({ ...r.current()!.ctx.params }, { k: "x" });
  r.navigate("/v1x0/x");
  assert.equal(r.current(), null, "the dot is literal, not 'any character'");
  r.navigate("/");
  assert.equal(r.current()!.route.path, "/");
  r.dispose();
});
