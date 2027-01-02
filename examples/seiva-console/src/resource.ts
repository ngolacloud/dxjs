// The page of one resource: the admin table when it has a `list` operation (search,
// order, pages, create, edit and delete, all through the contract), or else one form
// for each operation. A facade under a parent asks for the parent first.

import { signal, untrack } from "@dxjs/core";
import { html, type TemplateResult } from "@dxjs/dom";
import type { Transport } from "@dxjs/transport";
import { card } from "@dxjs/ui";
import type { SeivaError } from "@dxjs/seiva";
import {
  bodySchema,
  classifyOps,
  fillPath,
  opsForResource,
  paramFields,
  pathNames,
  type Classified,
  type ClassifiedOp,
  type OpenApiSpec,
} from "./contract.ts";
import { callOp, type AdminResource } from "./api.ts";
import { collect, collectParams, field } from "./fields.ts";

type Row = Record<string, unknown>;

/** What a page needs from the console around it. */
export interface Env {
  transport: Transport;
  token: () => string;
  /** Asks before a record is deleted. */
  confirm: (question: string) => boolean;
}

const isSeivaError = (e: unknown): e is SeivaError =>
  !!e && typeof e === "object" && (e as { name?: string }).name === "SeivaError";

/** A user-facing description of a failure: for a SeivaError, the message plus any
 *  per-field errors and the trace ref; otherwise the raw string. */
export function describe(prefix: string, e: unknown): string {
  if (!isSeivaError(e)) return `${prefix}: ${e instanceof Error ? e.message : String(e)}`;
  const lines = [`${prefix}: ${e.message}`];
  if (e.fields) for (const [k, v] of Object.entries(e.fields)) lines.push(`• ${k}: ${v}`);
  if (e.traceId) lines.push(`(ref ${e.traceId})`);
  return lines.join("\n");
}

const call = (env: Env, o: ClassifiedOp, path: string, body?: unknown): Promise<unknown> =>
  callOp(env.transport, o.method, path, body, env.token());

interface FormOptions {
  /** The parent's values, which the page already asks for. */
  parent?: Record<string, string>;
  parentNames?: string[];
  after?: () => void;
}

/** A form for one operation: its path, its query and its body. */
function operationForm(env: Env, o: ClassifiedOp, opts: FormOptions = {}): TemplateResult {
  const out = signal("");
  const schema = bodySchema(o.op);
  const needed = schema?.required ?? [];
  const group = (where: string, fields: TemplateResult[]): TemplateResult | string =>
    fields.length ? html`<div class="fields" data-in=${where}>${fields}</div>` : "";
  const path = paramFields(o.op, "path").filter(([n]) => !opts.parentNames?.includes(n));
  const body = schema?.properties
    ? Object.entries(schema.properties).map(([n, s]) => field(n, s, { required: needed.includes(n) }))
    : schema?.type && schema.type !== "object"
      ? [field("", schema, { required: true })]
      : [];

  const send = (form: Element): Promise<unknown> => {
    const url = fillPath(o.path, { ...opts.parent, ...collectParams(form, "path") });
    const query = new URLSearchParams(
      Object.entries(collectParams(form, "query")).map(([k, v]) => [k, String(v)]),
    ).toString();
    const fields = form.querySelector('[data-in="body"]');
    return call(env, o, query ? `${url}?${query}` : url, schema ? (fields ? collect(fields) : {}) : undefined);
  };
  const onSubmit = async (ev: Event): Promise<void> => {
    ev.preventDefault();
    out.set("…");
    try {
      const answer = await send(ev.target as Element);
      out.set(answer === null || answer === undefined ? "ok" : `ok\n${JSON.stringify(answer, null, 2)}`);
      opts.after?.();
    } catch (e) {
      out.set(describe("failed", e));
    }
  };
  const verb = o.method.toUpperCase();
  return html`<form class=${opts.after ? "op create" : "op"} @submit=${onSubmit}>
    <div class="sig"><span class="m">${verb}</span><span class="path">${o.path}</span></div>
    ${group("path", path.map(([n, s]) => field(n, s, { required: true })))}
    ${group("query", paramFields(o.op, "query").map(([n, s]) => field(n, s)))}
    ${group("body", body)}
    <button type="submit" class="dx-btn is-primary">${opts.after ? "Create" : "Send"}</button>
    <div class="out">${() => out()}</div>
  </form>`;
}

const text = (v: unknown): string =>
  v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);

/** The admin table of a resource that has a `list` operation. */
function tablePage(env: Env, r: AdminResource, k: Classified, list: ClassifiedOp): TemplateResult {
  const columns = r.list_fields?.length ? r.list_fields : ["id"];
  const orderable = r.ordering ?? [];
  const searchable = r.search_fields ?? [];
  const parentNames = pathNames(k.base ?? "");
  const parent: Record<string, string> = {};

  // What the list is asked for. The server searches, orders and pages (Seiva ADR 0009).
  const ask = { search: "", page: 0, size: r.page_size && r.page_size > 0 ? r.page_size : 25 };
  const order = signal({ by: orderable[0] ?? "", desc: false });
  // What it answered.
  const rows = signal<Row[]>([]);
  const page = signal(0);
  const more = signal(false);
  const msg = signal("");
  const editing = signal<Row | null>(null);

  // Only the last refresh may write rows: a slower one could be of another parent.
  let turn = 0;
  const refresh = async (said = ""): Promise<void> => {
    const mine = ++turn;
    const show = (found: Row[], message: string): void => {
      editing.set(null);
      rows.set(found);
      page.set(ask.page);
      more.set(found.length >= ask.size);
      msg.set(message);
    };
    try {
      const q = new URLSearchParams();
      if (ask.search) q.set("search", ask.search);
      const { by, desc } = order();
      if (by) q.set("order", by);
      if (by && desc) q.set("desc", "true");
      q.set("page", String(ask.page));
      q.set("page_size", String(ask.size));
      const answer = await call(env, list, `${fillPath(list.path, parent)}?${q}`);
      if (mine !== turn) return;
      const found = Array.isArray(answer) ? (answer as Row[]) : [];
      show(found, said || (found.length ? "" : ask.page > 0 ? "no more records" : "no records yet"));
    } catch (e) {
      if (mine === turn) show([], describe("could not list", e));
    }
  };
  const restart = (): void => {
    ask.page = 0;
    void refresh();
  };
  const turnPage = (by: number): void => {
    ask.page += by;
    void refresh();
  };
  const orderBy = (col: string): void => {
    order.set({ by: col, desc: order().by === col && !order().desc });
    restart();
  };

  // An operation on one record. The path's own name for it (`{id}`, `{name}`) is one of
  // its fields, or else it is the `id`.
  const callItem = async (o: ClassifiedOp, item: Row, body?: unknown): Promise<unknown> => {
    const values: Row = { ...parent };
    for (const name of pathNames(o.path)) {
      if (!parentNames.includes(name)) values[name] = item[name] ?? item.id;
    }
    return call(env, o, fillPath(o.path, values), body);
  };
  const remove = async (o: ClassifiedOp, item: Row): Promise<void> => {
    if (!env.confirm("Delete this record?")) return;
    try {
      await callItem(o, item, bodySchema(o.op) ? { id: item.id } : undefined);
      await refresh("deleted");
    } catch (e) {
      msg.set(describe("delete failed", e));
    }
  };
  const save = async (o: ClassifiedOp, item: Row, form: Element): Promise<void> => {
    try {
      await callItem(o, item, collect(form, item));
      await refresh("saved");
    } catch (e) {
      msg.set(describe("save failed", e));
    }
  };

  const change = r.can?.change ? k.update : undefined;
  const del = r.can?.delete ? k.delete : undefined;
  const showRow = (item: Row): TemplateResult => html`<tr>
    ${columns.map((c) => html`<td>${text(item[c])}</td>`)}
    <td>
      ${change ? html`<button type="button" class="dx-btn" data-edit @click=${() => editing.set(item)}>Edit</button>` : ""}
      ${del ? html`<button type="button" class="dx-btn is-danger" data-delete @click=${() => void remove(del, item)}>Delete</button>` : ""}
    </td>
  </tr>`;
  const editRow = (o: ClassifiedOp, item: Row): TemplateResult => {
    const schema = bodySchema(o.op);
    // `id` and `version` ride along read-only: `version` is the token the server checks
    // for a concurrent change, so it must be the value that was loaded.
    const inputs = Object.entries(schema?.properties ?? {}).map(([n, s]) =>
      field(n, s, {
        value: item[n],
        required: schema?.required?.includes(n),
        readonly: n === "id" || n === "version",
      }),
    );
    const onSubmit = (ev: Event): void => {
      ev.preventDefault();
      void save(o, item, ev.target as Element);
    };
    return html`<tr><td colspan=${columns.length + 1}>
      <form class="op edit" @submit=${onSubmit}>
        <div class="fields">${inputs}</div>
        <button type="submit" class="dx-btn is-primary" data-save>Save</button>
        <button type="button" class="dx-btn" data-cancel @click=${() => editing.set(null)}>Cancel</button>
      </form>
    </td></tr>`;
  };

  const heading = (c: string): TemplateResult => {
    if (!orderable.includes(c)) return html`<th>${c}</th>`;
    const arrow = (): string => (order().by !== c ? "" : order().desc ? "▼" : "▲");
    const sorted = (): string => (order().by !== c ? "none" : order().desc ? "descending" : "ascending");
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      orderBy(c);
    };
    return html`<th class="is-sortable" tabindex="0" data-col=${c} aria-sort=${sorted} @click=${() => orderBy(c)} @keydown=${onKey}>${c}<span class="dx-arrow" aria-hidden="true">${arrow}</span></th>`;
  };
  const parentInput = (name: string): TemplateResult => {
    const onChange = (ev: Event): void => {
      parent[name] = (ev.target as HTMLInputElement).value.trim();
      restart();
    };
    return html`<label>${name} <input class="dx-input" data-parent=${name} @change=${onChange} /></label>`;
  };
  const onSearch = (ev: Event): void => {
    ask.search = (ev.target as HTMLInputElement).value;
    restart();
  };

  void refresh();
  const create = r.can?.create ? k.create : undefined;
  return html`<div class="res" data-resource=${r.resource}>
    ${parentNames.length ? card({ body: html`<div class="op"><div class="fields">${parentNames.map(parentInput)}</div></div>` }) : ""}
    ${create ? card({ body: operationForm(env, create, { parent, parentNames, after: () => void refresh() }) }) : ""}
    <section class="dx-card">
      <div class="dx-card-head"><h2 class="dx-card-title">${r.label}</h2></div>
      ${searchable.length
        ? html`<div class="dx-tbl-toolbar"><div class="dx-tbl-search">
            <input type="search" placeholder=${"search " + searchable.join(", ")} aria-label=${"search " + r.label} @input=${onSearch} />
          </div></div>`
        : ""}
      <div class="dx-tbl-wrap">
        <table class="dx-tbl" aria-label=${r.label}>
          <thead><tr>${columns.map(heading)}<th></th></tr></thead>
          <tbody>${() => html`${rows().map((item) => (change && editing() === item ? editRow(change, item) : showRow(item)))}`}</tbody>
        </table>
      </div>
      <div class="dx-tbl-foot">
        <span class="rowmsg" role="status">${() => msg()}</span>
        <div class="dx-spacer"></div>
        <button type="button" class="dx-btn" data-prev ?disabled=${() => page() === 0} @click=${() => turnPage(-1)}>‹ Prev</button>
        <span>${() => `page ${page() + 1}`}</span>
        <button type="button" class="dx-btn" data-next ?disabled=${() => !more()} @click=${() => turnPage(1)}>Next ›</button>
      </div>
    </section>
  </div>`;
}

/** One form for each operation that the caller may use. */
function operationsPage(env: Env, r: AdminResource, spec: OpenApiSpec): TemplateResult {
  // Hide the writes the caller lacks; the server still enforces.
  const writes = !!(r.can && (r.can.create || r.can.change));
  const ops = opsForResource(spec, r).filter((o) => o.method === "get" || writes);
  return html`<div class="res" data-resource=${r.resource}>
    ${card({
      title: r.label,
      body: ops.length
        ? html`${ops.map((o) => operationForm(env, o))}`
        : html`<div class="op muted">No operations available to you for this resource.</div>`,
    })}
  </div>`;
}

/** The page of a resource. Building it reads signals of its own, and none of them may
 *  become a reason to build it again. */
export function resourcePage(env: Env, r: AdminResource, spec: OpenApiSpec): TemplateResult {
  return untrack(() => {
    const k = classifyOps(spec, r);
    return k.list && r.can?.view ? tablePage(env, r, k, k.list) : operationsPage(env, r, spec);
  });
}
