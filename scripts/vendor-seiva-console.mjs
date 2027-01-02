// Vendor the dxjs Seiva console into the Rust crate `seiva` (Seiva ADR 0016). Bundles
// examples/seiva-console/browser.ts to a single minified ESM module, copies the
// @dxjs/ui stylesheet, and records the SHA-256 (base64) of both, so the crate's drift
// guards can pin the exact bytes served.
//
//   npm run build && node scripts/vendor-seiva-console.mjs [path/to/seiva]
//
// Without a path it writes to the checkout next to this one. The files, in
// crates/seiva/src/console_admin/assets:
//   dx.js, dx.js.sha256    — the bundle, served at /admin/dx.js
//   dx.css, dx.css.sha256  — @dxjs/ui ui.css, served at /admin/dx.css
import { build } from "esbuild";
import { copyFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join, resolve } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const ASSETS = join(resolve(process.argv[2] ?? join(ROOT, "../seiva")), "crates/seiva/src/console_admin/assets");
if (!existsSync(ASSETS)) {
  console.error(`no such folder: ${ASSETS}`);
  process.exit(1);
}

const JS = join(ASSETS, "dx.js");
await build({
  entryPoints: [join(ROOT, "examples/seiva-console/browser.ts")],
  outfile: JS,
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: "es2021",
  legalComments: "none",
});
console.log("bundled examples/seiva-console/browser.ts → assets/dx.js");

copyFileSync(join(ROOT, "packages/ui/ui.css"), join(ASSETS, "dx.css"));
console.log("copied @dxjs/ui ui.css → assets/dx.css");

for (const name of ["dx.js", "dx.css"]) {
  const digest = createHash("sha256").update(readFileSync(join(ASSETS, name))).digest("base64");
  writeFileSync(join(ASSETS, `${name}.sha256`), digest + "\n");
  console.log(`recorded assets/${name}.sha256 = ${digest}`);
}
