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

test("appShell groups nav items, keeps bare items alongside, and preserves the caller's order", () => {
  const host = body();
  render(
    appShell({
      brand: "Delonix UI",
      nav: [
        { label: "Overview", active: true },
        { label: "Compute", items: [{ label: "Containers" }, { label: "Machines" }] },
        { label: "Govern", items: [{ label: "Audit" }] },
      ],
      content: html`<p>c</p>`,
    }),
    host,
  );
  // Two groups, one bare item, four items in all.
  const groups = [...host.querySelectorAll(".dx-nav-group")].map((g) => g.textContent!.trim());
  assert.deepEqual(groups, ["Compute", "Govern"]);
  assert.equal(host.querySelectorAll(".dx-nav-item").length, 4);
  // Each item sits inside its own group, not merely somewhere in the nav: this
  // is what a flat `NavItem[]` could never express.
  const sections = host.querySelectorAll(".dx-nav-section");
  assert.equal(sections.length, 2);
  assert.deepEqual(
    [...sections[0]!.querySelectorAll(".dx-nav-item")].map((b) => b.textContent!.trim()),
    ["Containers", "Machines"],
  );
  assert.deepEqual(
    [...sections[1]!.querySelectorAll(".dx-nav-item")].map((b) => b.textContent!.trim()),
    ["Audit"],
  );
  // The bare item is still a direct child of the nav, and comes first.
  const nav = host.querySelector(".dx-nav")!;
  assert.equal(nav.children[0]!.className, "dx-nav-item is-active");
  // A group is named for a screen reader even though its label is decoration.
  assert.equal(sections[0]!.getAttribute("role"), "group");
  assert.equal(sections[0]!.getAttribute("aria-label"), "Compute");
});

test("the full-width header puts the brand in the bar, over the nav pane", () => {
  const host = body();
  render(
    appShell({
      brand: "Delonix UI",
      header: "full-width",
      nav: [{ label: "Cluster", active: true }, { label: "Ambientes" }],
      content: html`<p>c</p>`,
    }),
    host,
  );
  const shell = host.querySelector(".dx-shell")!;
  assert.ok(shell.classList.contains("is-header-full"));

  // The bar is a CHILD OF THE SHELL, not of `.dx-main`: that is the whole
  // difference, because only a child of the grid can span its columns. Asserted
  // through the tree rather than with `:scope >`, which this DOM does not
  // implement — and the parent is the stronger claim anyway.
  const bar = host.querySelector(".dx-top")!;
  // `assert.ok(a === b)` and not `assert.equal(a, b)`: on failure the latter
  // builds a diff of two whole DOM trees, which exhausts the heap and kills the
  // process with no message at all. Measured — it is what made the first run of
  // this very check die three times before the cause was found.
  assert.ok(bar.parentElement === shell, "the top bar is not a direct child of the shell");
  assert.equal(host.querySelectorAll(".dx-main").length, 0);
  // The grid's four areas are all direct children, in reading order.
  assert.deepEqual(
    [...shell.children].map((e) => e.className.split(" ")[0]),
    ["dx-nav-backdrop", "dx-top", "dx-side", "dx-content"],
  );

  // The brand is inside the bar and NOT inside the navigation pane.
  assert.equal(bar!.querySelector(".dx-brand")!.textContent, "Delonix UI");
  assert.equal(host.querySelector(".dx-side .dx-brand"), null);

  // The pane still holds the navigation, and the content is still rendered.
  assert.equal(host.querySelectorAll(".dx-side .dx-nav-item").length, 2);
  assert.equal(host.querySelector(".dx-content")!.textContent, "c");

  // The order inside the bar is burger, brand, then everything else — a brand
  // after the search would read as a page title.
  const inBar = [...bar!.children].map((e) => e.className.split(" ")[0]);
  assert.deepEqual(inBar.slice(0, 2), ["dx-burger", "dx-brand"]);
});

test("the sidebar header is the default and keeps the brand in the pane", () => {
  const host = body();
  render(
    appShell({ brand: "B", nav: [{ label: "One" }], content: html`<p>c</p>` }),
    host,
  );
  const shell = host.querySelector(".dx-shell")!;
  assert.equal(shell.classList.contains("is-header-full"), false);
  assert.equal(host.querySelector(".dx-side > .dx-brand")!.textContent, "B");
  // And the bar stays inside `.dx-main`, which is what every caller written
  // before the variant depends on.
  assert.equal(host.querySelector(".dx-top")!.parentElement!.className, "dx-main");
  assert.ok(host.querySelector(".dx-main > .dx-top"));
});

test("headerActions render between the search and the user, in both shapes", () => {
  for (const header of ["sidebar", "full-width"] as const) {
    const host = body();
    render(
      appShell({
        brand: "B",
        header,
        nav: [{ label: "One" }],
        search: { placeholder: "Procurar" },
        headerActions: html`<button class="help">?</button>`,
        user: { name: "Walter", initials: "WA" },
        content: html`<p>c</p>`,
      }),
      host,
    );
    const bar = host.querySelector(".dx-top")!;
    const order = [...bar.children].map((e) => e.className.split(" ")[0]);
    const search = order.indexOf("dx-search");
    const help = order.indexOf("help");
    const user = order.indexOf("dx-user");
    assert.ok(search < help, `${header}: actions before the search`);
    assert.ok(help < user, `${header}: actions after the user`);
  }
});

test("an aside becomes a third column, and is absent when not asked for", () => {
  const withPane = body();
  render(
    appShell({
      brand: "B",
      header: "full-width",
      nav: [{ label: "One" }],
      content: html`<p>c</p>`,
      aside: html`<p class="detail">d</p>`,
    }),
    withPane,
  );
  const shell = withPane.querySelector(".dx-shell")!;
  assert.ok(shell.classList.contains("has-aside"));
  const pane = withPane.querySelector(".dx-aside")!;
  assert.ok(pane.parentElement === shell, "the pane is not a column of the grid");
  assert.equal(pane.querySelector(".detail")!.textContent, "d");

  const without = body();
  render(
    appShell({ brand: "B", header: "full-width", nav: [{ label: "One" }], content: html`<p>c</p>` }),
    without,
  );
  assert.equal(without.querySelector(".dx-shell")!.classList.contains("has-aside"), false);
  assert.equal(without.querySelector(".dx-aside"), null);
});

test("the full-width shape still groups the nav and still opens the drawer", () => {
  const host = body();
  render(
    appShell({
      brand: "B",
      header: "full-width",
      nav: [{ label: "Overview" }, { label: "Govern", items: [{ label: "Audit" }] }],
      content: html`<p>c</p>`,
    }),
    host,
  );
  const shell = host.querySelector(".dx-shell")!;
  // First: this really is the other shape. Without this line the whole test
  // passes against a shell that ignores `header` entirely — it was written
  // that way, measured against the previous source, and then fixed.
  assert.ok(host.querySelector(".dx-top")!.parentElement === shell);

  // The group rendering is shared, not re-implemented per shape.
  assert.equal(host.querySelector(".dx-nav-section")!.getAttribute("aria-label"), "Govern");

  const burger = host.querySelector(".dx-burger") as HTMLButtonElement;
  assert.equal(burger.getAttribute("aria-expanded"), "false");
  burger.click();
  assert.ok(shell.classList.contains("is-nav-open"));
  assert.equal(burger.getAttribute("aria-expanded"), "true");
  // Selecting an item closes it again, as in the sidebar shape.
  (host.querySelector(".dx-nav-item") as HTMLButtonElement).click();
  assert.equal(shell.classList.contains("is-nav-open"), false);
});

test("a flat nav renders no group at all", () => {
  const host = body();
  render(
    appShell({ brand: "B", nav: [{ label: "One" }, { label: "Two" }], content: html`<p>c</p>` }),
    host,
  );
  assert.equal(host.querySelectorAll(".dx-nav-group").length, 0);
  assert.equal(host.querySelectorAll(".dx-nav-section, .dx-nav-fold").length, 0);
  assert.equal(host.querySelectorAll(".dx-nav-item").length, 2);
});

test("a collapsible group is a details element, open unless the caller says otherwise", () => {
  const host = body();
  render(
    appShell({
      brand: "B",
      nav: [
        { label: "Shown", collapsible: true, items: [{ label: "A" }] },
        { label: "Folded", collapsible: true, open: false, items: [{ label: "B" }] },
        { label: "Static", items: [{ label: "C" }] },
      ],
      content: html`<p>c</p>`,
    }),
    host,
  );
  const folds = host.querySelectorAll("details.dx-nav-fold");
  assert.equal(folds.length, 2, "only the collapsible groups become a details");
  assert.ok(folds[0]!.hasAttribute("open"), "a collapsible group starts open");
  assert.ok(!folds[1]!.hasAttribute("open"), "open: false starts it folded");
  // The label is the summary, so folding needs no script and no inline handler.
  assert.equal(folds[0]!.querySelector("summary.dx-nav-group")!.textContent!.trim(), "Shown");
  // A folded group still renders its items: `details` hides them, the DOM keeps
  // them, so the link is reachable by find-in-page and by the test.
  assert.equal(folds[1]!.querySelectorAll(".dx-nav-item").length, 1);
});

test("selecting an item inside a group fires onSelect and closes the drawer", () => {
  const host = body();
  let picked = "";
  render(
    appShell({
      brand: "B",
      nav: [{ label: "Compute", items: [{ label: "Containers", onSelect: () => (picked = "c") }] }],
      content: html`<p>c</p>`,
    }),
    host,
  );
  const shell = host.querySelector(".dx-shell")!;
  host.querySelector(".dx-burger")!.dispatchEvent(new Event("click"));
  assert.match(shell.className, /is-nav-open/, "the burger opens the drawer");
  host.querySelector(".dx-nav-section .dx-nav-item")!.dispatchEvent(new Event("click"));
  assert.equal(picked, "c");
  assert.doesNotMatch(shell.className, /is-nav-open/, "selecting closes the drawer");
});

test("a reactive nav can switch between flat and grouped", () => {
  const host = body();
  const nav = signal<Parameters<typeof appShell>[0]["nav"]>([{ label: "One" }]);
  render(appShell({ brand: "B", nav, content: html`<p>c</p>` }), host);
  assert.equal(host.querySelectorAll(".dx-nav-group").length, 0);
  nav.set([{ label: "Compute", items: [{ label: "Containers" }] }]);
  assert.equal(host.querySelectorAll(".dx-nav-group").length, 1);
  assert.equal(host.querySelectorAll(".dx-nav-item").length, 1);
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
