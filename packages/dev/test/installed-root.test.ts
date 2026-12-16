// Reversa F28: installed as a dependency, the dev server refused the app it was
// started for and served node_modules instead. Its /@fs root was "three levels
// above this file": right for packages/dev/src in the monorepo, but from
// <project>/node_modules/@dxjs/dev/dist that is <project>/node_modules. The `dxdev`
// bin could not work. This test lays the package out the way npm installs it and
// runs the server from there. Red before the fix (403 for the app's own module).
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import * as esbuild from "esbuild";

const REPO = resolve(import.meta.dirname, "..", "..", "..");
const req = (p: string): Request => new Request("http://localhost" + p, { headers: { host: "localhost" } });

test("F28: installed in a project, the dev server serves the project and nothing outside it", async () => {
  const base = mkdtempSync(join(tmpdir(), "dxjs-f28-"));
  try {
    const proj = join(base, "proj");
    const dev = join(proj, "node_modules", "@dxjs", "dev");
    mkdirSync(join(proj, "src"), { recursive: true });
    mkdirSync(join(dev, "dist"), { recursive: true });
    writeFileSync(join(proj, "src", "app.ts"), "export const app = 1;\n");
    writeFileSync(join(base, "outside.ts"), "export const outside = 1;\n");
    // npm ships src/ and dist/; Node will not strip types under node_modules, so
    // dist/ holds JavaScript, as the published build does.
    cpSync(join(REPO, "packages", "dev", "src"), join(dev, "src"), { recursive: true });
    const js = esbuild.transformSync(readFileSync(join(REPO, "packages", "dev", "src", "server.ts"), "utf8"), {
      loader: "ts",
      format: "esm",
    }).code;
    writeFileSync(join(dev, "dist", "server.js"), js);
    writeFileSync(join(dev, "package.json"), JSON.stringify({ name: "@dxjs/dev", type: "module" }));
    symlinkSync(join(REPO, "packages", "edge"), join(proj, "node_modules", "@dxjs", "edge"));
    symlinkSync(join(REPO, "node_modules", "esbuild"), join(proj, "node_modules", "esbuild"));

    const { createDevServer } = (await import(pathToFileURL(join(dev, "dist", "server.js")).href)) as typeof import(
      "../src/server.ts"
    );
    const server = createDevServer({ entry: join(proj, "src", "app.ts"), root: proj });

    const app = await server.handler(req("/@fs" + join(proj, "src", "app.ts")));
    assert.equal(app.status, 200, "the project's own module is served");
    assert.match(await app.text(), /app = 1/);
    const outside = await server.handler(req("/@fs" + join(base, "outside.ts")));
    assert.equal(outside.status, 403, "a module outside the project is not");
  } finally {
    rmSync(base, { recursive: true, force: true });
  }
});
