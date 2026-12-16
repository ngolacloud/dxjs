// Keyed-list benchmark: 10 000 rows in Chromium, one fresh page per run.
//
//   npm run bench:list                    # 12 runs + 2 warm-up
//   node scripts/bench/list.mjs --runs 30 --warmup 3
//
// Writes the samples and their summary to node_modules/.cache/dxjs-bench/ (already
// git-ignored; `--out <dir>` to keep them elsewhere) and prints the summary. Times depend on the machine and its load, which
// is recorded beside them; the DOM mutation counts do not, and are the numbers a
// change to list() is judged by. Nothing here runs in CI: a shared runner makes the
// times meaningless, and the counts are cheap to check by hand.
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdirSync, writeFileSync } from "node:fs";
import { cpus, loadavg, totalmem } from "node:os";
import { join } from "node:path";

const ROOT = new URL("../..", import.meta.url).pathname;
const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? Number(process.argv[i + 1]) : dflt;
};
const RUNS = arg("--runs", 12);
const outIdx = process.argv.indexOf("--out");
const OUT = outIdx > 0 ? process.argv[outIdx + 1] : join(ROOT, "node_modules/.cache/dxjs-bench");
const WARMUP = arg("--warmup", 2);

const esbuild = await import("esbuild");
const built = await esbuild.build({
  entryPoints: [join(ROOT, "scripts/bench/list.app.ts")],
  bundle: true,
  minify: true,
  format: "esm",
  platform: "browser",
  target: "es2021",
  conditions: ["development"],
  write: false,
  logLevel: "silent",
});
const js = built.outputFiles[0].text;
const page = `<!doctype html><meta charset="utf-8"><title>dxjs list bench</title><div id="app"></div><script type="module" src="/app.js"></script>`;
const server = createServer((req, res) => {
  const isJs = req.url === "/app.js";
  res.writeHead(200, { "content-type": isJs ? "text/javascript" : "text/html; charset=utf-8" });
  res.end(isJs ? js : page);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;

const { chromium } = await import("playwright");
const browser = await chromium.launch({ headless: true, args: ["--enable-precise-memory-info"] });
const chromiumVersion = browser.version();
const samples = [];
const load = [loadavg()[0]];
try {
  for (let i = 0; i < RUNS + WARMUP; i++) {
    const p = await browser.newPage();
    await p.goto(url);
    await p.waitForFunction(() => window.bench);
    const r = await p.evaluate(() => {
      const b = window.bench;
      const out = {};
      out.create10k = b.ops.create10k();
      out.rowsAfterCreate = b.rowCount();
      out.heapMBAfterCreate = b.heapMB();
      out.update10th = b.ops.update10th();
      out.swapRows = b.ops.swapRows();
      out.removeOne = b.ops.removeOne();
      out.append1k = b.ops.append1k();
      out.rowsBeforeClear = b.rowCount();
      out.clear = b.ops.clear();
      return out;
    });
    if (r.rowsAfterCreate !== 10_000 || r.rowsBeforeClear !== 10_999) {
      throw new Error(`workload broken: ${r.rowsAfterCreate} rows after create, ${r.rowsBeforeClear} before clear`);
    }
    if (i >= WARMUP) samples.push(r);
    await p.close();
  }
} finally {
  load.push(loadavg()[0]);
  await browser.close().catch(() => {});
  server.close();
}

const OPS = ["create10k", "update10th", "swapRows", "removeOne", "append1k", "clear"];
const pct = (xs, q) => {
  const s = [...xs].sort((a, b) => a - b);
  return +s[Math.min(s.length - 1, Math.floor(q * s.length))].toFixed(2);
};
const summary = {};
for (const op of OPS) {
  const ms = samples.map((s) => s[op].ms);
  const first = samples[0][op];
  const stable = samples.every((s) => s[op].added === first.added && s[op].removed === first.removed && s[op].text === first.text);
  summary[op] = {
    p50: pct(ms, 0.5),
    p95: pct(ms, 0.95),
    min: pct(ms, 0),
    max: pct(ms, 1),
    domAdded: first.added,
    domRemoved: first.removed,
    textChanges: first.text,
    countsStableAcrossRuns: stable,
  };
}

const sha = execFileSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).trim();
const dirty = execFileSync("git", ["status", "--porcelain", "--", "packages"], { cwd: ROOT, encoding: "utf8" }).trim() !== "";
const result = {
  bench: "list-10k",
  sha,
  packagesDirty: dirty,
  at: new Date().toISOString(),
  env: {
    node: process.version,
    chromium: chromiumVersion,
    esbuild: esbuild.version,
    cpu: cpus()[0]?.model,
    cores: cpus().length,
    memGB: +(totalmem() / 2 ** 30).toFixed(1),
    loadavg1mBeforeAfter: load.map((x) => +x.toFixed(2)),
  },
  runs: RUNS,
  warmup: WARMUP,
  summary,
  heapMBAfterCreateP50: samples[0].heapMBAfterCreate == null ? null : pct(samples.map((s) => s.heapMBAfterCreate), 0.5),
  samples,
};
mkdirSync(OUT, { recursive: true });
const file = join(OUT, `list-${sha.slice(0, 8)}-${result.at.replace(/[:.]/g, "-")}.json`);
writeFileSync(file, JSON.stringify(result, null, 1));

console.log(`list-10k @ ${sha.slice(0, 8)}${dirty ? " (+ uncommitted changes in packages/)" : ""} · ${RUNS} runs + ${WARMUP} warm-up · load ${result.env.loadavg1mBeforeAfter.join(" → ")}`);
console.log("op           p50 ms   p95 ms   added  removed  text  counts stable");
for (const op of OPS) {
  const s = summary[op];
  console.log(
    `${op.padEnd(12)} ${String(s.p50).padStart(7)}  ${String(s.p95).padStart(7)}  ${String(s.domAdded).padStart(6)}  ${String(s.domRemoved).padStart(7)}  ${String(s.textChanges).padStart(4)}  ${s.countsStableAcrossRuns}`,
  );
}
console.log(`heap after create (p50): ${result.heapMBAfterCreateP50} MB`);
console.log(`samples: ${file}`);
