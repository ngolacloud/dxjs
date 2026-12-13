import { body } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal } from "@dxjs/core";
import { html, render } from "@dxjs/dom";
import { appShell, statGrid, dataTable, visibleRange } from "../src/index.ts";

interface Company {
  id: string;
  name: string;
  mrr: number;
}
const companies = (n: number): Company[] =>
  Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: `Company ${String.fromCharCode(90 - (i % 26))}${i}`, mrr: (i * 37) % 1000 }));

test("statGrid renders a tile per metric", () => {
  const host = body();
  render(statGrid([
    { label: "ACTIVE", value: "1,247", delta: "+12.4%", tone: "pos" },
    { label: "CHURN", value: "2.1%", delta: "-0.3%", tone: "neg" },
  ]), host);
  const tiles = host.querySelectorAll(".dx-stat");
  assert.equal(tiles.length, 2);
  assert.equal(host.querySelector(".dx-stat-value")!.textContent, "1,247");
  assert.ok(host.querySelector(".dx-stat-delta.is-pos"));
});

test("appShell renders brand + nav + content, and nav click fires onSelect", () => {
  const host = body();
  let picked = "";
  render(
    appShell({
      brand: "TalentPros",
      nav: [
        { label: "Overview", active: true },
        { label: "Companies", onSelect: () => (picked = "Companies") },
      ],
      content: html`<p id="c">hello</p>`,
    }),
    host,
  );
  assert.equal(host.querySelector(".dx-brand")!.textContent, "TalentPros");
  assert.equal(host.querySelectorAll(".dx-nav-item").length, 2);
  assert.ok(host.querySelector(".dx-nav-item.is-active"));
  assert.equal(host.querySelector("#c")!.textContent, "hello");
  const companiesBtn = [...host.querySelectorAll(".dx-nav-item")].find((b) => b.textContent!.includes("Companies"))!;
  companiesBtn.dispatchEvent(new Event("click"));
  assert.equal(picked, "Companies");
});

test("appShell renders the topbar and the search field together, topbar first", () => {
  const host = body();
  let typed = "";
  render(
    appShell({
      brand: "Delonix UI",
      nav: [{ label: "Overview", active: true }],
      topbar: html`<span id="env">casa-lab</span>`,
      search: { placeholder: "Procurar", onInput: (v) => (typed = v) },
      content: html`<p>c</p>`,
    }),
    host,
  );
  // Both are present: before this, whichever came second was silently dropped,
  // so a console could not keep an environment selector on screen AND search.
  const env = host.querySelector("#env");
  const field = host.querySelector<HTMLInputElement>(".dx-search input");
  assert.ok(env, "the topbar content is missing");
  assert.ok(field, "the search field is missing");
  // Order is part of the contract: the topbar sits to the left of the search.
  assert.equal(
    env!.compareDocumentPosition(field!) & 4 /* DOCUMENT_POSITION_FOLLOWING */,
    4,
    "the search field must follow the topbar",
  );
  // And the field still works.
  field!.value = "web";
  field!.dispatchEvent(new Event("input"));
  assert.equal(typed, "web");
});

test("appShell with only a topbar still puts it where the search would be", () => {
  const host = body();
  render(
    appShell({
      brand: "B",
      nav: [],
      topbar: html`<span id="only">token</span>`,
      content: html`<p>c</p>`,
    }),
    host,
  );
  assert.ok(host.querySelector("#only"), "the lone topbar is missing");
  assert.equal(host.querySelectorAll(".dx-search input").length, 0);
});

test("appShell nav reflects a reactive active selection", () => {
  const host = body();
  const active = signal("a");
  render(
    appShell({
      brand: "X",
      nav: () => [
        { label: "Alpha", active: active() === "a", onSelect: () => active.set("a") },
        { label: "Beta", active: active() === "b", onSelect: () => active.set("b") },
      ],
      content: html`<p>c</p>`,
    }),
    host,
  );
  const find = (t: string) => [...host.querySelectorAll(".dx-nav-item")].find((b) => b.textContent!.includes(t))!;
  assert.ok(find("Alpha").classList.contains("is-active"), "Alpha active initially");
  // Reactive: changing the signal moves the highlight (keyed list() would not re-render it).
  active.set("b");
  assert.ok(find("Beta").classList.contains("is-active"), "Beta active after selection");
  assert.ok(!find("Alpha").classList.contains("is-active"), "Alpha no longer active");
});

test("appShell renders a topbar slot in place of search", () => {
  const host = body();
  render(
    appShell({
      brand: "Seiva Admin",
      nav: [{ label: "Accounts", active: true }],
      topbar: html`<div class="dx-search"><input id="token" /></div>`,
      content: html`<p>body</p>`,
    }),
    host,
  );
  assert.ok(host.querySelector(".dx-top #token"), "the topbar content lives in the top bar");
});

test("dataTable paginates, searches and sorts", () => {
  const host = body();
  const rows = signal(companies(12));
  render(
    dataTable<Company>({
      title: "Companies",
      columns: [
        { key: "name", label: "Name", sortable: true },
        { key: "mrr", label: "MRR", numeric: true, sortable: true, value: (r) => r.mrr },
      ],
      rows: () => rows(),
      rowKey: (r) => r.id,
      pageSize: 5,
      debounce: 0, // this test drives search synchronously; the debounced path is covered by security-m10-*
    }),
    host,
  );

  const rowCount = () => host.querySelectorAll("tbody tr").length;
  const mrrCol = () => [...host.querySelectorAll("tbody tr")].map((tr) => Number(tr.children[1]!.textContent));

  // Page 1 shows pageSize rows.
  assert.equal(rowCount(), 5);
  assert.ok(host.querySelector(".dx-tbl-foot")!.textContent!.includes("of 12"));

  // Next page.
  const next = [...host.querySelectorAll(".dx-btn")].find((b) => b.textContent!.includes("Next"))!;
  next.dispatchEvent(new Event("click"));
  assert.equal(rowCount(), 5); // page 2 also full (12 → 5/5/2)
  next.dispatchEvent(new Event("click"));
  assert.equal(rowCount(), 2); // page 3 has the remainder

  // Sorting the MRR column makes the visible page monotonic (asc or desc).
  const mrrHeader = [...host.querySelectorAll("th.is-sortable")].find((th) => th.textContent!.includes("MRR"))!;
  mrrHeader.dispatchEvent(new Event("click"));
  const vals = mrrCol();
  const asc = vals.every((v, i) => i === 0 || vals[i - 1]! <= v);
  const desc = vals.every((v, i) => i === 0 || vals[i - 1]! >= v);
  assert.ok(asc || desc, `sorted column must be monotonic, got ${vals}`);

  // Searching narrows the rows.
  const search = host.querySelector(".dx-tbl-search input") as HTMLInputElement;
  search.value = "Company Z0";
  search.dispatchEvent(new Event("input"));
  assert.ok(rowCount() <= 2, "search narrows the result set");
});

test("visibleRange windows rows by scroll position (with overscan)", () => {
  // 1000 rows, 40px each, 400px viewport → 10 visible; overscan 4.
  const atTop = visibleRange(0, 40, 400, 1000, 4);
  assert.equal(atTop.start, 0, "no rows above the top");
  assert.equal(atTop.end, 14, "10 visible + 4 overscan below");

  // Scrolled to row 100 (scrollTop 4000).
  const mid = visibleRange(4000, 40, 400, 1000, 4);
  assert.equal(mid.start, 96, "100 - 4 overscan");
  assert.equal(mid.end, 114, "100 + 10 + 4");

  // Near the end clamps to the row count.
  const end = visibleRange(39600, 40, 400, 1000, 4);
  assert.equal(end.end, 1000, "clamped to count");

  // Empty / degenerate inputs.
  assert.deepEqual(visibleRange(0, 40, 400, 0), { start: 0, end: 0 });
  assert.deepEqual(visibleRange(0, 0, 400, 10), { start: 0, end: 0 });
});
