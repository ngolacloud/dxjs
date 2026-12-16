import { signal, batch } from "@dxjs/core";
import { html, render, list } from "@dxjs/dom";
type Row = { id: number; label: ReturnType<typeof signal<string>> };
let nextId = 1;
const rows = signal<Row[]>([]);
const make = (n: number): Row[] => Array.from({ length: n }, () => ({ id: nextId++, label: signal("row " + nextId) }));
const app = html`<table><tbody>${list(() => rows(), (r) => r.id, (r) => html`<tr><td>${r.id}</td><td>${() => r.label()}</td></tr>`)}</tbody></table>`;
render(app, document.getElementById("app")!);
const t = (fn: () => void) => { const s = performance.now(); fn(); document.body.offsetHeight; return performance.now() - s; };
(window as any).bench = {
  create10k: () => t(() => rows.set(make(10000))),
  update10th: () => t(() => batch(() => { const r = rows(); for (let i = 0; i < r.length; i += 10) r[i].label.set(r[i].label() + " !"); })),
  swap: () => t(() => { const r = rows().slice(); const a = r[1]; r[1] = r[r.length - 2]; r[r.length - 2] = a; rows.set(r); }),
  clear: () => t(() => rows.set([])),
  heap: () => (performance as any).memory?.usedJSHeapSize ?? null,
  nodes: () => document.getElementsByTagName("tr").length,
};
