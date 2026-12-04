// Audit: the kit's user-facing strings stay translatable.
//
// Two ratchets, so a new component cannot quietly hard-code English again:
//  · no `aria-label="…"` / `placeholder="…"` / `title="…"` literal in the source
//    — every one of them must go through `uiLabel(...)` or a caller option;
//  · every key declared in `UiLabels` is actually read by a component, and every
//    key a component reads is declared — no dead keys, no missing defaults.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { DEFAULT_UI_LABELS } from "../src/labels.ts";

const SRC = join(dirname(fileURLToPath(import.meta.url)), "..", "src");
const files = readdirSync(SRC).filter((f) => f.endsWith(".ts"));

/** Drop `//` line comments and `/* *​/` block comments, so a docstring that
 *  quotes `aria-label="Pagination"` does not trip the ratchet. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");
}

test("audit: no user-facing attribute is a bare English literal in the source", () => {
  const offenders: string[] = [];
  for (const file of files) {
    const code = stripComments(readFileSync(join(SRC, file), "utf8"));
    code.split("\n").forEach((line, i) => {
      const re = /\b(aria-label|placeholder|title|aria-roledescription)="([^"]*[A-Za-z]{2}[^"]*)"/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) {
        // ARIA role descriptions are machine tokens, not prose.
        if (m[1] === "aria-roledescription") continue;
        offenders.push(`${file}:${i + 1}  ${m[0]}`);
      }
    });
  }
  assert.deepEqual(
    offenders,
    [],
    `hard-coded user-facing text — route it through uiLabel():\n${offenders.join("\n")}`,
  );
});

test("audit: every UiLabels key is read by a component, and every key read is declared", () => {
  const declared = new Set(Object.keys(DEFAULT_UI_LABELS));

  // Keys the components actually ask for: uiLabel("key", …) and t("key", …),
  // plus the UiLabelKey tables (upload's byte units, tables' export formats).
  const used = new Set<string>();
  for (const file of files) {
    if (file === "labels.ts") continue;
    const code = stripComments(readFileSync(join(SRC, file), "utf8"));
    for (const m of code.matchAll(/\b(?:uiLabel|t)\(\s*"([A-Za-z][\w]*)"/g)) used.add(m[1]!);
    // `const units: UiLabelKey[] = ["byteKB", …]` / `Record<_, UiLabelKey> = { csv: "exportCsv" }`
    for (const m of code.matchAll(/UiLabelKey[^=]*=\s*([\s\S]*?);/g)) {
      for (const k of m[1]!.matchAll(/"([A-Za-z][\w]*)"/g)) used.add(k[1]!);
    }
  }

  const unused = [...declared].filter((k) => !used.has(k)).sort();
  const undeclared = [...used].filter((k) => !declared.has(k)).sort();
  assert.deepEqual(undeclared, [], `read by a component but missing from UiLabels: ${undeclared.join(", ")}`);
  assert.deepEqual(unused, [], `declared in UiLabels but never read: ${unused.join(", ")}`);
});
