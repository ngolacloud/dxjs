// Reversa F26: the L4 guard covered /@fs but not its sibling /@app/. serveStatic
// checked the LINK path and read through it, so a symlink inside the app root
// served a file from anywhere. The same goes for a link to a dotfile inside the
// root (`.env`), which the path check alone cannot see. Red before the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createDevServer } from "../src/server.ts";

const req = (p: string): Request => new Request("http://localhost" + p, { headers: { host: "localhost" } });

function fixture() {
  const base = mkdtempSync(join(tmpdir(), "dxjs-f26-"));
  const app = join(base, "app");
  const outside = join(base, "outside");
  mkdirSync(app);
  mkdirSync(outside);
  writeFileSync(join(app, "entry.ts"), "export {}\n");
  writeFileSync(join(app, "style.css"), "body { color: green }\n");
  writeFileSync(join(app, ".env"), "TOKEN=inside-dotfile\n");
  writeFileSync(join(outside, "secret.css"), "/* outside-root */\n");
  return { base, app, outside, done: () => rmSync(base, { recursive: true, force: true }) };
}

test("F26: /@app/ refuses a symlink that leads outside the app root", async () => {
  const f = fixture();
  try {
    symlinkSync(join(f.outside, "secret.css"), join(f.app, "link.css"));
    const server = createDevServer({ entry: join(f.app, "entry.ts"), root: f.app });
    const res = await server.handler(req("/@app/link.css"));
    const body = await res.text();
    assert.equal(res.status, 403);
    assert.ok(!body.includes("outside-root"), "the target's content is never served");
  } finally {
    f.done();
  }
});

test("F26: /@app/ refuses a symlink to a dotfile inside the root", async () => {
  const f = fixture();
  try {
    symlinkSync(join(f.app, ".env"), join(f.app, "alias.css"));
    const server = createDevServer({ entry: join(f.app, "entry.ts"), root: f.app });
    const res = await server.handler(req("/@app/alias.css"));
    assert.equal(res.status, 403);
    assert.ok(!(await res.text()).includes("inside-dotfile"));
  } finally {
    f.done();
  }
});

test("an ordinary asset, and a root reached through a symlink, are still served", async () => {
  const f = fixture();
  try {
    const viaLink = join(f.base, "app-link");
    symlinkSync(f.app, viaLink);
    symlinkSync(join(f.app, "style.css"), join(f.app, "theme.css")); // a link that stays inside
    for (const root of [f.app, viaLink]) {
      const server = createDevServer({ entry: join(root, "entry.ts"), root });
      for (const p of ["/@app/style.css", "/@app/theme.css"]) {
        const res = await server.handler(req(p));
        assert.equal(res.status, 200, `${p} with root ${root}`);
        assert.match(await res.text(), /color: green/);
      }
    }
  } finally {
    f.done();
  }
});
