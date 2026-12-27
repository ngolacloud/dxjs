// Issue #94: restAdapter returned only the body, so a 202 with the operation in
// `Location` could not be followed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createClient, method, restAdapter, type ResponseInfo } from "../src/index.ts";

const start = method<{ size: string }, { id: string }>({ id: "vm.start", wire: { http: { method: "POST", path: "/vms" } } });
const answering = (...res: Array<[number, Record<string, string>]>): typeof fetch => {
  let i = 0;
  return (async () => {
    const [status, headers] = res[Math.min(i++, res.length - 1)]!;
    return new Response(JSON.stringify({ id: "op" }), { status, headers });
  }) as unknown as typeof fetch;
};

test("#94: onResponse gets the status and the headers, before the call resolves", async () => {
  const order: string[] = [];
  let info: ResponseInfo | undefined;
  const t = restAdapter({ fetch: answering([202, { location: "/ops/1", sunset: "Sat, 01 Jan 2028 00:00:00 GMT" }]) });
  const body = await t.unary(start, { size: "s" }, { onResponse: (r) => (order.push("response"), (info = r)) });
  order.push("resolved");
  assert.deepEqual(body, { id: "op" }, "the return value is what it was");
  assert.equal(info?.status, 202);
  assert.equal(info?.headers.get("Location"), "/ops/1");
  assert.ok(info?.headers.get("sunset"));
  assert.deepEqual(order, ["response", "resolved"]);
});

test("#94: a refusal does not call it; a retry calls it once, for the answer that counted", async () => {
  const seen: number[] = [];
  const onResponse = (r: ResponseInfo): void => void seen.push(r.status);
  await assert.rejects(restAdapter({ fetch: answering([409, {}]) }).unary(start, { size: "s" }, { onResponse }), { status: 409 });
  assert.deepEqual(seen, []);
  await createClient({ fetch: answering([503, {}], [200, {}]), retries: 1 }).get("/x", { onResponse });
  assert.deepEqual(seen, [200]);
});
