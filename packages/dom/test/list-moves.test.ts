// Keyed list(): a change moves only the rows whose place changed (Gate zero N2,
// PF-03). Before, every update re-inserted every row: swapping two rows of 10 000
// cost 10 000 insertions. The count here is of insertBefore calls on the list's
// container — each one is a DOM move (or the placement of a new row) the browser
// must lay out again.
import { body } from "./setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal } from "@dxjs/core";
import { html, list, render } from "../src/index.ts";

interface Row {
  id: string;
}

function mount(ids: string[]) {
  const host = body();
  const items = signal<Row[]>(ids.map((id) => ({ id })));
  const dispose = render(
    html`<ul>${list(
      () => items(),
      (r) => r.id,
      (r) => html`<li data-k=${r.id}>${r.id}</li>`,
    )}</ul>`,
    host,
  );
  const ul = host.querySelector("ul")!;
  let inserts = 0;
  const orig = ul.insertBefore.bind(ul);
  (ul as { insertBefore: unknown }).insertBefore = <T extends Node>(n: T, ref: Node | null): T => {
    inserts++;
    return orig(n, ref);
  };
  const order = (): string[] => [...ul.querySelectorAll("li")].map((li) => li.getAttribute("data-k")!);
  const node = (k: string): Element => ul.querySelector(`[data-k="${k}"]`)!;
  const set = (next: string[]): number => {
    inserts = 0;
    items.set(next.map((id) => ({ id })));
    return inserts;
  };
  return { order, node, set, dispose };
}

const range = (n: number): string[] => Array.from({ length: n }, (_, i) => `r${i}`);

test("the same order again moves nothing", () => {
  const l = mount(range(50));
  assert.equal(l.set(range(50)), 0);
  assert.deepEqual(l.order(), range(50));
  l.dispose();
});

test("swapping two rows of 1000 moves at most those two", () => {
  const ids = range(1000);
  const l = mount(ids);
  const a = l.node("r1");
  const b = l.node("r998");
  const next = ids.slice();
  [next[1], next[998]] = [next[998]!, next[1]!];
  const moves = l.set(next);
  assert.ok(moves <= 2, `swap made ${moves} moves`);
  assert.deepEqual(l.order(), next);
  assert.equal(l.node("r1"), a, "the moved rows are the same nodes");
  assert.equal(l.node("r998"), b);
  l.dispose();
});

test("bringing the last row to the front moves one row", () => {
  const ids = range(500);
  const l = mount(ids);
  const next = [ids[499]!, ...ids.slice(0, 499)];
  assert.equal(l.set(next), 1);
  assert.deepEqual(l.order(), next);
  l.dispose();
});

test("sending the first row to the back moves one row", () => {
  const ids = range(500);
  const l = mount(ids);
  const next = [...ids.slice(1), ids[0]!];
  assert.equal(l.set(next), 1);
  assert.deepEqual(l.order(), next);
  l.dispose();
});

test("removing a row moves nothing; adding one places only it", () => {
  const ids = range(100);
  const l = mount(ids);
  const without = ids.filter((k) => k !== "r40");
  assert.equal(l.set(without), 0);
  assert.deepEqual(l.order(), without);
  const prepended = ["new", ...without];
  assert.equal(l.set(prepended), 1);
  assert.deepEqual(l.order(), prepended);
  const appended = [...prepended, "tail"];
  assert.equal(l.set(appended), 1);
  assert.deepEqual(l.order(), appended);
  l.dispose();
});

test("reversing is correct (and moves no more than n - 1 rows)", () => {
  const ids = range(64);
  const l = mount(ids);
  const next = ids.slice().reverse();
  assert.ok(l.set(next) <= 63);
  assert.deepEqual(l.order(), next);
  l.dispose();
});

test("random edits: order and row identity always match the data", () => {
  // A fixed-seed generator, so a failure replays.
  let seed = 0x2f6b1d;
  const rnd = (n: number): number => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed % n;
  };
  let ids = range(40);
  let fresh = 0;
  const l = mount(ids);
  const nodes = new Map<string, Element>(ids.map((k) => [k, l.node(k)]));
  for (let step = 0; step < 300; step++) {
    const next = ids.slice();
    const op = rnd(4);
    if (op === 0 && next.length > 1) next.splice(rnd(next.length), 1);
    else if (op === 1) next.splice(rnd(next.length + 1), 0, `n${fresh++}`);
    else if (op === 2 && next.length > 1) {
      const [x] = next.splice(rnd(next.length), 1);
      next.splice(rnd(next.length + 1), 0, x!);
    } else {
      for (let i = next.length - 1; i > 0; i--) {
        const j = rnd(i + 1);
        [next[i], next[j]] = [next[j]!, next[i]!];
      }
    }
    const moves = l.set(next);
    assert.deepEqual(l.order(), next, `step ${step}: DOM order`);
    assert.ok(moves <= next.length, `step ${step}: ${moves} moves for ${next.length} rows`);
    for (const k of next) {
      if (nodes.has(k)) assert.ok(l.node(k) === nodes.get(k), `step ${step}: row ${k} kept its node`);
      else nodes.set(k, l.node(k));
    }
    for (const k of ids) if (!next.includes(k)) nodes.delete(k);
    ids = next;
  }
  l.dispose();
});

test("a duplicate key shows its first row once and says so", (t) => {
  const warned: unknown[][] = [];
  t.mock.method(console, "warn", (...args: unknown[]) => void warned.push(args));
  const l = mount(["a", "b", "a", "c"]);
  assert.deepEqual(l.order(), ["a", "b", "c"]);
  assert.equal(warned.length, 1, "one warning for the one duplicate");
  assert.match(String(warned[0]![0]), /duplicate key/);
  assert.equal(warned[0]![1], "a", "the warning names the key");
  l.set(["c", "a", "b", "a"]);
  assert.deepEqual(l.order(), ["c", "a", "b"]);
  l.dispose();
});

test("new rows are inserted front to back (an <option> keeps its selection)", () => {
  // Insertion order is observable: in a single <select>, the option with
  // selectedness that comes LAST in tree order when the options are inserted
  // wins. Inserted back to front, a later option took the selection away from
  // the one marked .selected — the pagination page-size picker showed 50 for 25.
  const host = body();
  const sizes = signal([10, 25, 50]);
  const dispose = render(
    html`<select>${list(
      () => sizes(),
      (n) => n,
      (n) => html`<option value=${String(n)} .selected=${n === 25}>${String(n)}</option>`,
    )}</select>`,
    host,
  );
  const select = host.querySelector("select")!;
  assert.equal(select.value, "25");
  const seen: string[] = [];
  const orig = select.insertBefore.bind(select);
  (select as { insertBefore: unknown }).insertBefore = <T extends Node>(n: T, ref: Node | null): T => {
    seen.push((n as unknown as Element).getAttribute?.("value") ?? "?");
    return orig(n, ref);
  };
  sizes.set([10, 25, 50, 100, 200]);
  assert.deepEqual(seen, ["100", "200"], "appended rows go in, in order");
  assert.equal(select.value, "25");
  dispose();
});
