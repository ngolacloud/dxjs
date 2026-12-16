// RT-05: a lazy route whose chunk fails to load (after a deploy, the old chunk is
// gone; the network dropped) left an empty screen, `router.error()` undefined,
// and an unhandled rejection. The failure is now `router.error()`, so the app can
// say "a new version is out, reload". A chunk that fails after the user already
// moved on shows nothing.
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html } from "@dxjs/dom";
import { component } from "../src/index.ts";
import { createRouter, type RouteContext } from "../src/router.ts";

void body;
const tick = (ms = 0): Promise<void> => new Promise((r) => setTimeout(r, ms));
const Page = component<RouteContext>((c) => html`<p>${c.path}</p>`);

function host(): Element {
  const el = document.createElement("div");
  document.body.appendChild(el);
  return el;
}

test("a lazy chunk that fails to load is router.error(), not an unhandled rejection", async (t) => {
  const unhandled: unknown[] = [];
  const on = (e: unknown): void => void unhandled.push(e);
  process.on("unhandledRejection", on);
  t.after(() => process.off("unhandledRejection", on));
  (globalThis as { history: History }).history.replaceState(null, "", "/lazy");
  const boom = new Error("ChunkLoadError");
  const r = createRouter([{ path: "/lazy", load: () => Promise.reject(boom) }]);
  r.outlet(host());
  await tick(10);
  assert.equal(r.error(), boom, "the app can see why nothing is on screen");
  assert.deepEqual(unhandled, []);
  r.dispose();
});

test("a chunk that fails after the user moved on shows no error", async () => {
  (globalThis as { history: History }).history.replaceState(null, "", "/lazy");
  let fail!: (e: unknown) => void;
  const r = createRouter([
    { path: "/lazy", load: () => new Promise((_, rej) => (fail = rej)) },
    { path: "/home", component: Page },
  ]);
  r.outlet(host());
  r.navigate("/home");
  fail(new Error("late"));
  await tick(10);
  assert.equal(r.error(), undefined);
  assert.equal(r.current()?.route.path, "/home");
  r.dispose();
});

test("a lazy child inside a layout's Outlet() reports its failed chunk too", async () => {
  (globalThis as { history: History }).history.replaceState(null, "", "/app/report");
  const { Outlet } = await import("../src/router.ts");
  const Layout = component<RouteContext>(() => html`<main>${Outlet()}</main>`);
  const boom = new Error("ChunkLoadError: report");
  const r = createRouter([
    { path: "/app", component: Layout, children: [{ path: "report", load: () => Promise.reject(boom) }] },
  ]);
  const el = host();
  r.outlet(el);
  await tick(10);
  assert.ok(el.querySelector("main"), "the layout is on screen");
  assert.equal(r.error(), boom, "the child's failure reached the router");
  r.dispose();
});
