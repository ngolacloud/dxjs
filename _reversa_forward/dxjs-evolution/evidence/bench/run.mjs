import { build } from "<WORKTREE>/node_modules/esbuild/lib/main.js";
import { chromium } from "<WORKTREE>/node_modules/playwright/index.mjs";
import { writeFileSync } from "node:fs";
const B = process.argv[2];
await build({ entryPoints: [B + "/app.ts"], bundle: true, minify: true, format: "iife", outfile: B + "/app.js",
  nodePaths: ["<WORKTREE>/node_modules"], logLevel: "silent" });
writeFileSync(B + "/index.html", `<!doctype html><meta charset=utf-8><div id=app></div><script src="./app.js"></script>`);
const browser = await chromium.launch({ headless: true, args: ["--enable-precise-memory-info", "--js-flags=--expose-gc"] });
const N = 12, WARM = 2, out = { create10k: [], update10th: [], swap: [], clear: [] }, heaps = [];
for (let i = 0; i < N + WARM; i++) {
  const page = await browser.newPage();
  await page.goto("file://" + B + "/index.html"); await page.waitForFunction(() => window.bench);
  const r = await page.evaluate(() => { const b = window.bench; const c = b.create10k(); const n = b.nodes(); const u = b.update10th(); const s = b.swap(); gc?.(); const h = b.heap(); const cl = b.clear(); return { c, n, u, s, cl, h }; });
  if (r.n !== 10000) throw new Error("rows=" + r.n);
  if (i >= WARM) { out.create10k.push(r.c); out.update10th.push(r.u); out.swap.push(r.s); out.clear.push(r.cl); heaps.push(r.h); }
  await page.close();
}
const v = browser.version(); await browser.close();
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(2); };
const sum = Object.fromEntries(Object.entries(out).map(([k, a]) => [k, { p50: q(a, .5), p95: q(a, .95), min: q(a, 0), max: q(a, 1) }]));
const res = { chromium: v, runs: N, warmup: WARM, ms: sum, heapAfterCreate10k_MB: q(heaps.map(h => h / 1048576), .5), raw: out };
writeFileSync(B + "/results.json", JSON.stringify(res, null, 1)); console.log(JSON.stringify({ chromium: v, ms: sum, heapMB: res.heapAfterCreate10k_MB }, null, 1));
