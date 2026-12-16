// Mede cada pacote @dxjs/* de duas formas: isolado (@dxjs/* externo, como o gate:size)
// e com o fecho transitivo (tudo empacotado, menos node:*). gzip-9 e brotli-11.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, brotliCompressSync, constants } from "node:zlib";
const ROOT = process.argv[2];
const OUT = process.argv[3];
const esbuild = await import(join(ROOT, "node_modules/esbuild/lib/main.js"));
const pk = readdirSync(join(ROOT, "packages")).sort();
const rows = [];
async function measure(entry, external) {
  const r = await esbuild.build({ entryPoints: [entry], bundle: true, minify: true, format: "esm",
    platform: "browser", target: "es2021", external, write: false, legalComments: "none",
    conditions: ["development"], logLevel: "silent" });
  const b = Buffer.from(r.outputFiles[0].text);
  return { min: b.length, gz: gzipSync(b, { level: 9 }).length,
    br: brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }).length };
}
for (const d of pk) {
  const entry = join(ROOT, "packages", d, "src/index.ts");
  const deps = Object.keys(JSON.parse(readFileSync(join(ROOT, "packages", d, "package.json"))).dependencies || {});
  let iso, full;
  try { iso = await measure(entry, ["@dxjs/*", "node:*"]); } catch (e) { iso = { err: String(e.message).split("\n")[0] }; }
  try { full = await measure(entry, ["node:*", "esbuild"]); } catch (e) { full = { err: String(e.message).split("\n")[0] }; }
  rows.push({ pkg: `@dxjs/${d}`, deps, iso, full });
}
// aplicação mínima: core+dom+component (o exemplo do README)
const app = join(OUT, "app-min.ts");
writeFileSync(app, `import { signal } from "@dxjs/core"; import { html } from "@dxjs/dom"; import { component, mount } from "@dxjs/component";
const C = component(() => { const n = signal(0); return html\`<button @click=\${() => n.update((x) => x + 1)}>n = \${() => n()}</button>\`; });
mount(C, document.body, {});`);
const r = await esbuild.build({ entryPoints: [app], bundle: true, minify: true, format: "esm", platform: "browser", target: "es2021",
  write: false, legalComments: "none", nodePaths: [join(ROOT, "node_modules")], conditions: ["development"], logLevel: "silent" });
const b = Buffer.from(r.outputFiles[0].text);
rows.push({ pkg: "app: counter (core+dom+component, tree-shaken)", iso: null,
  full: { min: b.length, gz: gzipSync(b, { level: 9 }).length, br: brotliCompressSync(b).length } });
writeFileSync(join(OUT, "sizes.json"), JSON.stringify({ esbuild: esbuild.version, rows }, null, 1));
for (const x of rows) console.log(x.pkg.padEnd(48), x.iso ? (x.iso.err ?? `${x.iso.gz}`).toString().padStart(7) : "      -", (x.full.err ?? `${x.full.gz} gz / ${x.full.br} br`));
