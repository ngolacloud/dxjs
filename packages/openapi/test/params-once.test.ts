// Issue #95: a path parameter filled the path and was sent again, in the body of a
// POST or PATCH and in the query of a GET or DELETE. A server that refuses unknown
// fields refused the request.
import { test } from "node:test";
import assert from "node:assert/strict";
import { restAdapter, sseAdapter } from "@dxjs/transport";
import { openapi, openapiClient, ContractError, type OpenApiDocument } from "../src/index.ts";

const at = (where: string, name: string): object => ({ name, in: where, required: where === "path", schema: { type: "string" } });
const json = (schema: object): object => ({ content: { "application/json": { schema } } });
const op = (operationId: string, extra: object = {}): object => ({ operationId, parameters: [at("path", "name"), at("query", "dry")], ...extra });
const size = json({ type: "object", properties: { size: { type: "string" } } });
const doc = {
  paths: {
    "/items/{name}": {
      get: op("get"),
      delete: op("del"),
      patch: op("patch", { requestBody: size }),
      post: op("post", { requestBody: size }),
    },
    "/items/{name}/start": { post: op("start") },
    "/items": { post: { operationId: "create", requestBody: size }, get: { operationId: "list", parameters: [at("query", "q")] } },
    "/disks/{disk-id}/files": { get: { operationId: "files", parameters: [at("path", "disk-id")] } },
  },
} as unknown as OpenApiDocument;

function recorder(): { fetch: typeof fetch; sent: Array<[string, string, unknown]> } {
  const sent: Array<[string, string, unknown]> = [];
  return {
    sent,
    fetch: (async (url: string, init: RequestInit = {}) => {
      sent.push([init.method ?? "GET", url, init.body === undefined ? undefined : JSON.parse(String(init.body))]);
      return new Response("{}");
    }) as unknown as typeof fetch,
  };
}

test("#95: each parameter goes where the document says, once", async () => {
  const { fetch, sent } = recorder();
  const api = openapiClient(doc, restAdapter({ fetch }));
  await api.call("get", { name: "a" });
  await api.call("del", { name: "a", dry: "1" });
  await api.call("post", { name: "a", size: "s" });
  await api.call("patch", { name: "a/b", size: "s", dry: "1" });
  await api.call("start", { name: "a", dry: "1" });
  await api.call("patch", { name: "a" });
  await api.call("create", { size: "s" });
  await api.call("list", { q: "x" });
  await api.call("files", { "disk-id": "d1" });
  assert.deepEqual(sent, [
    ["GET", "/items/a", undefined],
    ["DELETE", "/items/a?dry=1", undefined],
    ["POST", "/items/a", { size: "s" }],
    ["PATCH", "/items/a%2Fb?dry=1", { size: "s" }],
    ["POST", "/items/a/start?dry=1", undefined],
    ["PATCH", "/items/a", {}],
    ["POST", "/items", { size: "s" }],
    ["GET", "/items?q=x", undefined],
    ["GET", "/disks/d1/files", undefined],
  ]);
});

test("#95: a field the document does not know still travels, as before", async () => {
  const { fetch, sent } = recorder();
  const api = openapiClient(doc, restAdapter({ fetch }));
  await api.call("get", { name: "a", extra: 1 });
  await api.call("post", { name: "a", extra: 1 });
  assert.deepEqual(sent.map(([, url, body]) => [url, body]), [["/items/a?extra=1", undefined], ["/items/a", { extra: 1 }]]);
});

test("#95: a stream over the same descriptor does not repeat the path parameter", async () => {
  const { fetch, sent } = recorder();
  const m = openapi(doc).method("get");
  for await (const _ of sseAdapter({ fetch }).serverStream(m, { name: "a", dry: "1" })) void _;
  assert.equal(sent[0]![1], "/items/a?dry=1");
});

test("#95: a body field with a parameter's name is sent in both places, and reported", async () => {
  const clash = {
    components: { schemas: { Item: { properties: { name: { type: "string" }, size: { type: "string" } } } } },
    paths: { "/items/{name}": { put: { operationId: "put", parameters: [at("path", "name")], requestBody: json({ $ref: "#/components/schemas/Item" }) } } },
  } as unknown as OpenApiDocument;
  const warn = console.warn;
  const said: string[] = [];
  console.warn = (m: string) => void said.push(m);
  try {
    const { fetch, sent } = recorder();
    const api = openapiClient(clash, restAdapter({ fetch }));
    await api.call("put", { name: "a", size: "s" });
    assert.deepEqual(sent, [["PUT", "/items/a", { name: "a", size: "s" }]]);
    assert.deepEqual(api.problems.map((p) => [p.operation, p.field]), [["put", "name"]]);
    assert.match(said[0]!, /put\.name: is a parameter and a body field/);
  } finally {
    console.warn = warn;
  }
  assert.throws(() => openapi(clash, { strict: true }), ContractError);
});
