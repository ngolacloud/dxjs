// size gate — REAL minified+gzipped bundle size per package, via esbuild.
//
// Each package entry is bundled with @dxjs/* marked external (so a package is
// measured on its own code, not its workspace deps), minified, and gzipped.
// Falls back to a provisional type-strip estimate only if esbuild is absent.
//
// Every workspace package is either budgeted or exempt with a written reason: a
// new package without either fails the gate. Budgets added on 2026-12-16 (the
// seven that had none) are the measured size + ~30%, rounded up to 256 B.
//
// Packages are measured on their own code, which is not what an app pays. The
// APPS below are measured the other way — whole dependency closure, tree-shaken —
// so growth in a dependency shows up in the app that drags it in.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = new URL("..", import.meta.url).pathname;

const BUDGETS = [
  { name: "@dxjs/core", entry: "packages/core/src/index.ts", budget: 2048 },
  // 3200 (was 3072): nested templates under an <svg> are parsed in the SVG
  // namespace (+~130 B), without which @dxjs/ui's icon() draws nothing.
  // 3456 (was 3200): keyed list() moves only the rows whose place changed
  // (longest increasing run of old positions, +~240 B): a swap of 2 rows in
  // 10 000 went from 10 000 insertions to 2.
  { name: "@dxjs/dom", entry: "packages/dom/src/index.ts", budget: 3456 },
  { name: "@dxjs/jsx", entry: "packages/jsx/src/index.ts", budget: 1024 },
  // 2688 (was 2560): two router features that each fit alone no longer fit
  // together. F14 (#56) made a navigation that does not land say why, measured at
  // +36 B over the 2449 B base; RT-04 (#63) added href()/PathParams and its author
  // had already simplified joinPath, flatten and compile()'s special case to land
  // at 2548/2560. Stacked, they measure 2586 B. Raising by one 128 B step rather
  // than undoing work that is already as small as its tests allow.
  { name: "@dxjs/component", entry: "packages/component/src/index.ts", budget: 2688 },
  // 3200 (was 3072): the security-audit hardening added per-sink guards to the SSR
  // string renderer and hydration — URL-scheme sanitising (H1), dropping inline on*
  // (M1) and raw-HTML .prop (M2). ~40 B gzipped, deliberately not obfuscated.
  // 3456 (was 3200): M11 streaming resilience — per-Suspense `timeout`/abort bound
  // + out-of-order `concurrency` gate, so a stuck boundary degrades to its fallback
  // instead of hanging or truncating. ~270 B gzipped, deliberately not obfuscated.
  // 3584 (was 3456): L1 raw-text scanner — detects <script>/<style> so dynamic
  // interpolation there is refused (no safe CSS/JS escaping). ~55 B gzipped.
  { name: "@dxjs/server", entry: "packages/server/src/index.ts", budget: 3584 },
  // + ADR 0001 transport port, adapters (REST/Connect/in-memory/embedded/SSE/WS),
  // composeTransport and liveSignal.
  // 5120 → 6144 by ADR 0017 (one failure model): measured 4409 → 5475 B.
  { name: "@dxjs/transport", entry: "packages/transport/src/index.ts", budget: 6144 },
  { name: "@dxjs/canvas", entry: "packages/canvas/src/index.ts", budget: 3072 },
  { name: "@dxjs/edge", entry: "packages/edge/src/index.ts", budget: 3072 },
  // v2 kit: full control/feedback/nav/picker + advanced suite (calendar/holidays,
  // gantt, planner, map, metrics, media, rating, xlsx export, Ctrl+K search/filter).
  // Tree-shakeable (sideEffects:false) — apps pull only what they import.
  { name: "@dxjs/ui", entry: "packages/ui/src/index.ts", budget: 34816 },
  { name: "@dxjs/query", entry: "packages/query/src/index.ts", budget: 2048 },
  { name: "@dxjs/forms", entry: "packages/forms/src/index.ts", budget: 2048 },
  // 2304 (was 2048): the pattern subset (ADR 0020) — a token-by-token check that
  // refuses repeated groups, backreferences, lookarounds and a third unbounded
  // repetition, plus ContractError/problems so a refusal is never silent (+~620 B).
  { name: "@dxjs/openapi", entry: "packages/openapi/src/index.ts", budget: 2304 },
  { name: "@dxjs/soap", entry: "packages/soap/src/index.ts", budget: 2048 },
  { name: "@dxjs/proto", entry: "packages/proto/src/index.ts", budget: 1536 },
  { name: "@dxjs/seiva", entry: "packages/seiva/src/index.ts", budget: 2048 },
  { name: "@dxjs/stream", entry: "packages/stream/src/index.ts", budget: 2304 },
  { name: "@dxjs/devtools", entry: "packages/devtools/src/index.ts", budget: 1536 },
  { name: "@dxjs/i18n", entry: "packages/i18n/src/index.ts", budget: 768 },
  { name: "@dxjs/k8s", entry: "packages/k8s/src/index.ts", budget: 1024 },
  { name: "@dxjs/logs", entry: "packages/logs/src/index.ts", budget: 1024 },
  { name: "@dxjs/terminal", entry: "packages/terminal/src/index.ts", budget: 1024 },
  { name: "@dxjs/shell", entry: "packages/shell/src/index.ts", budget: 2304 },
];

// Not budgeted, on purpose. Each reason is checked against the package list below.
const EXEMPT = {
  "@dxjs/charts": "bundles chart.js, a deliberate dependency; measured and reported below, never failed",
  "@dxjs/dev": "the Node dev server and HMR client; dev-only, never part of a production bundle",
};

// Apps measured with their whole @dxjs closure (sources via the `development`
// condition, so the gate needs no build), tree-shaken as a bundler would.
const APPS = [
  {
    name: "app: counter (core + dom + component)",
    budget: 4096,
    source: `import { signal } from "@dxjs/core";
import { html } from "@dxjs/dom";
import { component, mount } from "@dxjs/component";
const C = component(() => { const n = signal(0); return html\`<button @click=\${() => n.update((x) => x + 1)}>n = \${() => n()}</button>\`; });
mount(C, document.body, {});`,
  },
];

async function sizeWithEsbuild(esbuild, entry) {
  const res = await esbuild.build({
    entryPoints: [join(ROOT, entry)],
    bundle: true,
    minify: true,
    format: "esm",
    platform: "browser",
    target: "es2021",
    external: ["@dxjs/*", "node:*"],
    write: false,
    legalComments: "none",
  });
  return gzipSync(Buffer.from(res.outputFiles[0].text)).length;
}

function provisional(entryDir) {
  let src = "";
  const dir = join(ROOT, entryDir);
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) continue;
    if (/\.ts$/.test(n)) src += readFileSync(p, "utf8");
  }
  const min = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/[ \t]+/g, " ");
  return gzipSync(Buffer.from(min)).length;
}

let esbuild = null;
try {
  esbuild = await import("esbuild");
} catch {
  /* fallback */
}

let failed = 0;

// Completeness: every workspace package is budgeted or exempt, and nothing else.
{
  const names = readdirSync(join(ROOT, "packages"))
    .filter((d) => statSync(join(ROOT, "packages", d)).isDirectory())
    .map((d) => JSON.parse(readFileSync(join(ROOT, "packages", d, "package.json"), "utf8")).name);
  const covered = new Set([...BUDGETS.map((b) => b.name), ...Object.keys(EXEMPT)]);
  for (const n of names) {
    if (!covered.has(n)) {
      console.log(`✗ ${n}: no size budget and no written exemption`);
      failed++;
    }
  }
  for (const n of covered) {
    if (!names.includes(n)) {
      console.log(`✗ ${n}: budgeted or exempt, but no such package`);
      failed++;
    }
  }
}

// Entry points of their own (`@dxjs/x/y`), so that the package's main entry does not
// carry them: measured + ~30%, rounded up to 256 B. Each counts what it imports from
// its own package, because that is what an app that uses only it pays.
const SUBPATHS = [
  { name: "@dxjs/transport/live-source", entry: "packages/transport/src/live-source.ts", budget: 4352 }, // ADR 0029
  { name: "@dxjs/transport/channel", entry: "packages/transport/src/channel.ts", budget: 1792 }, // ADR 0030
  { name: "@dxjs/terminal/screen", entry: "packages/terminal/src/screen.ts", budget: 8704 }, // ADR 0035
];

for (const { name, entry, budget } of [...BUDGETS, ...SUBPATHS]) {
  let gz;
  let label;
  if (esbuild) {
    gz = await sizeWithEsbuild(esbuild, entry);
    label = "real (esbuild bundle + minify + gzip)";
  } else {
    gz = provisional(entry.replace(/\/index\.ts$/, ""));
    label = "PROVISIONAL (no esbuild)";
  }
  const ok = gz <= budget;
  console.log(`${ok ? "✓" : "✗"} ${name}: ${gz} B gzip / budget ${budget} B  [${label}]`);
  if (!ok) failed++;
}

if (esbuild) {
  for (const { name, source, budget } of APPS) {
    const res = await esbuild.build({
      stdin: { contents: source, resolveDir: ROOT, loader: "ts", sourcefile: "app.ts" },
      bundle: true,
      minify: true,
      format: "esm",
      platform: "browser",
      target: "es2021",
      conditions: ["development"],
      write: false,
      legalComments: "none",
    });
    const gz = gzipSync(Buffer.from(res.outputFiles[0].text)).length;
    const ok = gz <= budget;
    console.log(`${ok ? "✓" : "✗"} ${name}: ${gz} B gzip / budget ${budget} B  [whole closure, tree-shaken]`);
    if (!ok) failed++;
  }
} else {
  console.log("ℹ app closures not measured (no esbuild)");
}

if (failed) {
  console.error(`\nsize gate FAILED: ${failed} check(s) failed.`);
  process.exit(1);
}
console.log("size gate PASSED.");

// @dxjs/charts is EXEMPT from the budget gate: it carries a runtime dependency
// (chart.js), a deliberate trade for a mature charting engine. We still MEASURE it
// (chart.js bundled in) so a regression is visible — it just never fails the gate.
if (esbuild) {
  try {
    const res = await esbuild.build({
      entryPoints: [join(ROOT, "packages/charts/src/index.ts")],
      bundle: true,
      minify: true,
      format: "esm",
      target: "es2021",
      external: ["@dxjs/*", "node:*"], // chart.js IS bundled → real shipped size
      write: false,
    });
    const gz = gzipSync(res.outputFiles[0].contents).length;
    console.log(`ℹ @dxjs/charts: ${gz} B gzip (chart.js bundled; exempt from the size budget)`);
  } catch {
    /* informational only */
  }
}
