// The fields of a form: one input for each property or parameter in the contract, and
// how they are read back. Every value reaches the page through an attribute or as text.

import { html, type TemplateResult } from "@dxjs/dom";
import { buildBody, kindOf, parseField, type FieldInput, type JsonSchema } from "./contract.ts";

export interface FieldOptions {
  /** What the record holds; undefined in a form that starts empty. */
  value?: unknown;
  required?: boolean;
  readonly?: boolean;
}

function control(name: string, type: string, o: FieldOptions): TemplateResult {
  const empty = o.value === undefined || o.value === null;
  const ro = !!o.readonly;
  if (type === "object" || type === "array") {
    const json = empty ? "" : JSON.stringify(o.value);
    return html`<textarea class="dx-input dx-textarea" rows="3" data-k=${name} data-type=${type} placeholder=${"JSON " + type} ?readonly=${ro} .value=${json}></textarea>`;
  }
  if (type === "boolean" && o.required && empty) {
    return html`<span class="dx-check"><input type="checkbox" class="dx-check-input" data-k=${name} data-type=${type} /><span class="dx-check-box" aria-hidden="true"></span></span>`;
  }
  if (type === "boolean") {
    // Three states: a field left out is not `false`.
    const now = empty ? "" : String(o.value);
    const options = ["", "true", "false"].map(
      (v) => html`<option value=${v} ?selected=${v === now}>${v || "—"}</option>`,
    );
    return html`<select class="dx-input" data-k=${name} data-type=${type}>${options}</select>`;
  }
  const numeric = type === "integer" || type === "number";
  return html`<input class="dx-input" type=${numeric ? "number" : "text"} step=${numeric ? "any" : false} data-k=${name} data-type=${type} placeholder=${type} ?readonly=${ro} value=${empty ? "" : String(o.value)} />`;
}

/** One labelled field, with a box to clear it when the contract lets it be `null`. */
export function field(name: string, schema: JsonSchema, o: FieldOptions = {}): TemplateResult {
  const { type, clearable } = kindOf(schema);
  const label = name || "body";
  return html`<label>${label} (${type}) ${control(name, type, o)}</label>
    ${clearable ? html`<div class="dx-check">
      <input type="checkbox" class="dx-check-input" data-clear=${name} aria-label=${"clear " + label} />
      <span class="dx-check-box" aria-hidden="true"></span><span>clear ${label}</span>
    </div>` : ""}`;
}

/** Read the fields under `root`. */
function readFields(root: Element): FieldInput[] {
  const boxes = new Map<string, boolean>();
  root.querySelectorAll("[data-clear]").forEach((node) => {
    const el = node as HTMLInputElement;
    boxes.set(el.dataset.clear ?? "", el.checked);
  });
  return [...root.querySelectorAll("[data-k]")].map((node) => {
    const el = node as HTMLInputElement;
    const name = el.dataset.k ?? "";
    const type = el.dataset.type ?? "string";
    return {
      name,
      type,
      value: el.type === "checkbox" ? el.checked : parseField(type, el.value),
      clearable: boxes.has(name),
      clear: boxes.get(name) ?? false,
    };
  });
}

/** The body that the fields under `root` make; see {@link buildBody}. */
export function collect(root: Element, loaded?: Record<string, unknown>): unknown {
  return buildBody(readFields(root), loaded);
}

/** The values of the path or the query fields of a form. */
export function collectParams(form: Element, where: "path" | "query"): Record<string, unknown> {
  const root = form.querySelector(`[data-in="${where}"]`);
  const values = (root ? readFields(root) : []).filter((f) => f.value !== undefined);
  return Object.fromEntries(values.map((f) => [f.name, f.value]));
}
