// Issue #98: after a client-side navigation the focus fell to `body` and the title
// stayed what it was.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Window } from "happy-dom";

const window = new Window({ url: "https://app.test/a" });
for (const k of ["document", "Node", "Element", "HTMLElement", "Text", "Comment", "DocumentFragment", "NodeFilter", "location", "history"] as const)
  Object.defineProperty(globalThis, k, { value: (window as unknown as Record<string, unknown>)[k], configurable: true, writable: true });
Object.assign(globalThis, {
  addEventListener: window.addEventListener.bind(window),
  removeEventListener: window.removeEventListener.bind(window),
});

const { html } = await import("@dxjs/dom");
const { signal } = await import("@dxjs/core");
const { createRouter, Outlet } = await import("../src/router.ts");
type Route = import("../src/router.ts").Route;
type Options = import("../src/router.ts").RouterOptions;

const page = (name: string) => () => html`<main><h1>${name}</h1><a href="#" id=${`link-${name}`}>go</a></main>`;
const active = (): string => (document.activeElement === document.body ? "body" : (document.activeElement?.textContent ?? "").trim());
const tick = (): Promise<void> => new Promise((r) => setTimeout(r));

async function at(url: string, routes: Route[], options: Options, run: (r: ReturnType<typeof createRouter>) => void | Promise<void>): Promise<void> {
  history.replaceState(null, "", url);
  document.title = "start";
  document.body.innerHTML = "<div id='app'></div>";
  const router = createRouter(routes, options);
  const stop = router.outlet(document.getElementById("app")!);
  try {
    await run(router);
  } finally {
    stop();
    router.dispose();
  }
}

test("#98: the first h1 of the new page takes the focus, and the title is the route's", () =>
  at("/a", [{ path: "/a", title: "A", component: page("A") }, { path: "/b", title: "B", component: page("B") }], { focus: true }, (router) => {
    assert.equal(document.title, "A", "the title is set on the first load");
    assert.equal(active(), "body", "the focus is not moved on the first load");
    document.getElementById("link-A")!.focus();
    router.navigate("/b");
    assert.equal(document.title, "B");
    assert.equal(active(), "B");
    assert.equal(document.querySelector("h1")!.getAttribute("tabindex"), "-1", "not a stop for Tab");
  }));

test("#98: without the options nothing moves", () =>
  at("/a", [{ path: "/a", component: page("A") }, { path: "/b", component: page("B") }], {}, (router) => {
    router.navigate("/b");
    assert.equal(document.title, "start");
    assert.equal(active(), "body");
    assert.equal(document.querySelector("h1")!.hasAttribute("tabindex"), false);
  }));

test("#98: a redirect on the first load is still the first load", () =>
  at("/a", [{ path: "/a", guard: () => "/b", component: page("A") }, { path: "/b", component: page("B") }], { focus: true }, () => {
    assert.equal(document.querySelector("h1")!.textContent, "B");
    assert.equal(active(), "body");
  }));

test("#98: only the query changes: the focus stays where the user has it", () =>
  at("/a", [{ path: "/a", title: (c) => `A ${c.query.get("q") ?? ""}`, component: page("A") }], { focus: true }, (router) => {
    document.getElementById("link-A")!.focus();
    router.navigate("/a?q=1");
    assert.equal(active(), "go");
  }));

test("#98: back moves the focus as a link does", () =>
  at("/a", [{ path: "/a", component: page("A") }, { path: "/b", component: page("B") }], { focus: true }, (router) => {
    router.navigate("/b");
    history.replaceState(null, "", "/a");
    window.dispatchEvent(new window.Event("popstate"));
    assert.equal(active(), "A");
  }));

const layout: Route[] = [
  {
    path: "/s",
    title: "Settings",
    component: () => html`<nav><h1>Settings</h1><a href="#" id="nav">go</a></nav><section>${Outlet()}</section>`,
    children: [
      { path: "one", title: "One", component: page("One") },
      { path: "two", component: page("Two") },
      { path: "own", component: () => html`<h1>Own</h1><label>q<input class="q" value="x" /></label>` },
    ],
  },
  { path: "/a", title: "A", component: page("A") },
];

test("#98: inside a layout that stays, the child that changed is where the focus goes", () =>
  at("/s/one", layout, { focus: true }, (router) => {
    assert.equal(document.title, "One", "the deepest level wins");
    document.getElementById("nav")!.focus();
    router.navigate("/s/two");
    assert.equal(active(), "Two", "not the h1 of the layout");
    assert.equal(document.title, "Settings", "a level with no title leaves the one above it");
    router.navigate("/a");
    router.navigate("/s/one");
    assert.equal(active(), "Settings", "the layout is new too: its h1 comes first");
    assert.equal(document.title, "One");
  }));

test("#98: focus takes a selector, to put the focus in a field for example", () =>
  at("/a", layout, { focus: ".q" }, (router) => {
    router.navigate("/s/one");
    router.navigate("/s/own");
    assert.equal((document.activeElement as HTMLInputElement).className, "q");
  }));

test("#98: a lazy page counts from when it is on screen", () =>
  at("/a", [
    { path: "/a", title: "A", component: page("A") },
    { path: "/l", title: "Lazy", load: async () => (await tick(), { default: page("Lazy") }) },
  ], { focus: true }, async (router) => {
    router.navigate("/l");
    assert.equal(document.title, "A", "the chunk is on its way");
    await tick();
    await tick();
    assert.equal(document.title, "Lazy");
    assert.equal(active(), "Lazy");
  }));

test("#98: a title follows the data and the signals it reads, and stops with the router", async () => {
  const lang = signal("pt");
  await at("/a", [{ path: "/a", loader: async () => "vm-1", title: (c) => `${c.data() ?? "…"} ${lang()}`, component: page("A") }], {}, async () => {
    assert.equal(document.title, "… pt");
    await tick();
    assert.equal(document.title, "vm-1 pt");
    lang.set("en");
    assert.equal(document.title, "vm-1 en");
  });
  document.title = "after";
  lang.set("fr");
  assert.equal(document.title, "after");
});
