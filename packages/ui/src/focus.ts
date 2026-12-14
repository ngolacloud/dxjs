// @dxjs/ui/focus — focus for the modal overlays (modal, drawer, commandPalette).
// An overlay whose keyboard handlers sit on its root only hears keys pressed while
// focus is inside it: without this, focus stays on the button that opened it, and
// Escape never reaches the overlay (F148). On open, focus moves to the panel's
// first focusable element (or, when it has none, to the panel itself with
// tabindex="-1"); Tab and Shift+Tab cycle inside the panel; on close, focus goes
// back to the element that had it before.

import { effect, onCleanup, untrack } from "@dxjs/core";
import { read, type Maybe } from "./base.ts";

const FOCUSABLE = [
  "a[href]",
  "area[href]",
  "button:not([disabled])",
  'input:not([disabled]):not([type="hidden"])',
  "select:not([disabled])",
  "textarea:not([disabled])",
  "iframe",
  "audio[controls]",
  "video[controls]",
  '[contenteditable]:not([contenteditable="false"])',
  "[tabindex]",
].join(",");

/** The elements Tab reaches inside `panel`, in document order: no negative
 *  tabindex, nothing disabled, nothing under a `hidden` or `inert` ancestor. */
export function focusables(panel: Element): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => {
    const t = el.getAttribute("tabindex");
    if (t !== null && Number(t) < 0) return false;
    return !el.closest("[hidden],[inert]");
  });
}

/** Focus the panel's first focusable element; with none, the panel itself,
 *  made focusable by tabindex="-1" (reachable by script, never by Tab). */
function enter(panel: HTMLElement): void {
  const first = focusables(panel)[0];
  if (first) {
    first.focus();
    return;
  }
  if (!panel.hasAttribute("tabindex")) panel.setAttribute("tabindex", "-1");
  panel.focus();
}

/** A `ref` for a modal overlay's panel that moves focus in on open, keeps Tab
 *  inside while open, and gives focus back on close. The move waits for a
 *  microtask so the overlay's own `hidden` binding has already been removed: a
 *  browser does not focus an element that is still hidden. */
export function overlayFocus(open: Maybe<boolean>): (el: Element) => void {
  return (el: Element): void => {
    const panel = el as HTMLElement;
    // Read the document when it is needed, never here: the renderer clones the
    // panel out of a <template>, so at this point it may still belong to the
    // template's inert document, whose activeElement is always null.
    const doc = (): Document => panel.ownerDocument;
    let opener: HTMLElement | null = null;
    let wasOpen = false;

    const onTab = (e: KeyboardEvent): void => {
      if (e.key !== "Tab") return;
      const items = focusables(panel);
      const active = doc().activeElement;
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const inside = active !== null && panel.contains(active);
      if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    panel.addEventListener("keydown", onTab);
    onCleanup(() => panel.removeEventListener("keydown", onTab));

    onCleanup(
      effect(() => {
        const isOpen = read(open);
        untrack(() => {
          if (isOpen && !wasOpen) {
            const d = doc();
            const active = d.activeElement as HTMLElement | null;
            opener = active && active !== d.body && !panel.contains(active) ? active : null;
            queueMicrotask(() => {
              if (read(open)) enter(panel);
            });
          } else if (!isOpen && wasOpen) {
            const back = opener;
            opener = null;
            const d = doc();
            const active = d.activeElement;
            // Only when focus was still ours: never pull it back from somewhere
            // the closing code (or the user) has sent it since.
            const ours = active === null || active === d.body || panel.contains(active);
            if (back && back.isConnected && ours) back.focus();
          }
          wasOpen = isOpen;
        });
      }),
    );
  };
}
