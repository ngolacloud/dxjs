// Contrast (WCAG 2.x) of the kit's text pairs, read from ui.css itself: the
// light theme meets AA (4.5:1) for the small text it draws; the dark theme
// keeps what it had (its state colours are a later change) and gains a
// readable placeholder. And a description list has the columns asked for.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../ui.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** The custom properties of the first block whose selector matches. */
function block(selector: RegExp): Map<string, string> {
  const m = new RegExp(`${selector.source}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(m, `no block ${selector}`);
  const out = new Map<string, string>();
  for (const d of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out.set(d[1], d[2].trim());
  return out;
}

const light = block(/(?:^|\})\s*:root/);
const darkOwn = block(/:root\[data-theme="dark"\]/);
const dark = new Map([...light, ...darkOwn]);

function value(t: Map<string, string>, v: string, depth = 0): string {
  const m = /^var\(\s*(--[\w-]+)\s*\)$/.exec(v.trim());
  if (!m) return v.trim();
  assert.ok(depth < 10 && t.has(m[1]), `${m[1]} is not defined`);
  return value(t, t.get(m[1])!, depth + 1);
}

function contrast(a: string, b: string): number {
  const lum = (h: string) => {
    const x = h.replace("#", "");
    const [r, g, bl] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [p, q] = [lum(a), lum(b)];
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
}

const pair = (t: Map<string, string>, fg: string, bg: string) => contrast(value(t, fg), value(t, bg));

test("the light theme's small text meets WCAG AA", () => {
  const pairs: Array<[string, string, string]> = [
    ["secondary text on the page", "var(--dx-mut)", "var(--dx-bg)"],
    ["secondary text on a panel", "var(--dx-mut)", "var(--dx-panel)"],
    ["secondary text on the second panel", "var(--dx-mut)", "var(--dx-panel-2)"],
    ["a placeholder on a panel", "var(--dx-gray-500)", "var(--dx-panel)"],
    ["the positive badge", "var(--dx-pos)", "var(--dx-pos-weak)"],
    ["the negative badge", "var(--dx-neg)", "var(--dx-neg-weak)"],
    ["the warning badge", "var(--dx-warn)", "var(--dx-warn-weak)"],
    ["the information badge", "var(--dx-info)", "var(--dx-info-weak)"],
    ["white on the danger button", "#ffffff", "var(--dx-neg)"],
    ["white on the danger button, hovered", "#ffffff", "var(--dx-neg-hover)"],
    ["white on a positive fill", "#ffffff", "var(--dx-pos)"],
    ["white on a warning fill", "#ffffff", "var(--dx-warn)"],
    ["white on an information fill", "#ffffff", "var(--dx-info)"],
  ];
  for (const [what, fg, bg] of pairs) assert.ok(pair(light, fg, bg) >= 4.5, `${what}: ${pair(light, fg, bg).toFixed(2)}:1`);
});

test("the dark theme keeps its state colours and white on its danger button, and its placeholder reads", () => {
  assert.equal(value(dark, "var(--dx-pos)"), "#16a34a");
  assert.equal(value(dark, "var(--dx-neg)"), "#dc2626");
  assert.equal(value(dark, "var(--dx-warn)"), "#d97706");
  assert.equal(value(dark, "var(--dx-info)"), "#0891b2");
  assert.ok(pair(dark, "#ffffff", "var(--dx-neg)") >= 4.5);
  assert.ok(pair(dark, "#ffffff", "var(--dx-neg-hover)") >= 4.5);
  assert.ok(pair(dark, "var(--dx-gray-500)", "var(--dx-panel)") >= 4.5, "the placeholder on a dark panel");
  // The OS-preference block says the same as the explicit one.
  const media = block(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)/);
  for (const k of ["--dx-pos", "--dx-neg", "--dx-neg-hover", "--dx-warn", "--dx-info"]) assert.equal(media.get(k), darkOwn.get(k), k);
});

test("the placeholder and the danger hover use the tokens", () => {
  assert.match(css, /\.dx-input::placeholder\s*\{\s*color:\s*var\(--dx-gray-500\)/);
  assert.match(css, /\.dx-btn\.is-danger:hover\s*\{\s*background:\s*var\(--dx-neg-hover\)/);
});

test("a description list has exactly the columns asked for", () => {
  assert.match(css, /\.dx-dl\.is-cols-2\s*\{\s*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/);
  assert.match(css, /\.dx-dl\.is-cols-3\s*\{\s*grid-template-columns:\s*repeat\(3, minmax\(0, 1fr\)\)/);
  assert.doesNotMatch(css, /\.dx-dl\.is-cols-[23]\s*\{[^}]*auto-fit/);
});
