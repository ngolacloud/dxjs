// Turn packages/ui/ui.css into a stylesheet that lives inside one element, for an
// application that already has classes with the same names (issue #86, ADR 0034).
//
//   .dx-btn { … }   →   :is(.dxjs-root, #dxjs-root) .dx-btn { … }
//
// Outside `.dxjs-root` no rule matches, so the application keeps its own look. Inside,
// the id in `:is()` lends its specificity to every rule, so the application's class
// rules lose; and what they set and the kit does not is reverted first.
// The tokens go on `.dxjs-root` itself with the specificity of a class, so that an
// application re-points them as it does on `:root`.

const ROOT = ".dxjs-root";
const STRONG = ":is(.dxjs-root, #dxjs-root)";

// What the application sets on the kit's class names and the kit does not is reverted.
// Not on @dxjs/charts, which has a stylesheet of its own. Not on SVG, where `revert`
// would undo the attributes too (`fill`, `width`; `draggable` as well): there, the properties that no
// attribute sets, and for an icon what its attributes say, with a rule per size.
const DX = `[class^="dx-"], [class*=" dx-"]`;
const SVG = `:where(svg[class*="dx-"], svg [class*="dx-"])`;
const HEADER = `/* Generated from ui.css by scripts/scope-css.mjs. Do not edit. */
.dxjs-root { letter-spacing: normal; word-spacing: normal; text-transform: none; text-indent: 0; text-align: start; font-style: normal; white-space: normal; }
${STRONG} :where(${DX}):where(:not(svg, svg *, [class*="dx-chart"])),
${STRONG} :where(${DX})::before,
${STRONG} :where(${DX})::after { all: revert; }
${STRONG} :where([draggable="true"]) { user-select: none; -webkit-user-drag: element; }
${STRONG} ${SVG} { position: revert; float: revert; margin: revert; padding: revert; border: revert; border-radius: revert; outline: revert; background: revert; box-shadow: revert; text-shadow: revert; text-decoration: revert; min-width: revert; min-height: revert; max-width: revert; max-height: revert; animation: revert; transition: revert; }
${STRONG} :where(.dx-icon) { fill: none; stroke: currentColor; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; opacity: 1; transform: none; }
${Array.from({ length: 57 }, (_, i) => i + 8).map((n) => `${STRONG} :where(.dx-icon[width="${n}"]) { width: ${n}px; height: ${n}px; }`).join("\n")}
`;

/** Split at `sep`, but not inside brackets or a string. */
function split(text, sep) {
  const out = [];
  let depth = 0, quote = "", from = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === sep && depth === 0) {
      out.push(text.slice(from, i));
      from = i + 1;
    }
  }
  return [...out, text.slice(from)];
}

function scopeSelector(selector) {
  const s = selector.trim().replace(/\s+/g, " ");
  if (s === ":root" || s === "body") return ROOT;
  if (s === "*") return `${ROOT}, ${STRONG} *`;
  // `:root[data-theme="dark"]`, alone or before a descendant: the theme stays on the document.
  const [head, ...rest] = split(s, " ");
  if (head.startsWith(":root")) return rest.length ? `${head} ${STRONG} ${rest.join(" ")}` : `${head} ${ROOT}`;
  if (/^(html|:host)\b/.test(head)) throw new Error(`scope-css: no scoped form for "${s}"`);
  return `${STRONG} ${s}`;
}

/** Every rule of `css` as [prelude, body], in order. */
function* rules(css) {
  let i = 0;
  while (i < css.length) {
    const open = css.indexOf("{", i);
    if (open < 0) {
      if (css.slice(i).trim()) throw new Error(`scope-css: not a rule: ${css.slice(i, i + 60)}`);
      return;
    }
    let end = open + 1;
    for (let depth = 1, quote = ""; depth > 0; end++) {
      const c = css[end];
      if (c === undefined) throw new Error(`scope-css: a block is not closed: ${css.slice(i, open)}`);
      if (quote) {
        if (c === "\\") end++;
        else if (c === quote) quote = "";
      } else if (c === '"' || c === "'") quote = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
    }
    yield [css.slice(i, open).trim(), css.slice(open + 1, end - 1).trim()];
    i = end;
  }
}

function scopeRules(css) {
  let out = "";
  for (const [prelude, body] of rules(css)) {
    if (/^@(media|supports|container|layer)\b/.test(prelude)) out += `${prelude} {\n${scopeRules(body)}}\n`;
    else if (/^@keyframes\b/.test(prelude)) out += `${prelude} { ${body.replace(/\s+/g, " ")} }\n`;
    else if (prelude.startsWith("@")) throw new Error(`scope-css: ${prelude} is not handled`);
    else out += `${split(prelude, ",").map(scopeSelector).join(", ")} { ${body.replace(/\s+/g, " ")} }\n`;
  }
  return out;
}

export function scopeCss(source) {
  let css = source.replace(/\/\*[\s\S]*?\*\//g, "");
  // A @keyframes name belongs to the whole document, so the kit's get one of their own.
  for (const name of new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]))) {
    const own = name.replace(/^(dx-)?/, "dxjs-");
    css = css.replace(new RegExp(`((?:@keyframes\\s+|animation(?:-name)?:[^;}]*?))(?<![\\w-])${name}(?![\\w-])`, "g"), `$1${own}`);
  }
  return HEADER + scopeRules(css);
}
