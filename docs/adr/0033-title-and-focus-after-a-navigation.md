# ADR 0033 — Router: the title and the focus follow the page

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issue #98. Builds on ADR 0021 (kept levels) and RT-05 (lazy
> routes).

---

## 1. Decision

1. **`title` on a route**, a string or a function of its context, reactive: it follows
   `ctx.data()` or a translation. The deepest level on screen that has one wins.
2. **`focus` on the router, off by default.** `true` is the first `h1`, a string is
   another selector, searched in the part that changed. With a layout that stays, that
   is the child, so the focus does not go back to the layout's heading.
3. **Any navigation counts**: a link, `navigate()`, back and forward. The first load does
   not, nor a redirect during it, nor a change of the query alone, which mounts nothing.
4. **"On screen" means mounted.** A lazy page gets both when its chunk arrives.
5. The target gets `tabindex="-1"` only if it could not take the focus by itself.

## 2. Consequences

- Nothing changes for an application that uses neither.
- A page whose heading appears only after its data arrives has nothing to focus when it
  is mounted: render the heading at once.
- A page with no `h1` leaves the focus where the browser put it.
- `@dxjs/component` is 2680 B, within its 2688 B. Repeated code in the router and in
  `mount` was joined to pay for it. There are 8 B left.
