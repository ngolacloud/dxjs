// Browser proof for @dxjs/terminal/screen (issue #91), under the strict CSP: colours
// with no inline style, keys as bytes, the size, a copy for a screen reader, a way out
// with the keyboard, and output that is never markup.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { start } from "./server.mjs";

test("the screen terminal under a strict CSP", async () => {
  const channel = process.env.DXJS_PW_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  const { server, port } = await start(0);
  try {
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    const problems = [];
    page.on("pageerror", (e) => problems.push(String(e)));
    await page.addInitScript(() => {
      window.__csp = [];
      document.addEventListener("securitypolicyviolation", (e) => window.__csp.push(e.violatedDirective));
    });
    await page.goto(`http://127.0.0.1:${port}/screen.html`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__dxready === true && window.sizes.length > 0, { timeout: 5000 });
    const write = async (s) => {
      await page.evaluate((x) => window.term.write(x), s);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    };
    const sent = () => page.evaluate(() => window.sent.splice(0).join(""));
    const grid = () => page.$$eval(".dx-screen-line", (els) => els.map((e) => e.textContent.trimEnd()));

    // The size of the element, in columns and rows, and again when it changes.
    const size = await page.evaluate(() => window.sizes.at(-1).split("x").map(Number));
    assert.ok(size[0] > 80 && size[0] < 140 && size[1] > 15 && size[1] < 30, `measured ${size}`);
    await page.evaluate(() => document.getElementById("app").classList.add("small"));
    await page.waitForFunction((c) => window.term.cols() < c, size[0]);
    assert.ok((await page.evaluate(() => window.term.cols())) < size[0] / 1.8);
    await page.evaluate(() => document.getElementById("app").classList.remove("small"));
    await page.waitForFunction((c) => window.term.cols() === c, size[0]);

    // Colours, and output that looks like markup.
    await write("\x1b[31mred\x1b[0m \x1b[38;2;1;2;3;48;5;17mtrue\x1b[0m \x1b[7minv\x1b[0m <img src=x onerror=window.__xss=1> 日本\r\n");
    const colour = (t, p) => page.locator(".dx-screen-line span", { hasText: t }).first().evaluate((el, q) => getComputedStyle(el)[q], p);
    assert.equal(await colour("red", "color"), "rgb(248, 113, 113)");
    assert.equal(await colour("true", "color"), "rgb(1, 2, 3)");
    assert.equal(await colour("true", "backgroundColor"), "rgb(0, 0, 95)");
    assert.equal(await colour("inv", "color"), await page.$eval(".dx-screen", (el) => getComputedStyle(el).backgroundColor));
    assert.equal(await page.$(".dx-screen img"), null);
    assert.equal(await page.evaluate(() => window.__xss), undefined);
    assert.ok((await grid())[0].endsWith("<img src=x onerror=window.__xss=1> 日本"));
    // A wide character takes two columns whatever font draws it.
    const widths = await page.$$eval(".dx-screen-line .is-wide", (els) => els.map((e) => e.getBoundingClientRect().width));
    const cell = await page.$eval(".dx-screen-ruler", (el) => el.getBoundingClientRect().width / 100);
    for (const w of widths) assert.ok(Math.abs(w - 2 * cell) < 0.1, `${w} for two cells of ${cell}`);

    // The keyboard: Tab, arrows and Ctrl+C go to the session; a paste is bracketed.
    await page.click(".dx-screen-grid");
    await page.keyboard.type("ls é");
    for (const k of ["Tab", "ArrowUp", "Control+c", "Shift+Tab", "Enter"]) await page.keyboard.press(k);
    assert.equal(await sent(), "ls é\t\x1b[A\x03\x1b[Z\r");
    await write("\x1b[?1h\x1b[?2004h");
    await page.keyboard.press("ArrowUp");
    await page.evaluate(() => {
      const data = new DataTransfer();
      data.setData("text/plain", "a\nb\x1b[201~");
      document.querySelector(".dx-screen-in").dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
    });
    assert.equal(await sent(), "\x1bOA\x1b[200~a\rb[201~\x1b[201~");
    // Text that no key event names: a composition, a dead key, the keyboard of a phone.
    await page.keyboard.insertText("ã");
    assert.equal(await sent(), "ã");

    // The way out, and it is written where everyone can read it.
    assert.match(await page.textContent(".dx-screen-hint"), /Ctrl\+Shift\+Enter/);
    assert.equal(await page.$eval(".dx-screen-in", (el) => document.getElementById(el.getAttribute("aria-describedby")).className), "dx-screen-hint");
    await page.keyboard.press("Control+Shift+Enter");
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement.id), "after");
    assert.equal(await sent(), "", "the way out is not sent");

    // The readable copy, and what is said: lines that are complete, each once.
    await page.waitForFunction(() => document.querySelector(".dx-screen-live").textContent.startsWith("red true inv"));
    await write("one\r\ntwo\r\npart");
    await page.waitForFunction(() => document.querySelector(".dx-screen-live").textContent.includes("two"));
    assert.equal(await page.textContent(".dx-screen-live"), "one\ntwo");
    assert.ok((await page.textContent(".dx-screen-copy")).endsWith("one\ntwo\npart"));
    await write("ial\r\n");
    await page.waitForFunction(() => document.querySelector(".dx-screen-live").textContent === "partial");

    // History scrolls, stays within its limit, and the elements go with the lines.
    await write(Array.from({ length: 3000 }, (_, i) => `n${i}`).join("\r\n"));
    const all = await grid();
    assert.equal(all.length, 1000 + (await page.evaluate(() => window.term.rows())));
    assert.equal(all.at(-1), "n2999");
    assert.equal(all[0], `n${3000 - all.length}`);
    const scroll = () => page.$eval(".dx-screen-grid", (el) => el.scrollHeight - el.clientHeight - el.scrollTop);
    assert.ok((await scroll()) < 2, "it follows the end");
    await page.click(".dx-screen-grid");
    await page.keyboard.press("Shift+PageUp");
    const up = await scroll();
    assert.ok(up > 100);
    await write("\r\nmore");
    assert.ok((await scroll()) > 100, "someone who is reading is not moved");
    // The alternate screen comes and goes.
    await write("\x1b[?1049h\x1b[H~ vi");
    assert.equal((await grid())[0], "~ vi");
    await write("\x1b[?1049l");
    assert.equal((await grid()).at(-1), "more");

    await page.evaluate(() => window.stop());
    assert.equal(await page.$(".dx-screen"), null);
    await write("after it is gone");
    assert.deepEqual(await page.evaluate(() => window.__csp), []);
    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    server.close();
  }
});
