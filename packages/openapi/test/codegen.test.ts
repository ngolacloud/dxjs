// T-06: deterministic codegen of TypeScript types from an OpenAPI document, and
// the `dxcontract sync|check` CLI that keeps a file in step with it (ADR 0028).
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, statSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CodegenError, contract, generateTypes } from "../src/codegen.ts";
import type { OpenApiDocument } from "../src/openapi.ts";

const FIXTURE = new URL("./contract/openapi.json", import.meta.url).pathname;
const GENERATED = new URL("./contract/api.gen.ts", import.meta.url).pathname;
const BIN = new URL("../bin/dxcontract.mjs", import.meta.url).pathname;
const fixture = (): OpenApiDocument => JSON.parse(readFileSync(FIXTURE, "utf8"));

/** Rebuild every object with its keys in reverse order. */
function reversed(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(reversed);
  if (v && typeof v === "object") {
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).reverse().map(([k, x]) => [k, reversed(x)]));
  }
  return v;
}

test("deterministic: the same document in another key order gives the same bytes", () => {
  const a = generateTypes(fixture());
  const b = generateTypes(reversed(fixture()) as OpenApiDocument);
  assert.equal(a, b);
  assert.equal(generateTypes(fixture()), a, "and twice in a row");
});

test("the committed fixture types are what the fixture document generates", () => {
  assert.equal(readFileSync(GENERATED, "utf8"), generateTypes(fixture()));
});

test("the mapping of the supported subset", () => {
  const out = generateTypes({
    components: {
      schemas: {
        T: {
          type: "object",
          required: ["a"],
          properties: {
            a: { type: "integer", format: "int64" },
            b: { type: "integer", format: "uint64", nullable: true },
            c: { type: "number" },
            d: { enum: ["x", 1, true, null] },
            e: {},
            f: { type: "object" },
            g: { type: "object", additionalProperties: false, properties: { h: { type: "string" } } },
            "i j": { type: ["string", "integer"] },
          },
        },
        default: { type: "string" },
        "2fa": { type: "boolean" },
        Noted: { type: "string", description: "ends a comment */ early?" },
      },
    },
  } as OpenApiDocument);
  assert.match(out, /^ {2}a: string;$/m, "int64 is a decimal string (ADR 0026)");
  assert.match(out, /^ {2}b\?: string \| null;$/m);
  assert.match(out, /^ {2}c\?: number;$/m);
  assert.match(out, /^ {2}d\?: "x" \| 1 \| true \| null;$/m);
  assert.match(out, /^ {2}e\?: unknown;$/m);
  assert.match(out, /^ {2}f\?: Record<string, unknown>;$/m);
  assert.match(out, /^ {4}h\?: string;$/m);
  assert.match(out, /^ {2}"i j"\?: string \| number;$/m);
  assert.match(out, /^export type _default = string;$/m, "a reserved word is prefixed");
  assert.match(out, /^export type _2fa = boolean;$/m, "so is a leading digit");
  assert.match(out, /ends a comment \*\\\/ early/, "a description cannot close its own comment");
  assert.doesNotMatch(out, /ends a comment \*\/ early/);
});

test("a body verb sends its body, with the path params read from it", () => {
  const out = generateTypes({
    paths: {
      "/teams/{team}/members": {
        post: {
          operationId: "addMember",
          parameters: [{ name: "team", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { content: { "application/json": { schema: { type: "object", properties: { user: { type: "string" } } } } } },
          responses: { "201": { content: { "application/json": { schema: { type: "boolean" } } } } },
        },
      },
    },
  } as OpenApiDocument);
  assert.match(out, /request: \{\n {6}user\?: string;\n {4}\} & \{ team: string; \};/);
  assert.match(out, /response: boolean;/);
});

test("unsupported constructs are refused, every one with its place", () => {
  const doc = {
    components: {
      schemas: {
        A: { oneOf: [{ type: "string" }, { type: "integer" }] },
        B: { type: "object", properties: { m: { type: "object", properties: { a: {} }, additionalProperties: { type: "string" } } } },
        C: { allOf: [{ $ref: "#/components/schemas/A" }] },
        D: { $ref: "https://example.com/x.json" },
        E: { type: "file" },
        "a-b": { type: "string" },
        a_b: { type: "string" },
      },
    },
    paths: {
      "/x": { get: { operationId: "dup" }, post: { operationId: "dup" } },
    },
  } as unknown as OpenApiDocument;
  assert.throws(() => generateTypes(doc), (e: unknown) => {
    assert.ok(e instanceof CodegenError);
    const all = e.problems.join("\n");
    for (const needle of [
      "components.schemas.A: `oneOf` is not supported",
      "components.schemas.B.properties.m: a schema-valued `additionalProperties` is not supported beside `properties`",
      "components.schemas.C: `allOf` is not supported",
      'components.schemas.D: $ref "https://example.com/x.json" does not name a schema',
      'components.schemas.E: type "file" is not supported',
      'components.schemas: "a-b" and "a_b" both become the type a_b',
      'operationId "dup" is used twice',
    ]) assert.ok(all.includes(needle), `missing: ${needle}\n${all}`);
    return true;
  });
});

test("contract(): sync writes only on change; check reports where the file drifted", () => {
  const spec = readFileSync(FIXTURE, "utf8");
  const first = contract("sync", spec, undefined);
  assert.deepEqual([first.ok, first.write, first.message], [true, true, "written"]);
  const again = contract("sync", spec, first.output);
  assert.deepEqual([again.ok, again.write, again.message], [true, false, "up to date"]);
  assert.equal(contract("check", spec, first.output).ok, true);
  assert.deepEqual([contract("check", spec, undefined).ok, contract("check", spec, undefined).message], [false, "missing: run `dxcontract sync`"]);
  const changed = JSON.parse(spec);
  changed.components.schemas.User.properties.email = { type: "integer" };
  const drift = contract("check", JSON.stringify(changed), first.output);
  assert.equal(drift.ok, false);
  assert.match(drift.message, /out of date at line \d+/);
  assert.match(drift.message, /\n {2}file: +email: string;/);
  assert.match(drift.message, /\n {2}generated: +email: number;/);
});

function cli(...args: string[]) {
  const r = spawnSync(process.execPath, ["--conditions=development", BIN, ...args], { encoding: "utf8" });
  return { code: r.status, out: r.stdout + r.stderr };
}

test("dxcontract CLI: sync is idempotent, check fails on drift, usage and unsupported exit non-zero", () => {
  const dir = mkdtempSync(join(tmpdir(), "dxcontract-"));
  const spec = join(dir, "openapi.json");
  const out = join(dir, "api.gen.ts");
  writeFileSync(spec, readFileSync(FIXTURE, "utf8"));

  assert.deepEqual(cli("check", spec, out).code, 1, "check fails while the file is missing");
  assert.ok(!existsSync(out), "check never writes");
  let r = cli("sync", spec, out);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /written/);
  const before = statSync(out).mtimeMs;
  r = cli("sync", spec, out);
  assert.equal(r.code, 0);
  assert.match(r.out, /up to date/);
  assert.equal(statSync(out).mtimeMs, before, "the second sync did not touch the file");
  assert.equal(cli("check", spec, out).code, 0);

  const doc = JSON.parse(readFileSync(spec, "utf8"));
  doc.components.schemas.Role.enum.push("owner");
  writeFileSync(spec, JSON.stringify(doc));
  r = cli("check", spec, out);
  assert.equal(r.code, 1);
  assert.match(r.out, /out of date/);

  doc.components.schemas.Role = { anyOf: [{ type: "string" }] };
  writeFileSync(spec, JSON.stringify(doc));
  r = cli("sync", spec, out);
  assert.equal(r.code, 1);
  assert.match(r.out, /`anyOf` is not supported/);
  assert.match(readFileSync(out, "utf8"), /"admin" \| "member"/, "a refused sync leaves the old file alone");

  assert.equal(cli("generate", spec, out).code, 2);
  assert.equal(cli("sync", spec).code, 2);
});
