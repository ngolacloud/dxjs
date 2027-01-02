// DOM tests for the console component (happy-dom). Proves: the table renders
// from a mocked registry+spec, the create affordance appears when can.create is
// set, an attacker-controlled field renders as TEXT (no element injected), and
// the bearer token rides in the Authorization header of the registry and contract fetches.
import { body, fire } from "../../../packages/dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { restAdapter, withInterceptors } from "@dxjs/transport";
import { seivaErrors } from "@dxjs/seiva";
import { mount } from "@dxjs/component";
import { SeivaConsole } from "../src/console.ts";
import { callOp } from "../src/api.ts";

/** The console's transport: REST over the mock fetch + the Seiva error profile. */
const makeTransport = (fetchImpl: typeof fetch) => withInterceptors(restAdapter({ fetch: fetchImpl }), seivaErrors());

// A value that WOULD inject an <img> if ever written as HTML. It must surface as
// inert text — the whole point of dxjs's safe sinks under a strict CSP.
const XSS = '<img onerror="window.__pwned=1" src=x>';

interface Call {
  url: string;
  init: RequestInit;
}

// A fetch mock: records every call and routes by URL to fake JSON responses.
function makeMock(): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = [];
  const reply = (status: number, bodyText: string): Response =>
    ({
      ok: status >= 200 && status < 300,
      status,
      statusText: "OK",
      text: () => Promise.resolve(bodyText),
    }) as unknown as Response;

  const registry = {
    resources: [
      {
        namespace: "shop",
        resource: "widgets",
        label: "Widgets",
        version: "v1",
        list_fields: ["id", "name"],
        can: { view: true, create: true, change: false, delete: false },
      },
    ],
  };
  const spec = {
    paths: {
      "/v1/widgets": {
        get: {},
        post: {
          requestBody: { content: { "application/json": { schema: { type: "object", properties: { name: {} } } } } },
        },
      },
      "/v1/widgets/{id}": { get: {} },
    },
  };
  const rows = [{ id: 1, name: XSS }];

  const mockFetch = ((input: unknown, init?: RequestInit): Promise<Response> => {
    const url = String(input);
    calls.push({ url, init: init ?? {} });
    const pathOnly = url.split("?")[0];
    if (pathOnly.endsWith("/admin/registry.json")) return Promise.resolve(reply(200, JSON.stringify(registry)));
    if (pathOnly === "/admin/openapi.json") return Promise.resolve(reply(200, JSON.stringify(spec)));
    if (pathOnly === "/v1/widgets") return Promise.resolve(reply(200, JSON.stringify(rows)));
    return Promise.resolve(reply(404, "{}"));
  }) as unknown as typeof fetch;

  return { fetch: mockFetch, calls };
}

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) await tick();
}

test("renders a table, create form, escapes values, and sends the bearer", async () => {
  const host = body();
  const { fetch: mockFetch, calls } = makeMock();
  const transport = makeTransport(mockFetch);
  mount(SeivaConsole, host, { transport });

  // Enter a token: fires the input's `change`, which reloads with the bearer.
  const tokenInput = host.querySelector("#token") as HTMLInputElement;
  tokenInput.value = "TESTTOKEN";
  fire(tokenInput, "change");
  await settle();

  // The console is dressed in @dxjs/ui: the shell + the resource's dataTable,
  // whose card title carries the resource label.
  assert.ok(host.querySelector(".dx-shell"), "the @dxjs/ui app shell rendered");
  const h2 = host.querySelector(".res h2");
  assert.ok(h2, "a resource card rendered");
  assert.match(h2!.textContent ?? "", /Widgets/);
  assert.ok(host.querySelector("table.dx-tbl"), "a @dxjs/ui data table rendered (resource has a list op + can.view)");

  // can.create is true → the create form is present.
  assert.ok(host.querySelector("form.create"), "the create form appears when can.create is true");

  // XSS safety: the malicious value is TEXT, not a parsed element.
  assert.equal(host.querySelector("img"), null, "no <img> element was ever created from row data");
  const cells = [...host.querySelectorAll("table.dx-tbl td")].map((td) => td.textContent ?? "");
  assert.ok(cells.some((t) => t.includes("<img")), "the raw markup shows up as inert text in a cell");
  assert.equal((globalThis as Record<string, unknown>).__pwned, undefined, "the onerror handler never ran");

  // The bearer rides in the Authorization header of a registry fetch.
  const regCalls = calls.filter((c) => c.url.split("?")[0].endsWith("/admin/registry.json"));
  const authed = regCalls.find((c) => {
    const h = (c.init.headers ?? {}) as Record<string, string>;
    return h.authorization === "Bearer TESTTOKEN";
  });
  assert.ok(authed, "the token was sent as 'Bearer TESTTOKEN' on /admin/registry.json");

  // ...and of the contract fetch, on the console's own route: before the token is
  // entered it goes without a bearer, after it with one. The public /openapi.json
  // (404 in production) is never read.
  const specCalls = calls.filter((c) => c.url.endsWith("/openapi.json"));
  assert.deepEqual(
    specCalls.map((c) => [c.url, ((c.init.headers ?? {}) as Record<string, string>).authorization]),
    [
      ["/admin/openapi.json", undefined],
      ["/admin/openapi.json", "Bearer TESTTOKEN"],
    ],
    "the contract is read from /admin/openapi.json with the caller's token",
  );
  // One list without the token and one with it: loading builds the page once.
  assert.equal(calls.filter((c) => c.url.startsWith("/v1/widgets?")).length, 2);
  // The token never goes in a URL.
  assert.ok(!calls.some((c) => c.url.includes("TESTTOKEN")), "the token never appears in a URL");
});

test("callOp surfaces a structured SeivaError (kind + field errors + trace) on a 422", async () => {
  const fetch422 = (() =>
    Promise.resolve({
      ok: false,
      status: 422,
      statusText: "Unprocessable",
      text: () => Promise.resolve(JSON.stringify({ fields: { name: "is required" }, trace_id: "tp-9" })),
    } as unknown as Response)) as unknown as typeof fetch;
  const transport = makeTransport(fetch422);
  const e = await callOp(transport, "POST", "/v1/widgets", { name: "" }, "tok").then(
    () => null,
    (x: unknown) => x as { name: string; kind: string; fields?: Record<string, string>; traceId?: string },
  );
  assert.ok(e, "the call rejected");
  assert.equal(e!.name, "SeivaError");
  assert.equal(e!.kind, "validation");
  assert.deepEqual(e!.fields, { name: "is required" });
  assert.equal(e!.traceId, "tp-9");
});

// --- a facade under a parent, with the five verbs (Seiva ADR 0065) ------------------
const DISKS = "/v1/projects/{project}/disks";
const json = (properties: Record<string, unknown>, required: string[] = []) => ({
  requestBody: { content: { "application/json": { schema: { type: "object", properties, required } } } },
});
const clearable = (type: string) => ({ anyOf: [{ type }, { type: "null" }] });
const inPath = (...names: string[]) => names.map((name) => ({ name, in: "path", schema: { type: "string" } }));

/** Mounts the console on a small server for disks; `answer` takes the /v1 calls. */
async function disksConsole(can: object, answer: (call: string, body: unknown) => unknown, confirm = () => true) {
  const sent: { call: string; query: string; body: unknown }[] = [];
  const registry = {
    resources: [
      {
        namespace: "compute", resource: "disks", label: "Disks", facade: "Disks", version: "v1",
        list_fields: ["disk", "name", "quota"], search_fields: ["name"], ordering: ["name"], page_size: 2, can,
      },
    ],
  };
  const spec = {
    paths: {
      [DISKS]: {
        get: { operationId: "disks_list", parameters: inPath("project") },
        post: {
          operationId: "disks_create",
          parameters: inPath("project"),
          ...json({ name: { type: "string" }, gib: { type: "integer" } }, ["name", "gib"]),
        },
      },
      [`${DISKS}/{disk}`]: {
        patch: {
          operationId: "disks_edit",
          parameters: inPath("project", "disk"),
          ...json({ name: { type: "string" }, quota: clearable("integer"), note: clearable("string") }),
        },
        delete: { operationId: "disks_remove", parameters: inPath("project", "disk") },
      },
    },
  };
  const mock = (async (input: unknown, init?: RequestInit) => {
    const [path, query = ""] = String(input).split("?") as [string, string?];
    let status = 200;
    let data: unknown;
    if (path === "/admin/registry.json") data = registry;
    else if (path === "/admin/openapi.json") data = spec;
    else {
      const body = init?.body === undefined ? undefined : JSON.parse(String(init.body));
      const call = `${init?.method} ${path}`;
      sent.push({ call, query, body });
      data = await answer(call, body);
      if (data === undefined) status = 204;
    }
    return { ok: true, status, statusText: "OK", text: async () => (data === undefined ? "" : JSON.stringify(data)) };
  }) as unknown as typeof fetch;
  const host = body();
  mount(SeivaConsole, host, { transport: makeTransport(mock), confirm });
  await settle();
  const one = (selector: string): HTMLInputElement => {
    const el = host.querySelector(selector);
    assert.ok(el, `${selector} is on the page`);
    return el as HTMLInputElement;
  };
  const type = async (selector: string, value: string, event = "change"): Promise<void> => {
    one(selector).value = value;
    fire(one(selector), event);
    await settle();
  };
  const act = async (selector: string, event = "click"): Promise<void> => {
    fire(one(selector), event);
    await settle();
  };
  const message = (): string => one(".rowmsg").textContent ?? "";
  return { host, sent, one, type, act, message, last: () => sent.at(-1)! };
}
const ALL = { view: true, create: true, change: true, delete: true };
const disk = { disk: 7, id: 99, name: "a", quota: 5, note: null };

test("a facade under a parent asks for it first, then lists, creates, edits, clears and deletes", async () => {
  const c = await disksConsole(ALL, (call) => (call.startsWith("GET") ? [disk] : call.startsWith("DELETE") ? undefined : disk));
  assert.equal(c.sent.length, 0, "nothing is asked before the project is known");
  assert.match(c.message(), /fill in project/);

  await c.type('[data-parent="project"]', "p/1");
  const path = "/v1/projects/p%2F1/disks";
  assert.equal(c.last().call, `GET ${path}`);
  assert.equal(c.sent.length, 1);

  // The parent is not asked for again in the form, and a number goes as a number.
  assert.equal(c.host.querySelectorAll('form.create [data-k="project"]').length, 0);
  c.one('form.create [data-k="name"]').value = "b";
  c.one('form.create [data-k="gib"]').value = "20";
  await c.act("form.create", "submit");
  assert.deepEqual(c.sent.at(-2), { call: `POST ${path}`, query: "", body: { name: "b", gib: 20 } });
  assert.equal(c.last().call, `GET ${path}`, "the list is asked for again");

  // The record is named by the field the path names, `disk`, and not by `id`.
  await c.act("[data-edit]");
  assert.equal(c.one('form.edit [data-k="quota"]').value, "5");
  c.one('form.edit [data-k="note"]').value = "123";
  await c.act("form.edit", "submit");
  assert.deepEqual(c.sent.at(-2), { call: `PATCH ${path}/7`, query: "", body: { name: "a", note: "123" } });
  assert.equal(c.message(), "saved");

  await c.act("[data-edit]");
  c.one('form.edit [data-clear="quota"]').checked = true;
  await c.act("form.edit", "submit");
  assert.deepEqual(c.sent.at(-2)!.body, { name: "a", quota: null });

  await c.act("[data-delete]");
  assert.deepEqual(c.sent.at(-2), { call: `DELETE ${path}/7`, query: "", body: undefined });
  assert.equal(c.message(), "deleted");
});

test("nothing is deleted without a yes, and an edit can be left", async () => {
  const c = await disksConsole(ALL, () => [disk], () => false);
  await c.type('[data-parent="project"]', "p");
  await c.act("[data-delete]");
  await c.act("[data-edit]");
  await c.act("[data-cancel]");
  assert.equal(c.host.querySelectorAll("form.edit").length, 0);
  assert.equal(c.sent.length, 1, "only the list was asked for");
});

test("the caller sees only what the registry says it may do", async () => {
  const c = await disksConsole({ view: true, create: false, change: false, delete: false }, () => [disk]);
  await c.type('[data-parent="project"]', "p");
  assert.equal(c.host.querySelectorAll("tbody tr").length, 1);
  assert.equal(c.host.querySelectorAll("form.create, [data-edit], [data-delete]").length, 0);
});

test("the server searches, orders and pages", async () => {
  const c = await disksConsole(ALL, () => [disk, { ...disk, disk: 8 }]);
  await c.type('[data-parent="project"]', "p");
  assert.equal(c.last().query, "order=name&page=0&page_size=2");
  assert.ok(c.one("[data-prev]").hasAttribute("disabled"));
  await c.act("[data-next]");
  assert.equal(c.last().query, "order=name&page=1&page_size=2");
  await c.act('[data-col="name"]');
  assert.equal(c.last().query, "order=name&desc=true&page=0&page_size=2");
  assert.equal(c.one('[data-col="name"]').getAttribute("aria-sort"), "descending");
  await c.type('input[type="search"]', "x y", "input");
  assert.equal(c.last().query, "search=x+y&order=name&desc=true&page=0&page_size=2");
  assert.equal(c.sent.length, 4, "each change asks once");
});

test("a slow answer of another parent does not replace the rows", async () => {
  let release = (): void => {};
  const slow = new Promise<void>((r) => (release = r));
  const c = await disksConsole(ALL, async (call) => {
    if (call.includes("/slow/")) await slow;
    return [{ ...disk, name: call.includes("/slow/") ? "old" : "new" }];
  });
  await c.type('[data-parent="project"]', "slow");
  await c.type('[data-parent="project"]', "fast");
  release();
  await settle();
  assert.match(c.one("tbody").textContent ?? "", /new/);
  assert.doesNotMatch(c.one("tbody").textContent ?? "", /old/);
});

test("a facade with no list gives each operation a form with its fields", async () => {
  const calls: { url: string; body: unknown }[] = [];
  const reply = (data: unknown) => ({ ok: true, status: 200, statusText: "OK", text: async () => JSON.stringify(data) });
  const mock = (async (input: unknown, init?: RequestInit) => {
    const url = String(input);
    if (url === "/admin/registry.json") {
      return reply({ resources: [{ namespace: "a", resource: "keys", label: "Keys", facade: "Keys", version: "v1", can: ALL }] });
    }
    if (url === "/admin/openapi.json") {
      const op = {
        operationId: "keys_rotate",
        parameters: [...inPath("key"), { name: "force", in: "query", schema: { type: "boolean" } }],
        ...json({ days: { type: "integer" } }),
      };
      return reply({ paths: { "/v1/keys/{key}/rotate": { post: op } } });
    }
    calls.push({ url, body: JSON.parse(String(init?.body)) });
    return reply({ done: true });
  }) as unknown as typeof fetch;
  const host = body();
  mount(SeivaConsole, host, { transport: makeTransport(mock) });
  await settle();
  const form = host.querySelector("form.op")!;
  const set = (k: string, v: string): void => {
    (form.querySelector(`[data-k="${k}"]`) as HTMLInputElement).value = v;
  };
  set("days", "30");
  fire(form, "submit");
  await settle();
  assert.match(form.querySelector(".out")!.textContent ?? "", /fill in key/);
  assert.equal(calls.length, 0, "a path with a hole is not sent");
  set("key", "a b");
  set("force", "true");
  fire(form, "submit");
  await settle();
  assert.deepEqual(calls, [{ url: "/v1/keys/a%20b/rotate?force=true", body: { days: 30 } }]);
  assert.match(form.querySelector(".out")!.textContent ?? "", /"done": true/);
});
