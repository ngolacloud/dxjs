// RT-04: build a URL from a route pattern instead of gluing strings. A value is
// encoded, so a user-supplied id cannot add a path segment, a query or a
// fragment, and the router reads back exactly the value that went in.
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "@dxjs/dom";
import { component } from "../src/index.ts";
import { createRouter, href, type RouteContext } from "../src/router.ts";

void body;
const Page = component<RouteContext>((c) => html`<p>${c.path}</p>`);

test("href fills the params of a pattern", () => {
  assert.equal(href("/users/:id", { id: "42" }), "/users/42");
  assert.equal(href("/orgs/:org/projects/:id", { org: "acme", id: "7" }), "/orgs/acme/projects/7");
  assert.equal(href("/home"), "/home");
  assert.equal(href("/files/*", { rest: "docs/a b.md" }), "/files/docs/a%20b.md", "rest keeps its slashes");
});

test("a value cannot change the shape of the URL", () => {
  assert.equal(href("/users/:id", { id: "1/../admin?x=1#top" }), "/users/1%2F..%2Fadmin%3Fx%3D1%23top");
});

test("round trip: the router reads back exactly what href put in", () => {
  (globalThis as { history: History }).history.replaceState(null, "", "/");
  const r = createRouter([
    { path: "/", component: Page },
    { path: "/users/:id", component: Page },
    { path: "/files/*", component: Page },
  ]);
  for (const id of ["42", "a b", "1/../admin", "ção?#&=%", "%E0%A4"]) {
    r.navigate(href("/users/:id", { id }));
    assert.equal(r.current()?.route.path, "/users/:id", id);
    assert.equal(r.current()?.ctx.params.id, id, `id ${JSON.stringify(id)}`);
  }
  r.navigate(href("/files/*", { rest: "docs/sub dir/ç.md" }));
  assert.equal(r.current()?.ctx.params.rest, "docs/sub dir/ç.md");
  r.dispose();
});

test("a missing param is an error, not the text 'undefined' in the URL", () => {
  const loose = href as (p: string, params?: Record<string, string>) => string;
  assert.throws(() => loose("/users/:id", {}), /"id"/);
  assert.throws(() => loose("/users/:id"), /"id"/);
  assert.throws(() => loose("/users/:constructor", {}), /"constructor"/, "an inherited name is not a value");
});
