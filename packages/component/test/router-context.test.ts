// Regression (Gate zero, N1): a lazy route is mounted from a promise callback,
// outside any computation. It must still see what the app provided around the
// router — the API client, the tenant — and not the defaults.
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createContext, provide, inject } from "@dxjs/core";
import { html } from "@dxjs/dom";
import { component, type RouteContext } from "../src/index.ts";
import { createRouter, Outlet } from "../src/router.ts";

const Tenant = createContext("DEFAULT");

function reset(path: string) {
  (globalThis as { history: History }).history.replaceState(null, "", path);
}
const settle = () => new Promise((r) => setTimeout(r, 0));

test("a lazy top-level route injects the value provided around the outlet", async () => {
  reset("/workloads");
  const host = body();
  const Workloads = component<RouteContext>(() => html`<h1>${inject(Tenant)}</h1>`);
  const r = createRouter([{ path: "/workloads", load: async () => ({ default: Workloads }) }]);
  provide(Tenant, "luanda", () => r.outlet(host));
  await settle();
  assert.equal(host.querySelector("h1")?.textContent, "luanda");
  r.dispose();
});

test("a lazy child route under a layout injects the value provided around the outlet", async () => {
  reset("/org/events");
  const host = body();
  const Layout = component<RouteContext>(() => html`<main>${Outlet()}</main>`);
  const Events = component<RouteContext>(() => html`<h2>${inject(Tenant)}</h2>`);
  const r = createRouter([
    { path: "/org", component: Layout, children: [{ path: "events", load: async () => ({ default: Events }) }] },
  ]);
  provide(Tenant, "windhoek", () => r.outlet(host));
  await settle();
  assert.equal(host.querySelector("h2")?.textContent, "windhoek");
  // Navigating to a sibling and back mounts it again, still under the same value.
  r.navigate("/org");
  r.navigate("/org/events");
  await settle();
  assert.equal(host.querySelector("h2")?.textContent, "windhoek");
  r.dispose();
});
