// Browser proof for `appShell`'s full-width header shape, under the strict CSP.
//
// What a unit test in a synthetic DOM cannot see, and this can: whether the
// GRID actually places things. The assertions below read `getComputedStyle`, so
// they fail if `ui.css` did not load (style-src 'self'), if the grid areas are
// wrong, or if the shape silently fell back to the sidebar layout.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { start } from "./server.mjs";

test("appShell's full-width header lays out under strict CSP", async () => {
  const { server, port } = await start(0);
  const channel = process.env.DXJS_PW_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  try {
    const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
    const problems = [];
    page.on("pageerror", (e) => problems.push("pageerror:" + e));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) =>
        (window.__csp = window.__csp || []).push(e.violatedDirective + " " + e.blockedURI),
      );
    });

    await page.goto(`http://127.0.0.1:${port}/shell.html`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__dxready === true, { timeout: 5000 });

    // The brand is in the bar, and the bar is a child of the grid.
    assert.equal(await page.textContent(".dx-brand"), "Delonix UI");
    assert.ok(
      await page.$eval(".dx-top", (el) => el.parentElement.classList.contains("dx-shell")),
      "the top bar must be a direct child of the shell, or it cannot span the columns",
    );
    assert.equal(await page.$(".dx-side .dx-brand"), null, "the brand left the pane");
    assert.equal(await page.$(".dx-main"), null, "the full-width shape has no .dx-main wrapper");

    // THE LAYOUT ITSELF. The bar spans the full width and starts at the very
    // left — if the grid had not applied, it would start after the 232px pane.
    const box = (sel) => page.$eval(sel, (el) => el.getBoundingClientRect().toJSON());
    const [shell, bar, side, content, aside] = await Promise.all(
      [".dx-shell", ".dx-top", ".dx-side", ".dx-content", ".dx-aside"].map(box),
    );
    assert.equal(Math.round(bar.left), Math.round(shell.left), "the bar starts at the shell's left edge");
    assert.equal(Math.round(bar.width), Math.round(shell.width), "the bar spans the whole shell");
    assert.ok(side.top >= bar.bottom - 1, "the navigation pane sits BELOW the bar, not beside it");
    assert.ok(content.left >= side.right - 1, "the content is to the right of the pane");
    assert.ok(aside.left >= content.right - 1, "the details pane is the third column");
    assert.ok(aside.width > 100, `the details pane has a real width (got ${aside.width})`);

    // Which is the grid, from the linked stylesheet — not an inline style the
    // policy would have refused.
    assert.equal(
      await page.$eval(".dx-shell", (el) => getComputedStyle(el).display),
      "grid",
      "the shell is laid out by ui.css",
    );
    assert.equal(
      await page.$eval(".dx-shell", (el) => el.getAttribute("style")),
      null,
      "nothing sets an inline style",
    );

    // Both new slots rendered, at the two ends of the bar.
    const state = await box("#state");
    const help = await box("#help");
    const user = await page.$eval(".dx-user", (el) => el.getBoundingClientRect().toJSON());
    assert.ok(state.left < help.left, "topbar content is at the left end");
    assert.ok(help.left < user.left, "headerActions sit before the user block");
    assert.equal(await page.textContent("#detail"), "Detalhes");

    // The grouped navigation still works in this shape — the rendering is
    // shared between the two, and a fold is still a <details>.
    assert.equal((await page.$$(".dx-nav-item")).length, 5, "five nav items");
    const definicoes = page.locator('.dx-nav-item:has-text("Definições")');
    assert.equal(await definicoes.isVisible(), false, "the folded group starts closed");
    await page.click('summary:has-text("Governação")');
    assert.equal(await definicoes.isVisible(), true, "clicking the summary unfolds it");

    // And the drawer still collapses: below 860px the three columns become one.
    await page.setViewportSize({ width: 700, height: 900 });
    const narrow = await box(".dx-content");
    const narrowAside = await box(".dx-aside");
    assert.ok(
      narrowAside.top >= narrow.bottom - 1,
      "on a narrow screen the details pane moves below the content, not beside it",
    );

    const csp = await page.evaluate(() => window.__csp || []);
    assert.deepEqual(csp, [], `CSP violations: ${JSON.stringify(csp)}`);
    assert.deepEqual(problems, [], `page errors: ${JSON.stringify(problems)}`);

    // --- The two-column branch, which is a SEPARATE CSS rule ----------------
    // `.is-header-full` and `.is-header-full.has-aside` carry their own grid
    // areas. A mutant planted in the first survived every assertion above,
    // because this page had only ever loaded the second. Both are loaded now.
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(`http://127.0.0.1:${port}/shell.html?noaside`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__dxready === true, { timeout: 5000 });
    assert.equal(await page.$(".dx-aside"), null, "no details pane was asked for");
    assert.ok(
      !(await page.$eval(".dx-shell", (el) => el.classList.contains("has-aside"))),
      "and the shell does not claim one",
    );
    const [shell2, bar2, side2, content2] = await Promise.all(
      [".dx-shell", ".dx-top", ".dx-side", ".dx-content"].map(box),
    );
    assert.equal(Math.round(bar2.left), Math.round(shell2.left), "two columns: the bar starts at the left edge");
    assert.equal(Math.round(bar2.width), Math.round(shell2.width), "two columns: the bar spans the shell");
    assert.ok(side2.top >= bar2.bottom - 1, "two columns: the pane is below the bar");
    assert.ok(content2.left >= side2.right - 1, "two columns: the content is right of the pane");
    // And the content takes the width the third column used to: the grid really
    // changed, rather than leaving a gap where the pane was.
    assert.ok(
      content2.right >= shell2.right - 1,
      `two columns: the content reaches the right edge (got ${content2.right} of ${shell2.right})`,
    );

    const csp2 = await page.evaluate(() => window.__csp || []);
    assert.deepEqual(csp2, [], `CSP violations (two columns): ${JSON.stringify(csp2)}`);
    assert.deepEqual(problems, [], `page errors: ${JSON.stringify(problems)}`);
  } finally {
    await browser.close();
    server.close();
  }
});
