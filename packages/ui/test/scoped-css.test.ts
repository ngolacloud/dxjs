// Issue #86, ADR 0034: the stylesheet for a page that already has classes named dx-*.
// What it looks like is proven in a browser, in e2e/csp/dash.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const { scopeCss } = (await import(new URL("../../../scripts/scope-css.mjs", import.meta.url).href)) as { scopeCss: (css: string) => string };

const body = (css: string): string => scopeCss(css).slice(scopeCss("").length).trim();
const R = ":is(.dxjs-root, #dxjs-root)";

test("#86: each kind of selector goes under the root", () => {
  assert.equal(body(".dx-a, .dx-b:not(.x, .y) > i { color: red }"), `${R} .dx-a, ${R} .dx-b:not(.x, .y) > i { color: red }`);
  assert.equal(body(":root { --dx-a: 1px }"), ".dxjs-root { --dx-a: 1px }");
  assert.equal(body(':root[data-theme="dark"] { --dx-a: 2px }'), ':root[data-theme="dark"] .dxjs-root { --dx-a: 2px }');
  assert.equal(body(':root[data-theme="dark"] .dx-t { color: red }'), `:root[data-theme="dark"] ${R} .dx-t { color: red }`);
  assert.equal(body("body { margin: 0 }"), ".dxjs-root { margin: 0 }");
  assert.equal(body("@media (max-width: 9px) { .dx-a { left: 0 } }"), `@media (max-width: 9px) {\n${R} .dx-a { left: 0 }\n}`);
  assert.equal(body('.dx-a::before { content: "}, {"; }'), `${R} .dx-a::before { content: "}, {"; }`);
});

test("#86: a keyframes name is the kit's own, and only as a whole name", () => {
  assert.equal(
    body("@keyframes dx-in { to { left: 0 } } .dx-in { animation: dx-in 1s; } .dx-b { animation: dx-in-2 1s; }"),
    `@keyframes dxjs-in { to { left: 0 } }\n${R} .dx-in { animation: dxjs-in 1s; }\n${R} .dx-b { animation: dx-in-2 1s; }`,
  );
});

test("#86: what it cannot scope is an error, not a rule that leaks", () => {
  for (const css of ["html { color: red }", "@font-face { src: x }", ".dx-a { color: red"]) assert.throws(() => scopeCss(css), /scope-css/, css);
});

test("#86: no rule of ui.css is lost, and none matches outside the root", () => {
  const source = readFileSync(new URL("../ui.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const out = scopeCss(source);
  const added = scopeCss("").split("{").length;
  assert.equal(out.split("{").length - added, source.split("{").length - 1);
  const flat = out.replace(/^\/\*.*\*\/$/m, "").replace(/@keyframes [^\n]*/g, "").replace(/@media [^{]*\{/g, "");
  for (const [, selectors] of flat.matchAll(/([^{}]+)\{[^{}]*\}/g))
    assert.match(selectors!.trim(), /^(:root[^ ]* )?(\.dxjs-root|:is\(\.dxjs-root, #dxjs-root\))/);
});
