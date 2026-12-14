// F148: a modal overlay hears its keys only while focus is inside it. The older
// Escape tests dispatch on the overlay's root, which skips exactly the step that
// was broken (focus never entered). These dispatch from `document.activeElement`,
// where a real key press starts.
import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal } from "@dxjs/core";
import { html, render, type TemplateResult } from "@dxjs/dom";
import { commandPalette, drawer, modal } from "../src/index.ts";

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const active = (): Element | null => document.activeElement;
const press = (k: string, shiftKey = false): KeyboardEvent => {
  const e = new KeyboardEvent("keydown", { key: k, shiftKey, bubbles: true, cancelable: true });
  (active() ?? document.body).dispatchEvent(e);
  return e;
};

/** Which element has focus, as a short label: comparing DOM nodes with
 *  assert.equal makes a failure try to print happy-dom's whole object graph,
 *  which hangs the run instead of reporting. */
const where = (el: Element | null): string =>
  el === null ? "null" : `${el.tagName.toLowerCase()}${el.className ? "." + String(el.className).split(" ").join(".") : ""}`;
const isFocused = (el: Element | null, msg: string): void => {
  assert.ok(active() === el, `${msg}: focus is on ${where(active())}, expected ${where(el)}`);
};

interface Mounted {
  host: Element;
  opener: HTMLButtonElement;
  panel: HTMLElement;
  open: ReturnType<typeof signal<boolean>>;
  closed: () => number;
}

/** An opener button OUTSIDE the overlay, as in an app; clicking it opens. */
function mount(make: (open: () => boolean, onClose: () => void) => TemplateResult, panelSel: string): Mounted {
  const host = body();
  const open = signal(false);
  let closed = 0;
  const onClose = (): void => {
    closed++;
    open.set(false);
  };
  render(
    html`<button class="opener" type="button" @click=${() => open.set(true)}>open</button>${make(open, onClose)}`,
    host,
  );
  const opener = host.querySelector<HTMLButtonElement>(".opener")!;
  return { host, opener, panel: host.querySelector<HTMLElement>(panelSel)!, open, closed: () => closed };
}

const overlays: Array<[string, (open: () => boolean, onClose: () => void) => TemplateResult, string]> = [
  [
    "modal",
    (open, onClose) =>
      modal({ open, onClose, title: "Delete", body: html`<p>Sure?</p><button class="in">Yes</button>` }),
    ".dx-modal",
  ],
  [
    "drawer",
    (open, onClose) => drawer({ open, onClose, title: "Filters", body: html`<input class="in" />` }),
    ".dx-drawer",
  ],
  [
    "commandPalette",
    (open, onClose) =>
      commandPalette({ open, onClose, groups: [{ items: [{ id: "a", label: "Alpha", onRun: () => {} }] }] }),
    ".dx-cmd",
  ],
];

for (const [name, make, panelSel] of overlays) {
  test(`${name}: TT-19 — Escape pressed where focus is closes it`, async () => {
    const m = mount(make, panelSel);
    m.opener.focus();
    m.opener.click();
    await tick();
    press("Escape");
    assert.equal(m.closed(), 1, "Escape from the focused element reached the overlay");
    assert.equal(m.open(), false);
  });

  test(`${name}: TT-20 — focus goes in on open and back to the opener on close`, async () => {
    const m = mount(make, panelSel);
    m.opener.focus();
    m.opener.click();
    await tick();
    assert.ok(m.panel.contains(active()), "focus is inside the panel");
    press("Escape");
    isFocused(m.opener, "focus is back on the opener");
  });
}

test("modal: TT-22 — focus lands on the FIRST focusable element, not on the panel", async () => {
  const m = mount(overlays[0]![1], ".dx-modal");
  m.opener.focus();
  m.opener.click();
  await tick();
  // The head's close button comes first in document order.
  isFocused(m.host.querySelector(".dx-modal-x"), "the first focusable, not the panel");
});

test("modal: TT-22 — a panel with nothing focusable takes the focus itself, tabindex -1", async () => {
  const m = mount((open, onClose) => modal({ open, onClose, body: "Only text." }), ".dx-modal");
  m.opener.focus();
  m.opener.click();
  await tick();
  isFocused(m.panel, "the panel itself");
  assert.equal(m.panel.getAttribute("tabindex"), "-1");
  assert.equal(m.panel.tabIndex, -1);
  press("Escape");
  assert.equal(m.closed(), 1, "a text-only modal closes with Escape too");
  isFocused(m.opener, "back on the opener");
});

test("drawer: Tab and Shift+Tab cycle inside the panel", async () => {
  const m = mount(
    (open, onClose) =>
      drawer({ open, onClose, title: "T", body: html`<input class="a" /><button class="b">b</button>` }),
    ".dx-drawer",
  );
  m.opener.click();
  await tick();
  const first = m.host.querySelector<HTMLElement>(".dx-drawer-x")!;
  const last = m.host.querySelector<HTMLElement>(".b")!;
  isFocused(first, "opened on the first");

  // Shift+Tab on the first wraps to the last.
  const back = press("Tab", true);
  assert.ok(back.defaultPrevented);
  isFocused(last, "Shift+Tab wrapped to the last");

  // Tab on the last wraps to the first.
  const fwd = press("Tab");
  assert.ok(fwd.defaultPrevented);
  isFocused(first, "Tab wrapped to the first");

  // In between, Tab is left to the browser.
  m.host.querySelector<HTMLElement>(".a")!.focus();
  assert.equal(press("Tab").defaultPrevented, false);
});

test("modal: closing does not pull focus back from where the app sent it", async () => {
  const host = body();
  const open = signal(false);
  const elsewhere = document.createElement("input");
  document.body.appendChild(elsewhere);
  render(
    html`<button class="opener" type="button" @click=${() => open.set(true)}>open</button>${modal({
      open,
      onClose: () => {
        elsewhere.focus();
        open.set(false);
      },
      body: html`<button>ok</button>`,
    })}`,
    host,
  );
  const opener = host.querySelector<HTMLButtonElement>(".opener")!;
  opener.focus();
  opener.click();
  await tick();
  press("Escape");
  isFocused(elsewhere, "left where the app sent it");
});

test("commandPalette: the search box gets the focus on open", async () => {
  const m = mount(overlays[2]![1], ".dx-cmd");
  m.opener.click();
  await tick();
  isFocused(m.host.querySelector(".dx-cmd-input"), "the search box");
});

test("a panel still in a <template>'s document when the ref runs works once in the page", async () => {
  // In a browser the renderer clones the panel out of a <template>: when the
  // `ref` runs, the panel may still belong to the template's inert document,
  // whose activeElement is always null. Reading the document then, and not at
  // each use, left Tab stuck on the first element and focus never returned.
  // happy-dom does not adopt nodes across documents, so the panel reports the
  // inert document until it is in the page.
  const { createRoot } = await import("@dxjs/core");
  const { overlayFocus } = await import("../src/focus.ts");
  const inert = document.implementation.createHTMLDocument("template");
  const panel = document.createElement("div");
  panel.innerHTML = `<button class="x">x</button><button class="ok">ok</button>`;
  let owner: Document = inert;
  Object.defineProperty(panel, "ownerDocument", { get: () => owner });
  const open = signal(false);
  createRoot(() => overlayFocus(open)(panel));

  const host = body();
  const opener = document.createElement("button");
  host.appendChild(opener);
  host.appendChild(panel);
  owner = document; // now in the page
  opener.focus();

  open.set(true);
  await tick();
  const x = host.querySelector(".x");
  const ok = host.querySelector<HTMLElement>(".ok")!;
  isFocused(x, "opened on the first");
  assert.equal(press("Tab").defaultPrevented, false, "Tab from the first is left to the browser");
  ok.focus();
  assert.ok(press("Tab").defaultPrevented, "Tab on the last is caught");
  isFocused(x, "Tab on the last wrapped to the first");

  open.set(false);
  isFocused(opener, "focus is back on the opener");
});
