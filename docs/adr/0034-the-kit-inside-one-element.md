# ADR 0034 — UI: a second stylesheet that lives inside one element

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issue #86.

---

## 1. Context

`ui.css` styles global classes (`.dx-btn`, `.dx-card`…). An application that has its own
classes with those names cannot load it while it migrates: 23 names are in both
stylesheets of delonix-meet. It has to be safe both ways: the kit must not change the
application, and the application must not change the kit.

## 2. Decision

`@dxjs/ui/ui.scoped.css`, generated from `ui.css` by the build. The application puts the
kit inside an element with the class `dxjs-root`, and loads this file instead of `ui.css`.

1. **Outside the root no rule matches.** The tokens, the page's font and ground, and
   `box-sizing` apply to the root and to what is in it.
2. **Inside, the kit wins.** Every selector starts with `:is(.dxjs-root, #dxjs-root)`,
   which has the specificity of an id, so class rules of the application lose.
3. **What the application sets and the kit does not is reverted** on elements with a
   `dx-*` class. Without it, a `text-transform` or a `::before` of the application stays.
4. **Tokens are re-pointed as before**, on `.dxjs-root` instead of `:root`.
5. **`@keyframes` get names of their own**, since those are global to the page.

`ui.css` does not change, and stays the one to use on a page that is all dxjs.

## 3. Alternatives

- **`@layer dxjs`.** Protects only the application. It needs nothing from us: an
  application that wants it writes `@import url("ui.css") layer(dxjs);`.
- **A configurable prefix.** The complete separation, but the names are in the JavaScript
  of five packages and in the applications' own templates. A prefix chosen at run time
  costs bytes in every class; one chosen at build time is another build of each package.
- **Shadow DOM.** Separates best, but changes how events, focus and `document` queries
  behave for code that works today.

## 4. Consequences

- Inside the root, an element of the application with a `dx-*` class looks like the kit's.
  Migrate by regions: each root holds a part that is already on the kit.
- To change a kit's rule inside the root, a class is not enough: use the tokens, or the
  same `:is(.dxjs-root, #dxjs-root)` in front.
- Rules of the application with an id in the selector, or with `!important`, still win.
- An icon keeps its size for sizes from 8 to 64: `width` is an attribute, which any rule
  beats, so the file has one rule per size.
- The theme attribute stays on the document's root element, which cannot itself be
  the `.dxjs-root`.
- `@dxjs/charts` has its own stylesheet, which this one leaves alone.
- `package.json` now exports both stylesheets. `import "@dxjs/ui/ui.css"`, which the
  README shows, did not resolve before.
- Proof: in Chromium, every computed style of the demo dashboard is the same alone and
  beside an application that styles every one of the kit's class names, and the
  application's are the same with and without the kit.
