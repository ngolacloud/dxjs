// Unit tests for the pure classification core — no DOM, no network.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildBody,
  classifyOps,
  fillPath,
  kindOf,
  opsForResource,
  paramFields,
  parseField,
  type FieldInput,
  type OpenApiSpec,
} from "../src/contract.ts";

// A crafted contract for resource "widgets" under version "v1", with the full
// CRUD surface Seiva's typed CRUD controller emits, plus a decoy resource.
const spec: OpenApiSpec = {
  paths: {
    "/v1/widgets": {
      get: {}, // list  (GET, no {param})
      post: {
        // create (POST, not .../update|delete)
        requestBody: {
          content: {
            "application/json": {
              schema: { type: "object", properties: { name: {}, qty: { type: "integer" } } },
            },
          },
        },
      },
    },
    "/v1/widgets/{id}": { get: {} }, // get (GET with {param})
    "/v1/widgets/update": {
      post: {
        requestBody: {
          content: {
            "application/json": {
              schema: { type: "object", properties: { id: {}, name: {}, version: {} } },
            },
          },
        },
      },
    },
    "/v1/widgets/delete": { post: {} }, // delete
    "/v1/gadgets": { get: {} }, // decoy, different resource
  },
};

test("opsForResource selects only the matching resource segment", () => {
  const ops = opsForResource(spec, { resource: "widgets" });
  const paths = ops.map((o) => `${o.method} ${o.path}`).sort();
  assert.deepEqual(paths, [
    "get /v1/widgets",
    "get /v1/widgets/{id}",
    "post /v1/widgets",
    "post /v1/widgets/delete",
    "post /v1/widgets/update",
  ]);
  // The decoy resource never leaks in.
  assert.ok(!paths.some((p) => p.includes("gadgets")));
});

test("classifyOps maps each operation to the right CRUD role", () => {
  const k = classifyOps(spec, { resource: "widgets" });
  assert.equal(k.list?.path, "/v1/widgets");
  assert.equal(k.list?.method, "get");
  assert.equal(k.get?.path, "/v1/widgets/{id}");
  assert.equal(k.create?.path, "/v1/widgets");
  assert.equal(k.create?.method, "post");
  assert.equal(k.update?.path, "/v1/widgets/update");
  assert.equal(k.delete?.path, "/v1/widgets/delete");
});

test("classifyOps on an unknown resource yields nothing", () => {
  const k = classifyOps(spec, { resource: "nope" });
  assert.deepEqual(k, {});
});

test("a resource exposed at the top level (no version segment) still classifies", () => {
  // When a path has a single segment, res = seg[1] ?? seg[0] falls back to seg[0].
  const flat: OpenApiSpec = { paths: { "/health": { get: {} } } };
  const k = classifyOps(flat, { resource: "health" });
  assert.equal(k.list?.path, "/health");
});

// The routes of a facade under a parent, with the five verbs (Seiva ADR 0065).
const disks = "/v1/projects/{project}/disks";
const nested: OpenApiSpec = {
  paths: {
    [disks]: { get: { operationId: "disks_list" }, post: { operationId: "disks_create" } },
    [`${disks}/{disk}`]: {
      get: { operationId: "disks_get" },
      patch: { operationId: "disks_edit" },
      delete: { operationId: "disks_remove" },
    },
    [`${disks}/{disk}/labels`]: { put: { operationId: "disks_label" } },
    "/v1/projects": { get: { operationId: "projects_list" } },
    "/v2/projects/{project}/disks": { get: { operationId: "disks_list" } },
  },
};
const diskRef = { resource: "disks", facade: "Disks", version: "v1" };

test("a facade under a parent is found by its name and version, not by its segment", () => {
  assert.equal(opsForResource(nested, diskRef).length, 6);
  assert.equal(opsForResource(nested, { ...diskRef, version: "v2" }).length, 1);
  assert.deepEqual(opsForResource(nested, { resource: "disks" }), []);
});

test("classifyOps reads update and delete from the verb", () => {
  const k = classifyOps(nested, diskRef);
  const got = [k.list, k.create, k.get, k.update, k.delete].map((o) => `${o?.method} ${o?.path}`);
  assert.deepEqual(got, [
    `get ${disks}`,
    `post ${disks}`,
    `get ${disks}/{disk}`,
    `patch ${disks}/{disk}`,
    `delete ${disks}/{disk}`,
  ]);
  assert.equal(k.base, disks);
});

test("fillPath escapes each value and refuses one that would reach another route", () => {
  assert.equal(fillPath(disks, { project: "p/1 ç" }), "/v1/projects/p%2F1%20%C3%A7/disks");
  for (const project of ["", ".", "..", undefined, null]) {
    assert.throws(() => fillPath(disks, { project }), /fill in project/);
  }
});

test("an object in the query is its fields", () => {
  const op = {
    parameters: [
      { name: "disk", in: "path", schema: { type: "integer" } },
      { name: "filter", in: "query", schema: { type: "object", properties: { search: { type: "string" } } } },
      { name: "deep", in: "query", schema: { type: "boolean" } },
    ],
  };
  assert.deepEqual(paramFields(op, "path").map(([n]) => n), ["disk"]);
  assert.deepEqual(paramFields(op, "query").map(([n]) => n), ["search", "deep"]);
});

test("a field that can be null is clearable, and keeps its own type", () => {
  assert.deepEqual(kindOf({ anyOf: [{ type: "integer" }, { type: "null" }] }), { type: "integer", clearable: true });
  assert.deepEqual(kindOf({ type: "integer" }), { type: "integer", clearable: false });
  assert.deepEqual(kindOf({}), { type: "string", clearable: false });
});

test("parseField gives each value its JSON type", () => {
  assert.equal(parseField("integer", " 20 "), 20);
  assert.equal(parseField("string", "20"), "20");
  assert.equal(parseField("boolean", "false"), false);
  assert.deepEqual(parseField("array", '["a"]'), ["a"]);
  for (const type of ["string", "integer", "boolean", "array"]) assert.equal(parseField(type, ""), undefined);
  assert.throws(() => parseField("object", "{"), SyntaxError);
});

test("buildBody leaves out, clears and sets", () => {
  const f = (name: string, value: unknown, over: Partial<FieldInput> = {}): FieldInput => ({
    name,
    type: "string",
    value,
    clearable: false,
    clear: false,
    ...over,
  });
  const loaded = { name: "a", note: "n", quota: 5 };
  // A clearable field that did not change is left out; a plain one goes as it is.
  assert.deepEqual(buildBody([f("name", "a"), f("note", "n", { clearable: true })], loaded), { name: "a" });
  assert.deepEqual(buildBody([f("note", "n", { clearable: true, clear: true })], loaded), { note: null });
  assert.deepEqual(buildBody([f("note", "m", { clearable: true })], loaded), { note: "m" });
  // Erased text is empty text. An erased number is nothing to send.
  assert.deepEqual(buildBody([f("name", undefined), f("quota", undefined, { type: "integer" })], loaded), { name: "" });
  // A body that is a value and not an object.
  assert.equal(buildBody([f("", 7, { type: "integer" })]), 7);
});
