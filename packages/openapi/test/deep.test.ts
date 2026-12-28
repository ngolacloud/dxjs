// Issue #96: what is inside `spec` was not checked, and a failure was only an English
// sentence. The deep validator is an entry of its own (ADR 0031).
import { test } from "node:test";
import assert from "node:assert/strict";
import { inMemoryAdapter } from "@dxjs/transport";
import { compileValidator, openapi, openapiClient, type ContractProblem, type JsonSchema, type OpenApiDocument } from "../src/index.ts";
import { compileDeep, deepValidator, MAX_DEPTH, type SchemaFailure } from "../src/deep.ts";

const doc = {
  components: {
    schemas: {
      Spec: {
        type: "object",
        required: ["size"],
        properties: { size: { type: "string", enum: ["small"] }, disk: { type: "integer", minimum: 10 } },
      },
      Node: { type: "object", required: ["id"], properties: { id: { type: "string" }, next: { $ref: "#/components/schemas/Node" } } },
    },
  },
  paths: {
    "/vms": {
      post: {
        operationId: "create",
        requestBody: { content: { "application/json": { schema: { type: "object", required: ["spec"], properties: { spec: { $ref: "#/components/schemas/Spec" } } } } } },
      },
    },
  },
} as unknown as OpenApiDocument;
const resolve = (ref: string): JsonSchema | undefined => doc.components!.schemas![ref.split("/").pop()!];

test("#96: failures inside an object, each with its path and its code", () => {
  const v = compileDeep({ required: ["spec"], properties: { spec: { $ref: "x/Spec" } } }, resolve);
  assert.deepEqual(v.failures({}), [{ path: "spec", code: "required", message: "is required" }]);
  assert.deepEqual(v.failures({ spec: { size: "nothing", disk: 1 } }), [
    { path: "spec.size", code: "enum", expected: ["small"], message: "must be one of: small" },
    { path: "spec.disk", code: "minimum", expected: 10, message: "must be ≥ 10" },
  ]);
  assert.deepEqual(v({ spec: { disk: 10 } }), { "spec.size": "is required" }, "the @dxjs/forms shape");
  assert.deepEqual(v({ spec: 3 }), { spec: "must be object" }, "nothing is said about the inside of a non-object");
  assert.deepEqual(v({ spec: { size: "small" } }), {});
});

test("#96: the client takes it, and the caller writes the text", () => {
  const pt = (f: SchemaFailure): string | undefined => (f.code === "minimum" ? `tem de ser pelo menos ${f.expected}` : undefined);
  const api = openapiClient(doc, inMemoryAdapter({ handlers: {} }), { compile: deepValidator({ message: pt }) });
  assert.deepEqual(api.validator("create")({ spec: { size: "big", disk: 1 } }), {
    "spec.size": "must be one of: small",
    "spec.disk": "tem de ser pelo menos 10",
  });
  // Without it, what an app has today does not change.
  assert.deepEqual(openapi(doc).validator("create")({ spec: { size: "big", disk: 1 } }), {});
});

test("#96: a schema that contains itself, and a value that does, both end", () => {
  const v = compileDeep({ $ref: "x/Node" }, resolve);
  assert.deepEqual(v({ id: "a", next: { id: "b", next: {} } }), { "next.next.id": "is required" });
  const loop: Record<string, unknown> = {};
  loop.next = loop;
  assert.equal(v.failures(loop).length, MAX_DEPTH);
});

test("#96: a pattern the client will not run is reported at any depth, once", () => {
  const seen: ContractProblem[] = [];
  const bad: JsonSchema = { type: "string", pattern: "(a+)+$" };
  compileDeep(
    { properties: { spec: { properties: { code: bad } }, tags: { additionalProperties: { pattern: "(b|b)*$" } }, node: { $ref: "x/Node" } } },
    resolve,
    (p) => seen.push(p),
  );
  assert.deepEqual(seen.map((p) => p.field), ["spec.code", "tags.*"]);
});

test("#96: names from Object.prototype are not values, and make no mess", () => {
  const v = compileDeep({ required: ["constructor"], properties: { constructor: { type: "string" } } as Record<string, JsonSchema> });
  assert.deepEqual(v.failures({}).map((f) => f.path), ["constructor"]);
});

test("#96: on one level it says what compileValidator says, with a code", () => {
  const s: JsonSchema[] = [
    { type: "string", minLength: 2, maxLength: 4, pattern: "^a" },
    { type: "string", format: "email" },
    { type: "integer", minimum: 1, maximum: 3 },
    { type: "integer", format: "int64", minimum: 5 },
    { type: "string", format: "uint64" },
    { type: ["string", "null"], enum: ["a", "b"] },
    { type: "number" },
    { type: "boolean" },
    { type: "array" },
  ];
  const values = ["", "a", "abc", "bcd", "abcde", "a@b.co", 0, 2, 2.5, 9, 2 ** 60, "3", "9007199254740993", "-1", true, null, [], {}, NaN, 7n];
  for (const schema of s) {
    for (const x of values) {
      const one = { properties: { x: schema }, required: ["x"] };
      const [f, ...more] = compileDeep(one).failures({ x });
      assert.deepEqual(f ? { x: f.message } : {}, compileValidator(one)({ x }), `${JSON.stringify(schema)} with ${String(x)}`);
      assert.equal(more.length, 0);
      if (f && f.code !== "required") assert.deepEqual(f.expected, schema[f.code]);
    }
  }
});
