// iconButton: a button with only an icon, whose name is also its tooltip.
// One focusable element, no native `title`, and a tip Escape can dismiss.
import { body, fire } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { signal } from "@dxjs/core";
import { render } from "@dxjs/dom";
import { iconButton, tipPosition } from "../src/index.ts";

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

test("iconButton: hovered or focused, Escape pressed anywhere dismisses it; neither, it does not listen", () => {
  const h = body();
  render(iconButton({ label: "Partilhar", icon: ICON }), h);
  const wrap = h.querySelector(".dx-icon-tip")!;
  const esc = () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
  fire(wrap, "mouseenter");
  esc();
  assert.ok(wrap.classList.contains("is-dismissed"), "the focus is elsewhere, the key still dismisses it");
  fire(wrap, "mouseleave");
  fire(wrap, "focusin");
  assert.equal(wrap.classList.contains("is-dismissed"), false, "focus brings it back");
  fire(wrap, "focusout");
  esc();
  assert.equal(wrap.classList.contains("is-dismissed"), false, "neither hovered nor focused: the document's Escape is not ours");
  // Hovered and focused, the pointer leaves: still focused, still listening.
  fire(wrap, "mouseenter");
  fire(wrap, "focusin");
  fire(wrap, "mouseleave");
  esc();
  assert.ok(wrap.classList.contains("is-dismissed"));
  // Gone from the page while hovered: the listener lets go by itself.
  fire(wrap, "focusout");
  fire(wrap, "mouseenter");
  h.remove();
  fire(wrap, "focusin");
  esc();
  assert.equal(wrap.classList.contains("is-dismissed"), false);
});

test("iconButton: the tip is placed on the window when it shows, and again when the page scrolls", () => {
  const h = body();
  render(iconButton({ label: "Partilhar", icon: ICON }), h);
  const wrap = h.querySelector(".dx-icon-tip")!;
  const tip = h.querySelector<HTMLElement>(".dx-tip")!;
  assert.equal(tip.style.top, "", "not placed before it shows");
  fire(wrap, "mouseenter");
  assert.match(tip.style.top, /^\d+px$/);
  assert.match(tip.style.left, /^\d+px$/);
  tip.style.top = "";
  window.dispatchEvent(new Event("scroll"));
  assert.match(tip.style.top, /^\d+px$/, "the page moved: placed again");
  fire(wrap, "mouseleave");
  tip.style.top = "";
  window.dispatchEvent(new Event("scroll"));
  assert.equal(tip.style.top, "", "not shown: left alone");
});

test("tipPosition: below by default, centred on the button, above when it does not fit below, never past an edge", () => {
  const tip = { width: 120, height: 24 };
  // A 32×32 button in the middle of a 1440×900 window.
  assert.deepEqual(tipPosition({ left: 700, top: 400, width: 32, height: 32 }, tip, 1440, 900), { left: 656, top: 438 });
  // At the bottom edge: above.
  assert.deepEqual(tipPosition({ left: 700, top: 860, width: 32, height: 32 }, tip, 1440, 900), { left: 656, top: 830 });
  // At the right edge: kept inside, 4 from it.
  assert.equal(tipPosition({ left: 1400, top: 400, width: 32, height: 32 }, tip, 1440, 900).left, 1440 - 120 - 4);
  // At the left edge.
  assert.equal(tipPosition({ left: 0, top: 400, width: 32, height: 32 }, tip, 1440, 900).left, 4);
  // Asked above, at the top edge: below.
  assert.equal(tipPosition({ left: 700, top: 10, width: 32, height: 32 }, tip, 1440, 900, "top").top, 48);
  // Asked above, with room: above.
  assert.equal(tipPosition({ left: 700, top: 400, width: 32, height: 32 }, tip, 1440, 900, "top").top, 370);
  // Right, with no room: left of it; left, with no room: right of it.
  assert.equal(tipPosition({ left: 1380, top: 400, width: 32, height: 32 }, tip, 1440, 900, "right").left, 1380 - 6 - 120);
  assert.equal(tipPosition({ left: 20, top: 400, width: 32, height: 32 }, tip, 1440, 900, "left").left, 20 + 32 + 6);
  // Fits nowhere better: stays where asked, clamped.
  assert.equal(tipPosition({ left: 700, top: 0, width: 32, height: 900 }, tip, 1440, 900).top, 900 - 24 - 4);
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
  // Fixed to the window, after the generic tooltip's placements it overrides.
  const fixed = at(".dx-tip-wrap.dx-icon-tip .dx-tip { position: fixed; top: 0; left: 0; transform: none; }");
  assert.ok(fixed > at(".dx-tip-wrap.is-right .dx-tip {"));
  // And after the generic tooltip's own hover rule, which also matches.
  assert.ok(dismissed > at(".dx-tip-wrap:hover .dx-tip, .dx-tip-wrap:focus-visible .dx-tip { opacity: 1; }"));
});
