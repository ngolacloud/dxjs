// The real proof of dxjs HMR with signal preservation, under a STRICT CSP.
//
// Boots @dxjs/dev against a throwaway counter module, drives it in a headless
// browser, edits the module's <h1> on disk, and asserts the heading re-renders
// WITHOUT a full reload while the counter signal survives (stays at 2, not 0) —
// and that zero CSP violations and zero page errors occurred.
//
// Run: node --conditions=development --test e2e/hmr/hmr.test.mjs
// Requires Playwright (bundled Chromium is fine — no system Chrome needed).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdir, writeFile, rm } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { createDevServer } from "../../packages/dev/src/server.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
// Inside the repo so the dev server's /@fs guard admits it (it rejects paths
// outside the monorepo root).
const WORK = join(HERE, ".work");

const COUNTER = (heading) => `import { signal } from "@dxjs/core";
import { html, render } from "@dxjs/dom";

const hot = (import.meta).hot;
const store = (hot?.data ?? {});
const host = document.getElementById("app");
const count = (store.count ??= signal(0));
store.dispose?.();
const view = () => html\`
  <main class="counter">
    <h1>${heading}</h1>
    <button id="inc" @click=\${() => count((c) => c + 1)}>count = \${() => count()}</button>
  </main>
\`;
store.dispose = render(view(), host);
window.__dxready = true;
hot?.accept();
`;

const CSS = ".counter { margin: 2rem; } #inc { padding: .5rem 1rem; }";

test("dxjs HMR preserves signal state across an edit, under a strict CSP", async () => {
  await rm(WORK, { recursive: true, force: true });
  await mkdir(WORK, { recursive: true });
  const entry = join(WORK, "counter.ts");
  await writeFile(entry, COUNTER("HMR BEFORE"));
  await writeFile(join(WORK, "counter.css"), CSS);

  const server = createDevServer({ entry, root: WORK, css: ["counter.css"], port: 0, title: "hmr" });
  const port = await server.listen();

  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        (window.__csp = window.__csp || []).push(e.violatedDirective + " " + e.blockedURI);
      });
    });

    // Not "networkidle": the HMR long-poll holds a connection open, so the
    // network is never idle. Wait for the module graph to boot instead.
    await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => window.__dxready === true, { timeout: 10000 });

    // Baseline: the markup rendered and reacts to clicks.
    assert.equal(await page.textContent("h1"), "HMR BEFORE");
    assert.equal(await page.textContent("#inc"), "count = 0");
    await page.click("#inc");
    await page.click("#inc");
    assert.equal(await page.textContent("#inc"), "count = 2");

    // A sentinel a full reload would wipe (reload re-runs the page from scratch).
    await page.evaluate(() => (window.__sentinel = "KEEP"));

    // Edit the component's markup on disk → the dev server should hot-swap it.
    await writeFile(entry, COUNTER("HMR AFTER"));

    // The heading updates (proves re-render happened)…
    await page.waitForFunction(() => document.querySelector("h1")?.textContent === "HMR AFTER", {
      timeout: 8000,
    });

    // …and the signal SURVIVED: the counter is still 2, not reset to 0.
    assert.equal(await page.textContent("#inc"), "count = 2", "signal must survive the module swap");
    // …and it was NOT a full reload: the sentinel is intact.
    assert.equal(await page.evaluate(() => window.__sentinel), "KEEP", "must not be a full reload");

    // The signal still reacts after the swap (new handler wired to same signal).
    await page.click("#inc");
    assert.equal(await page.textContent("#inc"), "count = 3", "signal must stay reactive after HMR");

    // Strict CSP held: no violations, no page errors.
    const csp = await page.evaluate(() => window.__csp || []);
    assert.deepEqual(csp, [], `CSP violations: ${JSON.stringify(csp)}`);
    assert.deepEqual(pageErrors, [], `page errors: ${JSON.stringify(pageErrors)}`);
  } finally {
    await browser.close();
    await server.close();
    await rm(WORK, { recursive: true, force: true });
  }
});

// A module with no hot boundary: an edit can only be applied by a full reload.
const PLAIN = (heading) => `const host = document.getElementById("app");
const h = document.createElement("h1");
h.textContent = ${JSON.stringify(heading)};
host.replaceChildren(h);
window.__dxready = true;
`;

async function boot(entrySource) {
  await rm(WORK, { recursive: true, force: true });
  await mkdir(WORK, { recursive: true });
  const entry = join(WORK, "app.ts");
  await writeFile(entry, entrySource);
  const server = createDevServer({ entry, root: WORK, port: 0, title: "hmr" });
  const port = await server.listen();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const logs = [];
  page.on("console", (m) => logs.push(m.type() + " " + m.text()));
  const close = async () => {
    await browser.close();
    await server.close();
    await rm(WORK, { recursive: true, force: true });
  };
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__dxready === true, { timeout: 10000 });
  return { entry, page, logs, close };
}

test("F27: an edit to a module without accept() reloads the page ONCE, not in a loop", async () => {
  const { entry, page, close } = await boot(PLAIN("BEFORE"));
  try {
    let loads = 0;
    page.on("load", () => loads++);
    await writeFile(entry, PLAIN("AFTER"));
    await page.waitForFunction(() => document.querySelector("h1")?.textContent === "AFTER", { timeout: 8000 });
    // Before the fix the reloaded page polled from 0, was handed the same update,
    // reloaded again, and so on until the server restarted. Give it time to loop.
    await new Promise((r) => setTimeout(r, 3000));
    assert.equal(loads, 1, `the page loaded ${loads} times after one edit`);
  } finally {
    await close();
  }
});

test("F29: a hot update that fails says so, and the next good save still applies", async () => {
  const { entry, page, logs, close } = await boot(COUNTER("GOOD 1"));
  try {
    await writeFile(entry, COUNTER("BROKEN") + "\nconst = ;\n");
    await page.waitForFunction(() => true);
    const deadline = Date.now() + 8000;
    while (!logs.some((l) => /hot update failed/.test(l)) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.ok(
      logs.some((l) => l.startsWith("error") && /hot update failed/.test(l) && /app\.ts/.test(l)),
      `no error logged for the failed update: ${JSON.stringify(logs)}`,
    );
    assert.equal(await page.textContent("h1"), "GOOD 1", "the old code keeps running");
    await writeFile(entry, COUNTER("GOOD 2"));
    await page.waitForFunction(() => document.querySelector("h1")?.textContent === "GOOD 2", { timeout: 8000 });
  } finally {
    await close();
  }
});
