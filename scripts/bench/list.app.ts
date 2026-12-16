// Keyed-list workload for scripts/bench/list.mjs: 10 000 rows through `list()`.
// Each operation reports wall time (synchronous work + forced layout) and the
// number of DOM nodes added/removed by a MutationObserver. The time depends on the
// machine; the mutation count does not, so it is the number to compare across runs.
import { signal, batch } from "@dxjs/core";
import { html, render, list } from "@dxjs/dom";

type Row = { id: number; label: ReturnType<typeof signal<string>> };

let nextId = 1;
const rows = signal<Row[]>([]);
const make = (n: number): Row[] =>
  Array.from({ length: n }, () => {
    const id = nextId++;
    return { id, label: signal("row " + id) };
  });

const host = document.getElementById("app") as HTMLElement;
render(
  html`<table><tbody>${list(
    () => rows(),
    (r) => r.id,
    (r) => html`<tr><td>${r.id}</td><td>${() => r.label()}</td></tr>`,
  )}</tbody></table>`,
  host,
);

interface Sample {
  ms: number;
  added: number;
  removed: number;
  text: number;
}

function measure(fn: () => void): Sample {
  const mo = new MutationObserver(() => {});
  mo.observe(host, { childList: true, subtree: true, characterData: true });
  const t0 = performance.now();
  fn();
  void document.body.offsetHeight; // force layout so the time includes it
  const ms = performance.now() - t0;
  const records = mo.takeRecords();
  mo.disconnect();
  let added = 0;
  let removed = 0;
  let text = 0;
  for (const r of records) {
    if (r.type === "characterData") text++;
    added += r.addedNodes.length;
    removed += r.removedNodes.length;
  }
  return { ms, added, removed, text };
}

const ops = {
  create10k: () => measure(() => rows.set(make(10_000))),
  update10th: () =>
    measure(() =>
      batch(() => {
        const r = rows();
        for (let i = 0; i < r.length; i += 10) r[i].label.set(r[i].label() + " !");
      }),
    ),
  swapRows: () =>
    measure(() => {
      const r = rows().slice();
      const a = r[1];
      r[1] = r[r.length - 2];
      r[r.length - 2] = a;
      rows.set(r);
    }),
  removeOne: () => measure(() => rows.set(rows().filter((_, i) => i !== 5000))),
  append1k: () => measure(() => rows.set([...rows(), ...make(1_000)])),
  clear: () => measure(() => rows.set([])),
};

(window as unknown as { bench: unknown }).bench = {
  ops,
  rowCount: () => host.getElementsByTagName("tr").length,
  heapMB: () => {
    const m = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    return m ? m.usedJSHeapSize / 1048576 : null;
  },
};
