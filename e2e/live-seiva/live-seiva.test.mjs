// LIVE integration proof: run the real Seiva `admin-e2e` backend, serve the dxjs
// seiva-console from a same-origin proxy, drive it in Chrome, enter the real
// bearer, and assert the console renders the server's authorized `accounts`
// resource from the live /admin/registry.json + /admin/openapi.json — under a strict
// CSP, with zero violations.
//
// A second test drives `disks`, a facade under a parent with the five verbs (Seiva ADR
// 0065): list, create, edit, clear and delete, against the real routes.
//
// Local/on-demand (NOT CI): needs the compiled Seiva binary at
// ../../../seiva/target/debug/admin-e2e, or where SEIVA_ADMIN_E2E says, and
// `node e2e/live-seiva/build.mjs`. DXJS_PW_CHANNEL=chrome uses the system Chrome, and
// DXJS_PW_EXECUTABLE the browser at a path.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { start } from "./proxy.mjs";

const BIN = process.env.SEIVA_ADMIN_E2E ?? new URL("../../../seiva/target/debug/admin-e2e", import.meta.url).pathname;
const BACKEND_ADDR = "127.0.0.1:8137";
const BACKEND = `http://${BACKEND_ADDR}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Starts the backend and the proxy, opens the console, and checks what the CSP saw. */
async function withConsole(t, run) {
  if (!existsSync(BIN)) {
    t.skip(`Seiva admin-e2e binary not found at ${BIN} (build it: cargo build -p admin-e2e)`);
    return;
  }
  // The browser first: it is what may be missing, and a server left behind by a failed
  // launch would hold the test runner open.
  const channel = process.env.DXJS_PW_CHANNEL;
  const executablePath = process.env.DXJS_PW_EXECUTABLE;
  const browser = await chromium.launch({
    headless: true,
    ...(channel ? { channel } : {}),
    ...(executablePath ? { executablePath } : {}),
  });
  const srv = spawn(BIN, { env: { ...process.env, ADMIN_E2E_ADDR: BACKEND_ADDR }, stdio: "ignore" });
  const gone = new Promise((r) => srv.once("exit", r));
  const proxy = await start(BACKEND, 0);
  try {
    let up = false;
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(`${BACKEND}/admin`)).ok) { up = true; break; }
      } catch { /* not yet */ }
      await sleep(250);
    }
    assert.ok(up, "admin-e2e backend came up");

    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        (window.__csp = window.__csp || []).push(e.violatedDirective);
      });
    });
    await page.goto(`http://127.0.0.1:${proxy.port}/`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => window.__dxready === true, { timeout: 5000 });
    await run(page);
    assert.deepEqual(await page.evaluate(() => window.__csp || []), [], "CSP violations");
    assert.deepEqual(errors, [], "page errors");
  } finally {
    await browser.close();
    proxy.close();
    srv.kill("SIGTERM");
    await gone; // the next test uses the same port
  }
}

test("dxjs seiva-console renders a REAL Seiva backend under strict CSP", (t) =>
  withConsole(t, async (page) => {
    // Anonymous (no token): the server-filtered registry returns nothing.
    await page.waitForFunction(() => /no resources/i.test(document.getElementById("intro")?.textContent || ""), { timeout: 5000 });

    // Enter the real bearer → the console reloads and the authorized resource appears.
    await page.fill("#token", "clerk-token");
    await page.locator("#token").blur();
    await page.waitForSelector(".res h2", { timeout: 8000 });
    assert.match(await page.textContent(".res h2"), /accounts/i);

    // accounts has no GET list → operation forms, each with the fields of its body.
    const form = page.locator("form.op", { hasText: "/v1/accounts/create_user" });
    assert.equal(await form.locator(".sig .m").textContent(), "POST");
    assert.ok(await form.locator('[data-k="username"]').count(), "the form asks for the fields");
  }));

test("a facade under a parent: list, create, edit, clear and delete on the real routes", (t) =>
  withConsole(t, async (page) => {
    page.on("dialog", (d) => d.accept());
    const sent = [];
    page.on("response", (r) => {
      const { pathname } = new URL(r.url());
      if (pathname.startsWith("/v1/")) sent.push([r.request().method(), pathname, r.status(), JSON.parse(r.request().postData() ?? "null")]);
    });
    const last = (method) => sent.filter(([m]) => m === method).at(-1);
    const said = (text) => page.locator(".rowmsg", { hasText: text }).waitFor({ timeout: 5000 });

    await page.fill("#token", "ops-token");
    await page.locator("#token").blur();
    await said("fill in project");
    assert.deepEqual(sent, [], "nothing is asked before the project is known");

    await page.fill('[data-parent="project"]', "p/1 ç");
    await page.locator('[data-parent="project"]').blur();
    await said("no records yet");
    const path = "/v1/projects/p%2F1%20%C3%A7/disks";
    assert.deepEqual(last("GET").slice(0, 3), ["GET", path, 200]);

    const name = 'say "hi" <b>';
    await page.fill('form.create [data-k="name"]', name);
    await page.fill('form.create [data-k="gib"]', "20");
    await page.click("form.create button");
    const row = page.locator("tbody tr", { hasText: name });
    await row.waitFor({ timeout: 5000 });
    assert.deepEqual(last("POST"), ["POST", path, 201, { name, gib: 20 }]);

    const edit = async (change) => {
      await page.click("[data-edit]");
      await change();
      await page.click("[data-save]");
      await page.locator("[data-edit]").waitFor({ timeout: 5000 });
      const [, url, status, body] = last("PATCH");
      assert.deepEqual([url, status], [`${path}/1`, 200]);
      return body;
    };
    const cells = () => page.locator("tbody td").allTextContents().then((all) => all.slice(0, 5));
    assert.deepEqual(
      await edit(async () => {
        assert.equal(await page.inputValue('form.edit [data-k="name"]'), name);
        await page.fill('form.edit [data-k="quota"]', "5");
        await page.fill('form.edit [data-k="note"]', "123");
      }),
      { name, quota: 5, note: "123" },
    );
    assert.deepEqual(await cells(), ["1", name, "20", "5", "123"]);
    assert.deepEqual(await edit(() => page.check('form.edit [data-clear="quota"]')), { name, quota: null });
    assert.deepEqual(await cells(), ["1", name, "20", "", "123"]);

    await page.click("[data-delete]");
    await said("deleted");
    assert.deepEqual(last("DELETE").slice(0, 3), ["DELETE", `${path}/1`, 204]);
    assert.equal(await row.count(), 0);
  }));
