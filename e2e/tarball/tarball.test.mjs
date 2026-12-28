// The artefact proof: what a consumer gets from the release tarballs, with the
// monorepo out of the picture.
//
// `e2e/consumer` typechecks against the workspace, whose `node_modules/@dxjs/*`
// are symlinks back into `packages/`. That proves the `.d.ts` files, not the
// tarballs: a file missing from `files`, an export path that points nowhere, or a
// dependency that only resolves inside the workspace would all pass it. This test
// packs every package with `scripts/pack.mjs`, the way a release does (ADR 0036), serves
// the tarballs from a local address in the place of the GitHub Release, installs them
// into a fresh directory OUTSIDE the repository, and proves:
//
//   1. every @dxjs/* package comes from its own tarball (same integrity), and
//      none from a registry: `@dxjs` on npmjs.com belongs to someone else, so the
//      install runs with the `@dxjs` scope pointed at an address that refuses;
//   2. each path the `exports` map promises exists in the installed package;
//   3. a bare `import "@dxjs/x"` under Node's default conditions lands on `dist/`;
//   4. a strict TypeScript consumer typechecks against the installed `.d.ts`;
//   5. an app bundled from the installed packages runs in Chromium under a strict
//      CSP, and every module in the bundle comes from that directory.
//
// And that one package installs on its own (#84): its siblings come from the same
// release, never from a registry, for each value of npm's `allow-remote`.
//
// Run: npm run test:tarball   (builds first; needs Playwright's Chromium)
// Keep the scratch directory for inspection: DXJS_KEEP_WORK=1
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname, sep } from "node:path";
import { pack, withUrls } from "../../scripts/pack.mjs";

const ROOT = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const NPM = process.platform === "win32" ? "npm.cmd" : "npm";
// An address nothing listens on: a request for an @dxjs package from a registry
// fails at once instead of reaching npmjs.com.
const DEAD_REGISTRY = "http://127.0.0.1:9/";
const NPMRC = `@dxjs:registry=${DEAD_REGISTRY}\nfetch-retries=0\naudit=false\nfund=false\n`;
const CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

const workspaceNames = readdirSync(join(ROOT, "packages"))
  .filter((d) => existsSync(join(ROOT, "packages", d, "package.json")))
  .map((d) => JSON.parse(readFileSync(join(ROOT, "packages", d, "package.json"), "utf8")).name)
  .sort();

let work; // scratch dir under the OS temp dir, never inside the repo
let app; // the consumer project
let packed; // npm pack --json output: [{ name, version, filename, integrity }]
let release; // the server that stands for the GitHub Release
let base; // its address

/** Run npm without blocking: the server it installs from is in this process. */
const npm = (args, cwd) =>
  new Promise((done) => execFile(NPM, args, { cwd, encoding: "utf8" }, (e, stdout, stderr) => done({ status: e ? (e.code ?? 1) : 0, out: stdout + stderr })));

/** A project with nothing in it but the `.npmrc` line of the README. `allowRemote` is
 *  npm's setting for packages that come from a URL: `none` by default since npm 12. */
async function installOnly(dir, names, allowRemote = "all") {
  const cwd = join(work, dir);
  mkdirSync(cwd);
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: dir, private: true, type: "module" }, null, 2));
  writeFileSync(join(cwd, ".npmrc"), `${NPMRC}allow-remote=${allowRemote}\n`);
  // --loglevel=error on the command line: under `npm run -s` the parent exports
  // npm_config_loglevel=silent, the child inherits it, and the error a test reads is
  // never printed.
  const urls = names.map((n) => `${base}/${packed.find((p) => p.name === n).filename}`);
  return { cwd, ...(await npm(["install", "--loglevel=error", ...urls], cwd)) };
}

/** The @dxjs packages in a project, wherever they are in the tree. */
const installed = (cwd) => Object.entries(JSON.parse(readFileSync(join(cwd, "package-lock.json"), "utf8")).packages).filter(([path]) => path.includes("node_modules/@dxjs/"));

before(async () => {
  assert.ok(
    existsSync(join(ROOT, "packages/core/dist/index.js")),
    "packages are not built: run `node scripts/build.mjs` first (npm run test:tarball does)",
  );
  work = mkdtempSync(join(tmpdir(), "dxjs-tarball-"));
  assert.ok(!work.startsWith(ROOT + sep), "the consumer must live outside the repository");
  const tgz = join(work, "tgz");
  mkdirSync(tgz);
  release = createServer((req, res) => {
    const file = join(tgz, req.url);
    const ok = file.startsWith(tgz + sep) && existsSync(file);
    res.writeHead(ok ? 200 : 404);
    res.end(ok ? readFileSync(file) : "not found");
  });
  await new Promise((r) => release.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${release.address().port}`;
  packed = pack(tgz, base);

  const r = await installOnly("app", packed.map((p) => p.name));
  assert.equal(r.status, 0, r.out);
  app = r.cwd;
});

after(() => {
  release?.close();
  if (!work) return;
  if (process.env.DXJS_KEEP_WORK) console.log(`kept: ${work}`);
  else rmSync(work, { recursive: true, force: true });
});

test("every package installs from its own tarball, none from a registry", () => {
  assert.deepEqual(packed.map((p) => p.name).sort(), workspaceNames, "npm pack must produce one tarball per workspace package");
  const lock = JSON.parse(readFileSync(join(app, "package-lock.json"), "utf8"));
  for (const p of packed) {
    const dir = join(app, "node_modules", p.name);
    assert.ok(lstatSync(dir).isDirectory() && !lstatSync(dir).isSymbolicLink(), `${p.name} must be a real directory, not a link into the repo`);
    const entry = lock.packages[`node_modules/${p.name}`];
    assert.ok(entry, `${p.name} missing from the consumer's lockfile`);
    assert.equal(entry.resolved, `${base}/${p.filename}`, `${p.name} resolved from ${entry.resolved}, not from its tarball`);
    assert.equal(entry.integrity, p.integrity, `${p.name}: installed integrity differs from the packed tarball`);
    assert.equal(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")).version, p.version);
  }
});

test("every path the exports map promises is in the installed package", () => {
  const missing = [];
  for (const p of packed) {
    const dir = join(app, "node_modules", p.name);
    const pj = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const targets = new Set([pj.main, pj.types].filter(Boolean));
    for (const entry of Object.values(pj.exports ?? {})) {
      for (const t of typeof entry === "string" ? [entry] : Object.values(entry)) targets.add(t);
    }
    for (const t of targets) if (!existsSync(join(dir, t))) missing.push(`${p.name} → ${t}`);
  }
  assert.deepEqual(missing, [], "exports point at files the tarball does not carry");
});

test("a bare import under Node's default conditions lands on dist/, and the Node-side packages load", () => {
  const nodeSide = ["@dxjs/core", "@dxjs/transport", "@dxjs/query", "@dxjs/forms", "@dxjs/openapi", "@dxjs/proto", "@dxjs/soap", "@dxjs/seiva", "@dxjs/server", "@dxjs/edge"];
  const script = `
    const names = ${JSON.stringify(packed.map((p) => p.name))};
    const out = { resolved: {}, loaded: {} };
    for (const n of names) out.resolved[n] = import.meta.resolve(n);
    for (const n of ${JSON.stringify(nodeSide)}) out.loaded[n] = Object.keys(await import(n)).length;
    console.log(JSON.stringify(out));`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", script], { cwd: app, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(r.stdout);
  for (const [name, url] of Object.entries(out.resolved)) {
    const path = new URL(url).pathname;
    assert.ok(path.startsWith(join(app, "node_modules", name, "dist") + "/"), `${name} resolved to ${path}`);
  }
  for (const [name, count] of Object.entries(out.loaded)) assert.ok(count > 0, `${name} loaded with no exports`);
});

test("the installed dxcontract bin generates the same file as the repository (ADR 0028)", () => {
  const bin = join(app, "node_modules", ".bin", "dxcontract");
  assert.ok(existsSync(bin), "npm linked the dxcontract bin");
  const spec = join(ROOT, "packages/openapi/test/contract/openapi.json");
  const out = join(work, "api.gen.ts");
  const run = (mode) => spawnSync(bin, [mode, spec, out], { cwd: app, encoding: "utf8" });
  let r = run("sync");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(readFileSync(out, "utf8"), readFileSync(join(ROOT, "packages/openapi/test/contract/api.gen.ts"), "utf8"));
  r = run("check");
  assert.equal(r.status, 0, r.stderr);
  writeFileSync(out, "// stale\n");
  assert.equal(run("check").status, 1, "check fails on a stale file");
});

test("a strict TypeScript consumer typechecks against the installed .d.ts", () => {
  copyFileSync(join(ROOT, "e2e/consumer/index.ts"), join(app, "index.ts"));
  const tsconfig = JSON.parse(readFileSync(join(ROOT, "e2e/consumer/tsconfig.json"), "utf8"));
  writeFileSync(join(app, "tsconfig.json"), JSON.stringify(tsconfig, null, 2));
  const r = spawnSync(process.execPath, [join(ROOT, "node_modules/typescript/bin/tsc"), "-p", join(app, "tsconfig.json"), "--listFilesOnly"], { cwd: app, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const dxFiles = r.stdout.split("\n").filter((f) => f.includes("@dxjs/"));
  assert.ok(dxFiles.length > 0, "no @dxjs declaration was read");
  const foreign = dxFiles.filter((f) => !f.startsWith(join(app, "node_modules") + "/"));
  assert.deepEqual(foreign, [], "declarations read from outside the consumer");
  const tc = spawnSync(process.execPath, [join(ROOT, "node_modules/typescript/bin/tsc"), "-p", join(app, "tsconfig.json")], { cwd: app, encoding: "utf8" });
  assert.equal(tc.status, 0, tc.stdout + tc.stderr);
});

test("an app bundled from the installed packages runs under a strict CSP in Chromium", async () => {
  const www = join(app, "www");
  mkdirSync(www);
  writeFileSync(
    join(app, "main.ts"),
    `import { signal } from "@dxjs/core";
import { html } from "@dxjs/dom";
import { component, mount } from "@dxjs/component";
import { statGrid } from "@dxjs/ui";
const App = component(() => {
  const n = signal(0);
  const evil = '<img src=x onerror="window.__xss=1">';
  return html\`<button id="inc" @click=\${() => n.update((x) => x + 1)}>n = \${() => n()}</button>
    <p id="danger">\${evil}</p>\${statGrid([{ label: "Luanda", value: () => String(n()) }])}\`;
});
mount(App, document.getElementById("app")!, {});
(window as any).__dxready = true;
`,
  );
  const esbuild = await import(join(ROOT, "node_modules/esbuild/lib/main.js"));
  const res = await esbuild.build({
    absWorkingDir: app,
    entryPoints: ["main.ts"],
    bundle: true,
    format: "esm",
    platform: "browser",
    outfile: join(www, "app.js"),
    metafile: true,
    logLevel: "silent",
  });
  const inputs = Object.keys(res.metafile.inputs);
  const dx = inputs.filter((f) => f.includes("@dxjs/"));
  assert.ok(dx.length > 0, "nothing from @dxjs/* was bundled");
  const foreign = inputs.filter((f) => f !== "main.ts" && !f.startsWith("node_modules/"));
  assert.deepEqual(foreign, [], "bundle pulled modules from outside the consumer directory");
  assert.ok(dx.every((f) => f.includes("/dist/")), "bundle took sources instead of dist/");

  writeFileSync(join(www, "index.html"), `<!doctype html><meta charset="utf-8"><title>dxjs tarball</title><div id="app"></div><script type="module" src="/app.js"></script>`);
  const server = createServer((req, res) => {
    const path = req.url === "/" ? "/index.html" : String(req.url).split("?")[0];
    const file = join(www, path);
    const ok = file.startsWith(www + "/") && existsSync(file);
    res.writeHead(ok ? 200 : 404, {
      "content-type": { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" }[extname(path)] ?? "application/octet-stream",
      "content-security-policy": CSP,
    });
    res.end(ok ? readFileSync(file) : "not found");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { chromium } = await import("playwright");
  const channel = process.env.DXJS_PW_CHANNEL;
  const browser = await chromium.launch({ headless: true, ...(channel ? { channel } : {}) });
  try {
    const page = await browser.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e)));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (e) => {
        (window.__csp = window.__csp || []).push(e.violatedDirective + " " + e.blockedURI);
      });
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__dxready === true, null, { timeout: 5000 });
    assert.equal(await page.textContent("#inc"), "n = 0");
    await page.click("#inc");
    await page.click("#inc");
    assert.equal(await page.textContent("#inc"), "n = 2");
    assert.ok(((await page.textContent("body")) ?? "").includes("Luanda"), "the @dxjs/ui component did not render");
    assert.equal(await page.$("#danger img"), null, "data must not become an element");
    assert.equal(await page.evaluate(() => window.__xss), undefined, "no XSS execution");
    assert.deepEqual(await page.evaluate(() => window.__csp || []), [], "CSP violations");
    assert.deepEqual(pageErrors, [], "page errors");
  } finally {
    await browser.close();
    server.close();
  }
});

test("every package installs on its own, with one copy of each sibling (#84)", async () => {
  // The scope points at a registry that refuses: one lookup there would fail the install.
  const left = packed.map((p) => p.name);
  const worker = async () => {
    for (let name; (name = left.pop()); ) {
      const r = await installOnly(`alone-${name.slice(6)}`, [name]);
      assert.equal(r.status, 0, `${name}: ${r.out}`);
      const found = installed(r.cwd);
      assert.ok(found.some(([path]) => path === `node_modules/${name}`), `${name} is not in its own install`);
      assert.equal(new Set(found.map(([path]) => path.split("node_modules/").pop())).size, found.length, `${name}: a sibling is there twice, and two copies of core do not share signals`);
      for (const [path, entry] of found) assert.ok(entry.resolved.startsWith(base + "/"), `${name}: ${path} came from ${entry.resolved}`);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
});

test("with allow-remote=root, the siblings have to be listed, and none is left out in silence (#84)", async () => {
  const all = ["@dxjs/core", "@dxjs/dom", "@dxjs/component"];
  const [listed, missing] = await Promise.all([installOnly("root-all", all, "root"), installOnly("root-missing", ["@dxjs/core", "@dxjs/component"], "root")]);
  assert.equal(listed.status, 0, listed.out);
  assert.equal(installed(listed.cwd).length, all.length);
  // An npm older than 11 does not know the setting, and installs dom from the release.
  if (missing.status === 0) assert.ok(installed(missing.cwd).every(([, e]) => e.resolved.startsWith(base + "/")));
  else assert.match(missing.out, /EALLOWREMOTE/);
});

test("release.yml packs with the script this file tests (#84)", () => {
  const steps = readFileSync(join(ROOT, ".github/workflows/release.yml"), "utf8").replace(/#.*/g, "");
  assert.match(steps, /node scripts\/pack\.mjs release-assets/);
  assert.doesNotMatch(steps, /npm pack/);
});

test("the repository keeps versions, and a sibling at another version stops the pack", () => {
  const manifest = JSON.parse(readFileSync(join(ROOT, "packages/component/package.json"), "utf8"));
  const siblings = Object.entries(manifest.dependencies).filter(([n]) => n.startsWith("@dxjs/"));
  assert.ok(siblings.length > 0 && siblings.every(([, v]) => v === manifest.version));
  const files = new Map([["@dxjs/core", "core.tgz"]]);
  const of = (dependencies) => withUrls({ name: "@dxjs/x", version: "2.0.0", dependencies }, "https://r", files);
  assert.deepEqual(of({ "@dxjs/core": "2.0.0", other: "^1.0.0" }).dependencies, { "@dxjs/core": "https://r/core.tgz", other: "^1.0.0" });
  assert.throws(() => of({ "@dxjs/core": "1.0.0" }), /at 1\.0\.0, not at 2\.0\.0/);
  assert.throws(() => of({ "@dxjs/dom": "2.0.0" }), /not a package of this release/);
});

// Still needed: with allow-remote=root npm takes only what is listed.
test("every install command in the docs lists all the siblings it needs (#84)", () => {
  assert.ok(readFileSync(join(ROOT, "README.md"), "utf8").includes(NPMRC.split("\n")[0]), "the README gives the .npmrc line these tests use");
  const siblings = (n) => Object.keys(JSON.parse(readFileSync(join(ROOT, "packages", n, "package.json"), "utf8")).dependencies ?? {}).filter((d) => d.startsWith("@dxjs/")).map((d) => d.slice(6));
  const files = ["README.md", ...readdirSync(join(ROOT, "packages")).map((d) => `packages/${d}/README.md`)].filter((f) => existsSync(join(ROOT, f)));
  let commands = 0;
  for (const f of files) {
    for (const [, list] of readFileSync(join(ROOT, f), "utf8").matchAll(/npm install https:\S+\/dxjs-\{([\w,-]+)\}/g)) {
      commands++;
      const names = list.split(",");
      const missing = names.flatMap(siblings).filter((d) => !names.includes(d));
      assert.deepEqual(missing, [], `${f}: npm install dxjs-{${list}}`);
    }
  }
  assert.ok(commands >= 2, `only ${commands} commands were read`);
});
