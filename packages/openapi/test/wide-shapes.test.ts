// Issue #89: `anyOf` of one schema and null, and maps. Typed by the generator, and
// checked by the runtime: null everywhere, the values of a map by the deep validator.
import { test } from "node:test";
import assert from "node:assert/strict";
import { generateTypes, CodegenError } from "../src/codegen.ts";
import { compileValidator, type JsonSchema, type OpenApiDocument } from "../src/index.ts";
import { compileDeep } from "../src/deep.ts";

const NULL: JsonSchema = { type: "null" };
const typeOf = (f: unknown): string => {
  const doc = { paths: {}, components: { schemas: { T: { type: "string" }, X: { type: "object", properties: { f } } } } };
  return /f\?: ([^;]+);/.exec(generateTypes(doc as unknown as OpenApiDocument).split("type X")[1]!)![1]!;
};

test("#89: the table of the issue, and its variants, are typed", () => {
  assert.equal(typeOf({ type: "object", additionalProperties: { type: "string" } }), "Record<string, string>");
  assert.equal(typeOf({ additionalProperties: { $ref: "#/components/schemas/T" } }), "Record<string, T>");
  assert.equal(typeOf({ type: "object", additionalProperties: {} }), "Record<string, unknown>");
  assert.equal(typeOf({ anyOf: [{ type: "string" }, NULL] }), "string | null");
  assert.equal(typeOf({ type: ["string", "null"] }), "string | null");
  assert.equal(typeOf({ anyOf: [{ ...NULL, description: "clears it" }, { $ref: "#/components/schemas/T" }], description: "d" }), "T | null");
  assert.equal(typeOf({ anyOf: [{ type: ["string", "null"] }, NULL] }), "string | null", "null once");
  assert.equal(typeOf({ type: "object", additionalProperties: { anyOf: [{ type: "integer" }, NULL] } }), "Record<string, number | null>");
});

test("#89: every other anyOf stays refused", () => {
  for (const f of [
    { anyOf: [{ type: "string" }] },
    { anyOf: [{ type: "string" }, { type: "integer" }] },
    { anyOf: [{ type: "string" }, { type: "integer" }, NULL] },
    { anyOf: [NULL, NULL] },
    { anyOf: [{ type: "string" }, NULL], minLength: 3 },
    { anyOf: "x" },
    { oneOf: [{ type: "string" }, NULL] },
  ]) assert.throws(() => typeOf(f), CodegenError, JSON.stringify(f));
});

for (const [name, compile] of [["compileValidator", compileValidator], ["compileDeep", compileDeep]] as const) {
  test(`#89: ${name} takes null or T, and null is not a gap where the schema has it`, () => {
    const T: JsonSchema = { type: "string", minLength: 2 };
    const refs = (ref: string): JsonSchema | undefined => (ref === "#/T" ? T : undefined);
    const change: JsonSchema = { anyOf: [{ $ref: "#/T" }, NULL] };
    const v = compile({ properties: { a: change, b: { anyOf: [NULL, T] }, c: { type: ["string", "null"] }, d: T }, required: ["a", "b", "c", "d"] }, refs);
    assert.deepEqual(v({ a: null, b: null, c: null, d: "ok" }), {});
    assert.deepEqual(v({ a: "x", b: 3, c: "", d: null }), {
      a: "must be at least 2 characters",
      b: "must be string",
      c: "is required",
      d: "is required",
    });
  });
}

test("#89: compileDeep checks each value of a map, and names it by its key", () => {
  const labels: JsonSchema = { type: "object", additionalProperties: { type: "string", maxLength: 3 } };
  const v = compileDeep({ properties: { labels } });
  assert.deepEqual(v({ labels: { env: "abc", empty: "" } }), {});
  assert.deepEqual(v({ labels: { env: 1, tier: "long", none: null } }), {
    "labels.env": "must be string",
    "labels.tier": "must be at most 3 characters",
    "labels.none": "must be string",
  });
  assert.deepEqual(compileDeep(labels)({ a: 1 }), { a: "must be string" }, "a map as the body itself");
});
