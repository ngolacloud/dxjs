// C-03: portal(target, view) renders `view` into another element (a modal into
// <body>) while it still belongs to the place that declares it: its context, its
// effects and its removal follow that place.
import { body } from "./setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal, createContext, provide, inject } from "@dxjs/core";
import { html, render, portal, jsxElement } from "../src/index.ts";

test("the view lands in the target, not where the portal is written", () => {
  const host = body();
  const layer = body();
  const dispose = render(html`<main><p>antes</p>${portal(layer, html`<div class="modal">olá</div>`)}<p>depois</p></main>`, host);
  assert.equal(layer.querySelector(".modal")?.textContent, "olá");
  assert.equal(host.querySelector(".modal") === null, true);
  assert.equal(host.querySelector("main")?.textContent, "antesdepois");
  dispose();
});

test("disposing the place removes the view from the target, and its effects stop", () => {
  const host = body();
  const layer = body();
  const n = signal(1);
  let runs = 0;
  const dispose = render(
    html`<main>${portal(
      layer,
      html`<b>${() => {
        runs++;
        return n();
      }}</b>`,
    )}</main>`,
    host,
  );
  assert.equal(layer.textContent, "1");
  n.set(2);
  assert.equal(layer.textContent, "2", "the view is reactive in the target");
  dispose();
  assert.equal(layer.childNodes.length, 0, "nothing is left in the target");
  const before = runs;
  n.set(3);
  assert.equal(runs, before, "its effects were disposed with the place");
});

test("a portal in a branch comes and goes with the branch", () => {
  const host = body();
  const layer = body();
  const open = signal(false);
  const dispose = render(html`<main>${() => (open() ? portal(layer, html`<dialog>confirmar?</dialog>`) : "")}</main>`, host);
  assert.equal(layer.querySelector("dialog") === null, true);
  open.set(true);
  assert.equal(layer.querySelectorAll("dialog").length, 1);
  open.set(false);
  assert.equal(layer.querySelector("dialog") === null, true);
  open.set(true);
  assert.equal(layer.querySelectorAll("dialog").length, 1, "re-opened once, not twice");
  dispose();
  assert.equal(layer.childNodes.length, 0);
});

test("the view sees the context of the place that declares it", () => {
  const Tenant = createContext("DEFAULT");
  const host = body();
  const layer = body();
  const Modal = () => html`<p>${inject(Tenant)}</p>`;
  const dispose = provide(Tenant, "luanda", () => render(html`<main>${portal(layer, Modal())}</main>`, host));
  assert.equal(layer.textContent, "luanda");
  dispose();
});

test("events work in the portaled view", () => {
  const host = body();
  const layer = body();
  let clicks = 0;
  const dispose = render(html`<main>${portal(layer, html`<button @click=${() => clicks++}>ok</button>`)}</main>`, host);
  layer.querySelector("button")!.dispatchEvent(new Event("click", { bubbles: true }));
  assert.equal(clicks, 1);
  dispose();
});

test("other content already in the target is left alone", () => {
  const host = body();
  const layer = body();
  layer.appendChild(document.createElement("aside"));
  const dispose = render(html`<main>${portal(layer, html`<div class="toast">gravado</div>`)}</main>`, host);
  assert.equal(layer.children.length, 2);
  dispose();
  assert.deepEqual([...layer.children].map((e) => e.tagName), ["ASIDE"]);
});

test("a component in the view reading a signal at its top does not remount the portal", () => {
  const host = body();
  const layer = body();
  const theme = signal("claro");
  let mounts = 0;
  const Modal = () => {
    mounts++;
    const t = theme(); // read once, at the top, untracked by the portal
    return html`<div class=${t}>${() => theme()}</div>`;
  };
  const dispose = render(html`<main>${portal(layer, jsxElement(Modal, null))}</main>`, host);
  theme.set("escuro");
  assert.equal(mounts, 1);
  assert.equal(layer.textContent, "escuro", "its own bindings still update");
  dispose();
});

test("a child function that returns a function is called down to a value", () => {
  const host = body();
  const n = signal(1);
  const dispose = render(html`<p>${() => () => n()}</p>`, host);
  assert.equal(host.textContent, "1", "it used to show the function's source");
  n.set(2);
  assert.equal(host.textContent, "2");
  dispose();
});
