#!/usr/bin/env node
// dxcontract — TypeScript types from an OpenAPI document, kept in step (T-06, ADR 0028).
//
//   dxcontract sync  <openapi.json> <out.ts>   write the types (only when they changed)
//   dxcontract check <openapi.json> <out.ts>   exit 1 when <out.ts> no longer matches
//
// `sync` is idempotent: a second run writes nothing. Run `check` in CI, so a change
// to the document that nobody synced fails the build instead of shipping types
// that lie. Exit codes: 0 ok, 1 out of date / unsupported construct, 2 usage.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { contract, CodegenError } from "@dxjs/openapi/codegen";

const [mode, spec, out] = process.argv.slice(2);
if ((mode !== "sync" && mode !== "check") || !spec || !out) {
  console.error("usage: dxcontract sync|check <openapi.json> <out.ts>");
  process.exit(2);
}
try {
  const current = existsSync(out) ? readFileSync(out, "utf8") : undefined;
  const r = contract(mode, readFileSync(spec, "utf8"), current);
  if (r.write) writeFileSync(out, r.output);
  (r.ok ? console.log : console.error)(`dxcontract ${mode}: ${out} ${r.message}`);
  process.exit(r.ok ? 0 : 1);
} catch (e) {
  console.error(`dxcontract ${mode}: ${e instanceof CodegenError ? e.message : String(e)}`);
  process.exit(1);
}
