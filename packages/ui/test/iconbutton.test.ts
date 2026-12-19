// iconButton: a button with only an icon, whose name is also its tooltip.
// One focusable element, no native `title`, and a tip Escape can dismiss.
import { body, fire } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { signal } from "@dxjs/core";
import { render } from "@dxjs/dom";
import { iconButton } from "../src/index.ts";

const ICON = "★";

test("iconButton: the name is the button's and the tooltip's, and nothing else is focusable", () => {
  const h = body();
  let clicks = 0;
  render(iconButton({ label: "Adicionar aos favoritos", icon: ICON, onClick: () => clicks++ }), h);
  const btn = h.querySelector("button")!;
  assert.equal(btn.getAttribute("aria-label"), "Adicionar aos favoritos");
  assert.equal(btn.getAttribute("type"), "button");
  assert.equal(btn.hasAttribute("title"), false, "no native tooltip on top of ours");
  assert.equal(btn.querySelector(".dx-btn-ico")!.getAttribute("aria-hidden"), "true");
  const tip = h.querySelector(".dx-tip")!;
  assert.equal(tip.textContent, "Adicionar aos favoritos");
  assert.equal(tip.getAttribute("aria-hidden"), "true", "screen readers already hear the name");
  // The wrapper is not a tab stop: one Tab, one button.
  assert.equal(h.querySelectorAll("[tabindex]").length, 0);
  assert.equal(h.querySelectorAll("button, a, input, [tabindex]").length, 1);
  fire(btn, "click");
  assert.equal(clicks, 1);
});

test("iconButton: subtle by default, below by default, and the kit's sizes and variants", () => {
  const h = body();
  render(iconButton({ label: "Fechar", icon: ICON }), h);
  assert.ok(h.querySelector("button")!.classList.contains("is-subtle"));
  assert.ok(h.querySelector(".dx-icon-tip")!.classList.contains("is-bottom"));
  const h2 = body();
  render(iconButton({ label: "Apagar", icon: ICON, variant: "danger", size: "sm", placement: "left" }), h2);
  const b2 = h2.querySelector("button")!;
  assert.ok(b2.classList.contains("is-danger"));
  assert.ok(b2.classList.contains("dx-sz-sm"));
  assert.ok(h2.querySelector(".dx-icon-tip")!.classList.contains("is-left"));
  const h3 = body();
  render(iconButton({ label: "Mais", icon: ICON, variant: "default" }), h3);
  assert.equal(h3.querySelector("button")!.classList.contains("is-default"), false);
});

test("iconButton: without a name it refuses to draw", () => {
  assert.throws(() => iconButton({ label: "", icon: ICON }), /label is required/);
  assert.throws(() => iconButton({ label: "   ", icon: ICON }), /label is required/);
});

test("iconButton: pressed and disabled follow their signals", () => {
  const h = body();
  const on = signal(false);
  const off = signal(false);
  render(iconButton({ label: "Negrito", icon: "B", pressed: () => on(), disabled: () => off() }), h);
  const btn = h.querySelector("button")!;
  assert.equal(btn.getAttribute("aria-pressed"), "false");
  on.set(true);
  assert.equal(btn.getAttribute("aria-pressed"), "true");
  off.set(true);
  assert.ok(btn.hasAttribute("disabled"));
  // Not a toggle: no aria-pressed at all.
  const h2 = body();
  render(iconButton({ label: "Fechar", icon: ICON }), h2);
  assert.equal(h2.querySelector("button")!.hasAttribute("aria-pressed"), false);
});

test("iconButton: Escape dismisses the tooltip; the next hover or focus brings it back", () => {
  const h = body();
  render(iconButton({ label: "Partilhar", icon: ICON }), h);
  const wrap = h.querySelector(".dx-icon-tip")!;
  const btn = h.querySelector("button")!;
  btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(wrap.classList.contains("is-dismissed"));
  fire(wrap, "mouseenter");
  assert.equal(wrap.classList.contains("is-dismissed"), false);
  btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  assert.ok(wrap.classList.contains("is-dismissed"));
  fire(btn, "focusin");
  assert.equal(wrap.classList.contains("is-dismissed"), false);
  // Another key leaves it alone.
  btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  assert.equal(wrap.classList.contains("is-dismissed"), false);
});

test("iconButton: under the pointer, Escape pressed anywhere dismisses it; after the pointer leaves, it does not listen", () => {
  const h = body();
  render(iconButton({ label: "Partilhar", icon: ICON }), h);
  const wrap = h.querySelector(".dx-icon-tip")!;
  const esc = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  fire(wrap, "mouseenter");
  esc();
  assert.ok(wrap.classList.contains("is-dismissed"), "the focus is elsewhere, the key still dismisses it");
  fire(wrap, "mouseleave");
  fire(wrap, "focusin");
  esc();
  assert.equal(wrap.classList.contains("is-dismissed"), false, "not hovered: the document's Escape is not ours");
  // Gone from the page while hovered: the listener lets go by itself.
  fire(wrap, "mouseenter");
  h.remove();
  esc();
  assert.equal(wrap.classList.contains("is-dismissed"), false);
});

test("iconButton's CSS: a delay under the pointer, at once on keyboard focus, and Escape wins over both", () => {
  const css = readFileSync(new URL("../ui.css", import.meta.url), "utf8");
  const at = (sel: string): number => {
    const i = css.indexOf(sel);
    assert.ok(i >= 0, `missing: ${sel}`);
    return i;
  };
  const hover = at(".dx-icon-tip:hover .dx-tip { opacity: 1; transition-delay: .4s; }");
  const focus = at(".dx-icon-tip:has(:focus-visible) .dx-tip { opacity: 1; transition-delay: 0s; }");
  const dismissed = at(".dx-icon-tip.is-dismissed .dx-tip, .dx-icon-tip.is-dismissed:hover .dx-tip { opacity: 0;");
  // Same specificity: the later rule wins, so the dismissal comes last.
  assert.ok(dismissed > hover && dismissed > focus);
  // And after the generic tooltip's own hover rule, which also matches.
  assert.ok(dismissed > at(".dx-tip-wrap:hover .dx-tip, .dx-tip-wrap:focus-visible .dx-tip { opacity: 1; }"));
});
