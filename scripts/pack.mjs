// Pack every @dxjs/* package for a GitHub Release (ADR 0036).
//
//   node scripts/pack.mjs <out-dir> [--base-url <url>]
//
// `npm pack`, and then one change: inside each tarball, a sibling is named by the URL of
// its own tarball in the same release, not by a version. npm looks for a version in the
// registry, where the @dxjs scope belongs to someone else (#84). Nothing in the
// repository changes: the workspace keeps its exact versions.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NPM = process.platform === "win32" ? "npm.cmd" : "npm";
const KINDS = ["dependencies", "peerDependencies", "optionalDependencies"];

/** The manifest with each sibling as a URL. `files`: package name → its tarball. */
export function withUrls(manifest, baseUrl, files) {
  const out = structuredClone(manifest);
  for (const kind of KINDS) {
    for (const [name, range] of Object.entries(out[kind] ?? {})) {
      if (!name.startsWith("@dxjs/")) continue;
      // One release has one version. Anything else would point at the wrong tarball.
      if (!files.has(name)) throw new Error(`${manifest.name}: ${name} is not a package of this release`);
      if (range !== manifest.version) throw new Error(`${manifest.name}: ${name} is at ${range}, not at ${manifest.version}`);
      out[kind][name] = `${baseUrl}/${files.get(name)}`;
    }
  }
  return out;
}

/** Pack into `outDir`, and give what `npm pack --json` says of each final tarball. */
export function pack(outDir, baseUrl) {
  const out = resolve(outDir);
  mkdirSync(out, { recursive: true });
  const work = mkdtempSync(join(tmpdir(), "dxjs-pack-"));
  const npm = (args, cwd) => JSON.parse(execFileSync(NPM, ["pack", "--json", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }));
  try {
    const plain = npm(["--workspaces", "--pack-destination", work], ROOT);
    const files = new Map(plain.map((p) => [p.name, p.filename]));
    const dirs = plain.map((p) => {
      const base = baseUrl ?? `https://github.com/ngolacloud/dxjs/releases/download/v${p.version}`;
      const dir = join(work, p.filename.replace(/\.tgz$/, ""));
      mkdirSync(dir);
      execFileSync("tar", ["-xzf", join(work, p.filename), "-C", dir, "--strip-components=1"]);
      const file = join(dir, "package.json");
      writeFileSync(file, JSON.stringify(withUrls(JSON.parse(readFileSync(file, "utf8")), base, files), null, 2) + "\n");
      return dir;
    });
    // The files were chosen by the first pack, and no script of the package runs again.
    const packed = npm(["--ignore-scripts", "--pack-destination", out, ...dirs], work);
    for (const [i, p] of packed.entries()) {
      const paths = (x) => x.files.map((f) => f.path).sort().join("\n");
      if (paths(p) !== paths(plain[i])) throw new Error(`${p.name}: the second pack has other files than the first`);
    }
    return packed;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [outDir, flag, url] = process.argv.slice(2);
  if (!outDir || (flag && (flag !== "--base-url" || !url))) {
    console.error("usage: node scripts/pack.mjs <out-dir> [--base-url <url>]");
    process.exit(1);
  }
  for (const p of pack(outDir, url?.replace(/\/$/, ""))) console.log(`${p.filename}  ${p.integrity}`);
}
