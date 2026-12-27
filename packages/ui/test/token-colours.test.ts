// Issue #99: rules that wrote white on the accent, instead of its ink token, became
// unreadable when an application re-pointed the accent to a light colour. A colour is
// written once, in the token blocks; every rule reads a token.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../ui.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(|(?<![-\w.])(?:white|black|red|green|blue|gr[ae]y|silver|orange|yellow)(?![-\w])/i;

/** Every declaration outside the token blocks: [selector, property, value]. */
function declarations(): Array<[string, string, string]> {
  const out: Array<[string, string, string]> = [];
  for (const [, selector, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/^\s*:root/.test(selector!)) continue;
    for (const d of body!.split(";")) {
      const i = d.indexOf(":");
      if (i > 0) out.push([selector!.trim(), d.slice(0, i).trim(), d.slice(i + 1).trim()]);
    }
  }
  return out;
}

test("#99: no rule outside the token blocks writes a literal colour", () => {
  const all = declarations();
  assert.ok(all.length > 1000, "the stylesheet was read");
  const bad = all.filter(([, , v]) => LITERAL.test(v.replace(/url\([^)]*\)|"[^"]*"/g, "")));
  assert.deepEqual(bad, []);
});

test("#99: text on an accent, a danger or a primary fill is that fill's ink", () => {
  const rules = new Map<string, Map<string, string>>();
  for (const [s, p, v] of declarations()) (rules.get(s) ?? rules.set(s, new Map()).get(s)!).set(p, v);
  let seen = 0;
  for (const [selector, d] of rules) {
    const fill = /^var\(--dx-(accent|neg|primary)\)$/.exec(d.get("background") ?? "")?.[1];
    if (!fill || !d.has("color")) continue;
    seen++;
    assert.equal(d.get("color"), `var(--dx-${fill}-ink)`, selector);
  }
  assert.ok(seen >= 8, `only ${seen} rules checked`);
});
