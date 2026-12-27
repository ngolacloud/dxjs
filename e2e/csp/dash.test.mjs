// Browser proof for @dxjs/ui: the styled admin dashboard renders under the strict
// CSP (style-src 'self' via the same-origin dash.css), the data table sorts and
// paginates, and there are ZERO CSP violations / page errors.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { start } from "./server.mjs";
import { readFileSync } from "node:fs";
import { scopeCss } from "../../scripts/scope-css.mjs";

test("dxjs/ui dashboard renders & the table works under strict CSP", async () => {
  const { server, port } = await start(0);
  const channel = process.env.DXJS_PW_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const problems = [];
    page.on("pageerror", (e) => problems.push("pageerror:" + e));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) =>
        (window.__csp = window.__csp || []).push(e.violatedDirective + " " + e.blockedURI),
      );
    });

    await page.goto(`http://127.0.0.1:${port}/dash.html`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__dxready === true, { timeout: 5000 });

    // Shell + KPI tiles + table rendered.
    assert.equal(await page.textContent(".dx-brand"), "TalentPros");
    assert.equal((await page.$$(".dx-stat")).length, 8, "eight KPI tiles");
    assert.equal((await page.$$("tbody tr")).length, 8, "first page shows pageSize rows");

    // Two Chart.js charts rendered and actually painted (non-blank canvases).
    const painted = await page.evaluate(() =>
      [...document.querySelectorAll("canvas.dx-chart")].map((c) => {
        const ctx = c.getContext("2d");
        if (!c.width || !c.height) return 0;
        const d = ctx.getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 3; i < d.length; i += 4) if (d[i] !== 0) n++;
        return n;
      }),
    );
    assert.equal(painted.length, 2, "two dashboard charts");
    assert.ok(painted.every((n) => n > 500), `both charts painted (got ${painted})`);

    // Grouped navigation: nine items as before, now under three labelled groups.
    assert.equal((await page.$$(".dx-nav-item")).length, 9, "nine nav items");
    assert.deepEqual(
      await page.$$eval(".dx-nav-group", (els) => els.map((e) => e.textContent.trim())),
      ["Customers", "Operations", "Admin"],
      "three group labels, in the order the caller gave",
    );
    // The heading is styled by the linked stylesheet, not by an inline style the
    // policy would refuse.
    assert.equal(
      await page.$eval(".dx-nav-group", (el) => getComputedStyle(el).textTransform),
      "uppercase",
      "the group heading is styled by ui.css",
    );
    // A folded group hides its items until the summary is clicked. This is
    // `<details>`: no script of ours runs, and nothing is blocked.
    const settings = page.locator('.dx-nav-item:has-text("Settings")');
    assert.equal(await settings.isVisible(), false, "the folded group starts closed");
    await page.click('summary:has-text("Admin")');
    assert.equal(await settings.isVisible(), true, "clicking the summary unfolds the group");

    // The stylesheet actually applied (dark sidebar) — proves style-src 'self' loaded dash.css.
    const sideBg = await page.$eval(".dx-side", (el) => getComputedStyle(el).backgroundColor);
    assert.notEqual(sideBg, "rgba(0, 0, 0, 0)", "sidebar is styled by the linked stylesheet");

    // Pagination.
    await page.click("text=Next ›");
    assert.ok((await page.textContent(".dx-tbl-foot")).includes("of 23"));

    // Sort by MRR → the visible column becomes monotonic.
    await page.click("th.is-sortable >> text=MRR");
    const mrr = await page.$$eval("tbody tr", (trs) =>
      trs.map((tr) => Number(tr.children[2].textContent.replace("$", ""))),
    );
    const asc = mrr.every((v, i) => i === 0 || mrr[i - 1] <= v);
    const desc = mrr.every((v, i) => i === 0 || mrr[i - 1] >= v);
    assert.ok(asc || desc, `sorted MRR must be monotonic, got ${mrr}`);

    const csp = await page.evaluate(() => window.__csp || []);
    assert.deepEqual(csp, [], `CSP violations: ${JSON.stringify(csp)}`);
    assert.deepEqual(problems, [], `page errors: ${JSON.stringify(problems)}`);
  } finally {
    await browser.close();
    server.close();
  }
});

// Issue #86, ADR 0034: the kit inside `.dxjs-root`, on a page of an application that
// has its own `.dx-btn`. Neither side changes the other.
const KIT = scopeCss(readFileSync(new URL("../../packages/ui/ui.css", import.meta.url), "utf8"));
const names = [...new Set([...KIT.matchAll(/\.(dx-[\w-]+)/g)].map((m) => m[1]))].filter((n) => !n.startsWith("dx-chart"));
const HOST = `
  body { margin: 0; }
  :root { --dx-accent: #8a0c12; --dx-radius: 2px; --dx-space-4: 99px; }
  ${names.map((n) => "." + n).join(", ")} { background: rgb(138, 12, 18); border-radius: 2px; padding: 31px; text-decoration: underline; text-shadow: 0 0 3px red; }
  .dx-icon { width: 40px; height: 40px; fill: red; stroke-width: 3; }
  .page .dx-btn.dx-btn, .dx-card.dx-card.dx-card { opacity: .3; float: left; }
  .dx-btn::before, .dx-card::after { content: "host"; }
  @keyframes dx-fade { from { left: 0; } }
`;
// What icon() draws: its size and its paint are attributes, which any rule beats.
const ICON = `<svg class="dx-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h9"></path></svg>`;
const HOST_HTML = `<main class="page"><button class="dx-btn is-primary">b</button><div class="dx-card"><b class="dx-badge">c</b></div><input class="dx-input"></main>`;

/** The computed style of every element of `root`, with its ::before and ::after. */
const styles = (root) =>
  [...document.querySelector(root).querySelectorAll("*")].flatMap((el) =>
    ["", "::before", "::after"].map((pseudo) => {
      const s = getComputedStyle(el, pseudo || undefined);
      const all = {};
      for (const p of s) if (!p.startsWith("--") && p !== "animation-name") all[p] = s.getPropertyValue(p);
      return [`${el.tagName}.${el.getAttribute("class") ?? ""}${pseudo}`, all];
    }),
  );

function differences(a, b) {
  assert.equal(a.length, b.length, "the same elements");
  const out = [];
  a.forEach(([name, s], i) => {
    for (const p in s) if (s[p] !== b[i][1][p]) out.push(`${name} ${p}: ${s[p]} → ${b[i][1][p]}`);
  });
  return out;
}

test("ui.scoped.css: the kit and an application with the same class names do not touch each other", async () => {
  const channel = process.env.DXJS_PW_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  const { server, port } = await start(0);
  const open = async (dash, root, host) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
    if (dash !== undefined) await page.route("**/dash.css", (r) => r.fulfill({ contentType: "text/css", body: dash }));
    await page.route("**/dash.html", async (r) => {
      const res = await r.fetch();
      const body = (await res.text()).replace('<div id="app">', `${host ? HOST_HTML : ""}<div id="app" class="${root}">`);
      await r.fulfill({ response: res, body });
    });
    await page.goto(`http://127.0.0.1:${port}/dash.html`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__dxready === true, { timeout: 5000 });
    await page.evaluate((svg) => {
      document.querySelector("#app .dx-content").insertAdjacentHTML("beforeend", `${svg}<button class="dx-btn"><span class="dx-btn-ico">${svg}</span></button><p class="dx-kb-card" draggable="true">k</p>`);
    }, ICON);
    return page;
  };
  try {
    const alone = await (await open(undefined, "", false)).evaluate(styles, "#app");
    const together = await open(`${KIT}\n${HOST}`, "dxjs-root", true);
    assert.ok(alone.length > 500, "the dashboard was read");
    // The page is taller by the application's part; nothing in the kit measures that.
    assert.deepEqual(differences(alone, await together.evaluate(styles, "#app")).slice(0, 20), [], "the kit looks as it does alone");

    const before = await (await open(HOST, "", true)).evaluate(styles, ".page");
    assert.deepEqual(differences(before, await together.evaluate(styles, ".page")), [], "the application looks as it did");
    assert.equal(before[0][1]["background-color"], "rgb(138, 12, 18)", "and it has a look of its own");

    // An application re-points a token on the root, as it does on :root.
    await together.evaluate(() => {
      const css = new CSSStyleSheet();
      css.replaceSync(".dxjs-root { --dx-panel: rgb(1, 2, 3); }");
      document.adoptedStyleSheets = [css];
    });
    assert.equal(await together.$eval("#app .dx-card", (el) => getComputedStyle(el).backgroundColor), "rgb(1, 2, 3)");
  } finally {
    await browser.close();
    server.close();
  }
});
