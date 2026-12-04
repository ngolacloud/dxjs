// @dxjs/ui labels — the kit's strings are overridable, app-wide or per call.
//
// What these tests pin down:
//  · a dataTable with NOTHING but the registry is entirely in Portuguese — no DOM
//    poking after mount, no per-call wiring;
//  · the old calls are untouched: `dataTable({columns, rows, rowKey})` still
//    compiles and still shows English;
//  · `labels` on one call beats the registry; the registry beats English.
import { body, fire } from "../../dom/test/setup.ts";
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { html, render } from "@dxjs/dom";
import { appShell, dataTable, type Column } from "../src/index.ts";
import { pagination } from "../src/pagination.ts";
import { fileUpload, formatBytes } from "../src/upload.ts";
import { tableList } from "../src/tables.ts";
import { searchFilter } from "../src/searchfilter.ts";
import { searchableSelect, datePicker, dateRangePicker, timer } from "../src/pickers.ts";
import { calendar } from "../src/calendar.ts";
import { timePicker } from "../src/timepicker.ts";
import { commandPalette } from "../src/command.ts";
import { carousel } from "../src/media.ts";
import { kanban } from "../src/kanban.ts";
import { gantt } from "../src/gantt.ts";
import { planner } from "../src/planner.ts";
import { taskPanel } from "../src/taskpanel.ts";
import { pullToRefresh } from "../src/touch.ts";
import { actionSheet, bottomSheet } from "../src/sheet.ts";
import { popconfirm } from "../src/popover.ts";
import { alert, modal, spinner } from "../src/feedback.ts";
import { navPanel, breadcrumb } from "../src/nav.ts";
import { numberInput } from "../src/numinputs.ts";
import { tagsInput } from "../src/controls.ts";
import { createToaster } from "../src/overlay.ts";
import {
  setUiLabels,
  uiLabel,
  uiLabels,
  DEFAULT_UI_LABELS,
  type UiLabels,
  type UiLabelResolver,
} from "../src/labels.ts";

// Every test starts from the built-in English.
afterEach(() => setUiLabels(null));

const toaster = createToaster();

interface Row {
  id: number;
  name: string;
  mrr: number;
}
const COLS: Column<Row>[] = [
  { key: "name", label: "Nome", sortable: true },
  { key: "mrr", label: "MRR", numeric: true },
];
const ROWS: Row[] = [
  { id: 1, name: "Ana", mrr: 10 },
  { id: 2, name: "Bento", mrr: 20 },
  { id: 3, name: "Cátia", mrr: 30 },
];

/** The Portuguese (Angola) dictionary a console would install once at start-up. */
const PT: Partial<UiLabels> = {
  searchPlaceholder: "Procurar…",
  searchLabel: "Procurar",
  tableSearchLabel: "Procurar registos",
  tableSearchLabelOf: "Procurar em {title}",
  tableLabel: "Tabela de dados",
  tableEmpty: "Nenhum registo corresponde ao filtro.",
  tableRange: "A mostrar {from} – {to} de {total}",
  tablePrev: "‹ Anterior",
  tableNext: "Seguinte ›",
  tablePageOf: "Página {page} / {count}",
  prevPage: "Página anterior",
  nextPage: "Página seguinte",
};

/** Every visible string + every aria-label/title/placeholder under `host`. */
function userFacingText(host: Element): string[] {
  const out: string[] = [];
  const walk = (el: Element): void => {
    for (const attr of ["aria-label", "title", "placeholder", "alt"]) {
      const v = el.getAttribute(attr);
      if (v) out.push(v);
    }
    for (const child of [...el.childNodes]) {
      if (child.nodeType === 3) {
        const t = child.textContent!.trim();
        if (t) out.push(t);
      } else if (child.nodeType === 1) walk(child as Element);
    }
  };
  walk(host);
  return out;
}

// --- 1. a table entirely in Portuguese, from the registry alone -------------
test("labels: setUiLabels makes a dataTable entirely Portuguese — no DOM poking", () => {
  setUiLabels(PT);
  const host = body();
  // The call passes NO labels: everything comes from the registry.
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);

  const input = host.querySelector(".dx-tbl-search input")!;
  assert.equal(input.getAttribute("placeholder"), "Procurar…");
  assert.equal(input.getAttribute("aria-label"), "Procurar registos");
  assert.equal(host.querySelector("table")!.getAttribute("aria-label"), "Tabela de dados");

  const foot = host.querySelector(".dx-tbl-foot")!;
  assert.match(foot.textContent!, /A mostrar 1 – 2 de 3/);
  assert.match(foot.textContent!, /‹ Anterior/);
  assert.match(foot.textContent!, /Seguinte ›/);
  assert.match(foot.textContent!, /Página 1 \/ 2/);
  const btns = [...foot.querySelectorAll("button")];
  assert.deepEqual(
    btns.map((b) => b.getAttribute("aria-label")),
    ["Página anterior", "Página seguinte"],
  );

  // And the hard assertion: NOTHING the user can read is one of the kit's
  // English strings, and no `{placeholder}` was left unsubstituted.
  const english = new Set<string>(Object.values(DEFAULT_UI_LABELS));
  for (const text of userFacingText(host)) {
    assert.equal(english.has(text), false, `English leaked through: ${text}`);
    assert.equal(/\{\w+\}/.test(text), false, `unsubstituted placeholder: ${text}`);
  }
});

test("labels: the Portuguese empty state replaces the English one", () => {
  setUiLabels(PT);
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: [], rowKey: (r) => r.id }), host);
  assert.equal(
    host.querySelector(".dx-tbl-empty")!.textContent!.trim(),
    "Nenhum registo corresponde ao filtro.",
  );
});

test("labels: a titled table interpolates the title into the search aria-label", () => {
  setUiLabels(PT);
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, title: "Clientes" }), host);
  assert.equal(
    host.querySelector(".dx-tbl-search input")!.getAttribute("aria-label"),
    "Procurar em Clientes",
  );
  // `title` still wins for the table's own accessible name.
  assert.equal(host.querySelector("table")!.getAttribute("aria-label"), "Clientes");
});

// --- 2. backwards compatibility --------------------------------------------
test("labels: the old call — columns/rows/rowKey only — still shows English", () => {
  const host = body();
  // Exactly the call shape that existed before `labels` was added.
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);

  const input = host.querySelector(".dx-tbl-search input")!;
  assert.equal(input.getAttribute("placeholder"), "Search…");
  assert.equal(input.getAttribute("aria-label"), "Search records");
  assert.equal(host.querySelector("table")!.getAttribute("aria-label"), "Data table");

  const foot = host.querySelector(".dx-tbl-foot")!;
  assert.match(foot.textContent!, /Showing 1 – 2 of 3/);
  assert.match(foot.textContent!, /‹ Prev/);
  assert.match(foot.textContent!, /Next ›/);
  assert.match(foot.textContent!, /Page 1 \/ 2/);
  assert.deepEqual(
    [...foot.querySelectorAll("button")].map((b) => b.getAttribute("aria-label")),
    ["Previous page", "Next page"],
  );
});

test("labels: the old pagination call still shows English, and paging still works", () => {
  const host = body();
  const seen: number[] = [];
  render(pagination({ page: 0, pageCount: 3, total: 30, pageSize: 10, labelRange: true, pageSizes: [10, 20], onPage: (p) => seen.push(p) }), host);

  assert.equal(host.querySelector("nav.dx-pg")!.getAttribute("aria-label"), "Pagination");
  assert.equal(host.querySelector(".dx-pg-prev")!.getAttribute("aria-label"), "Previous page");
  assert.equal(host.querySelector(".dx-pg-next")!.getAttribute("aria-label"), "Next page");
  assert.equal(host.querySelector(".dx-pg-range")!.textContent!.trim(), "1–10 of 30");
  assert.equal(host.querySelector(".dx-pg-size-label")!.textContent!.trim(), "Rows");
  assert.equal(host.querySelector(".dx-pg-select")!.getAttribute("aria-label"), "Rows per page");
  fire(host.querySelector(".dx-pg-next")!, "click");
  assert.deepEqual(seen, [1]);
});

test("labels: an untranslated key falls back to English (a partial dictionary is fine)", () => {
  // Only the footer range is translated.
  setUiLabels({ tableRange: "{from}–{to} de {total}" });
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);
  const foot = host.querySelector(".dx-tbl-foot")!;
  assert.match(foot.textContent!, /1–2 de 3/);
  // Untouched keys stay English.
  assert.match(foot.textContent!, /‹ Prev/);
  assert.equal(host.querySelector("table")!.getAttribute("aria-label"), "Data table");
});

// --- 3. a fully translated pager -------------------------------------------
test("labels: pagination is fully translatable from the registry", () => {
  setUiLabels({
    paginationLabel: "Paginação",
    paginationRange: "{from}–{to} de {total}",
    paginationPage: "Página {page}",
    paginationRows: "Linhas",
    paginationRowsPerPage: "Linhas por página",
    prevPage: "Página anterior",
    nextPage: "Página seguinte",
  });
  const host = body();
  render(pagination({ page: 1, pageCount: 3, total: 25, pageSize: 10, labelRange: true, pageSizes: [10, 25] }), host);

  assert.equal(host.querySelector("nav.dx-pg")!.getAttribute("aria-label"), "Paginação");
  assert.equal(host.querySelector(".dx-pg-range")!.textContent!.trim(), "11–20 de 25");
  assert.equal(host.querySelector(".dx-pg-prev")!.getAttribute("aria-label"), "Página anterior");
  assert.equal(host.querySelector(".dx-pg-next")!.getAttribute("aria-label"), "Página seguinte");
  assert.equal(host.querySelector(".dx-pg-size-label")!.textContent!.trim(), "Linhas");
  assert.equal(host.querySelector(".dx-pg-select")!.getAttribute("aria-label"), "Linhas por página");
  assert.deepEqual(
    [...host.querySelectorAll(".dx-pg-page")].map((b) => b.getAttribute("aria-label")),
    ["Página 1", "Página 2", "Página 3"],
  );
});

// --- 4. precedence ---------------------------------------------------------
test("labels: a per-call `labels` beats the registry, which beats English", () => {
  setUiLabels({ tablePrev: "‹ Anterior", tableNext: "Seguinte ›" });
  const host = body();
  render(
    dataTable<Row>({
      columns: COLS,
      rows: ROWS,
      rowKey: (r) => r.id,
      pageSize: 2,
      labels: { tableNext: "Avançar ›" },
    }),
    host,
  );
  const foot = host.querySelector(".dx-tbl-foot")!;
  // per-call wins
  assert.match(foot.textContent!, /Avançar ›/);
  // registry still applies where the call said nothing
  assert.match(foot.textContent!, /‹ Anterior/);
  // English where neither did
  assert.match(foot.textContent!, /Page 1 \/ 2/);
});

test("labels: a table can be translated per call with the registry left alone", () => {
  const host = body();
  render(
    dataTable<Row>({ columns: COLS, rows: [], rowKey: (r) => r.id, labels: { tableEmpty: "Sem registos." } }),
    host,
  );
  assert.equal(host.querySelector(".dx-tbl-empty")!.textContent!.trim(), "Sem registos.");
  // The registry was never touched.
  assert.equal(uiLabels(), null);
});

// --- 5. reactivity (a live language switcher) ------------------------------
test("labels: setUiLabels after mount re-derives the text — no remount", () => {
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);
  const foot = host.querySelector(".dx-tbl-foot")!;
  assert.match(foot.textContent!, /Showing 1 – 2 of 3/);

  setUiLabels(PT);
  // Same nodes, new text.
  assert.equal(host.querySelector(".dx-tbl-foot"), foot);
  assert.match(foot.textContent!, /A mostrar 1 – 2 de 3/);
  assert.equal(host.querySelector(".dx-tbl-search input")!.getAttribute("placeholder"), "Procurar…");

  setUiLabels({ tableRange: "Affichage de {from} à {to} sur {total}" });
  assert.match(foot.textContent!, /Affichage de 1 à 2 sur 3/);

  // Back to the built-in English.
  setUiLabels(null);
  assert.match(foot.textContent!, /Showing 1 – 2 of 3/);
});

// --- 6. the resolver form (bridging an external i18n layer) ----------------
test("labels: a resolver drives the kit, and undefined falls back to English", () => {
  const dict: Record<string, string> = {
    "ui.tableRange": "Affichage de {from} à {to} sur {total}",
    "ui.tableEmpty": "Aucun enregistrement ne correspond au filtre.",
  };
  // Exactly the one-line bridge the README documents for @dxjs/i18n.
  const resolver: UiLabelResolver = (key, params) => {
    const hit = dict[`ui.${key}`];
    return hit == null ? undefined : hit.replace(/\{(\w+)\}/g, (w, n: string) => String(params?.[n] ?? w));
  };
  setUiLabels(resolver);

  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);
  assert.match(host.querySelector(".dx-tbl-foot")!.textContent!, /Affichage de 1 à 2 sur 3/);
  // Not in the dictionary → English.
  assert.match(host.querySelector(".dx-tbl-foot")!.textContent!, /‹ Prev/);

  const empty = body();
  render(dataTable<Row>({ columns: COLS, rows: [], rowKey: (r) => r.id }), empty);
  assert.equal(
    empty.querySelector(".dx-tbl-empty")!.textContent!.trim(),
    "Aucun enregistrement ne correspond au filtre.",
  );
});

test("labels: a resolver that interpolates nothing still gets {name} substituted", () => {
  setUiLabels(() => "Mostrar {from}–{to} de {total}");
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);
  assert.match(host.querySelector(".dx-tbl-foot")!.textContent!, /Mostrar 1–2 de 3/);
});

// --- 7. uiLabel itself -----------------------------------------------------
test("uiLabel: resolution order, interpolation, and an unknown parameter is kept", () => {
  assert.equal(uiLabel("tablePrev"), "‹ Prev");
  assert.equal(uiLabel("remove", { name: "Ana" }), "Remove Ana");
  // A placeholder with no matching parameter is left as written — never blanked.
  assert.equal(uiLabel("remove"), "Remove {name}");
  assert.equal(uiLabel("remove", { other: "x" }), "Remove {name}");

  setUiLabels({ remove: "Retirar {name}" });
  assert.equal(uiLabel("remove", { name: "Ana" }), "Retirar Ana");
  assert.equal(uiLabel("remove", { name: "Ana" }, { remove: "Apagar {name}" }), "Apagar Ana");
});

test("uiLabel: DEFAULT_UI_LABELS is frozen and covers every key the kit reads", () => {
  assert.equal(Object.isFrozen(DEFAULT_UI_LABELS), true);
  for (const [key, value] of Object.entries(DEFAULT_UI_LABELS)) {
    assert.equal(typeof value, "string", `${key} is not a string`);
    assert.notEqual(value, "", `${key} is empty`);
  }
});

// --- 8. the other components a console actually renders --------------------
test("labels: the upload dropzone and byte units are translatable", () => {
  setUiLabels({
    uploadAction: "Clique para carregar",
    uploadHint: "ou arraste e solte",
    remove: "Retirar {name}",
    byteKB: "kB",
  });
  const host = body();
  render(fileUpload({ items: [{ id: "a", name: "nota.pdf", size: 2048 }], onRemove: () => {} }), host);
  const prompt = host.querySelector(".dx-up-prompt")!.textContent!.replace(/\s+/g, " ").trim();
  assert.equal(prompt, "Clique para carregar ou arraste e solte");
  assert.equal(host.querySelector(".dx-up-x")!.getAttribute("aria-label"), "Retirar nota.pdf");
  assert.equal(formatBytes(2048), "2 kB");
  // Byte units fall back for the ones left alone.
  assert.equal(formatBytes(900), "900 B");
});

// --- 9. the whole kit, end to end ------------------------------------------
// A full dictionary + a page of components: nothing the user can read is left
// in English, and no `{placeholder}` escapes unsubstituted. This is the test
// that would have caught the original bug.
/** The dictionary a console installs: every key translated, placeholders kept so
 *  interpolation is still exercised. Built from the English defaults, so it keeps
 *  covering keys added after this was written. */
const fullDictionary = (): UiLabels =>
  Object.fromEntries(
    Object.keys(DEFAULT_UI_LABELS).map((k) => {
      const en = DEFAULT_UI_LABELS[k as keyof UiLabels];
      const params = [...en.matchAll(/\{\w+\}/g)].map((m) => m[0]).join(" ");
      return [k, `pt:${k}${params ? ` ${params}` : ""}`];
    }),
  ) as UiLabels;

/** One page of the kit: every component that renders a label of its own. */
const renderTheKit = (host: Element): void => {
  render(
    html`${dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2, exportable: true })}
      ${dataTable<Row>({ columns: COLS, rows: [], rowKey: (r) => r.id })}
      ${tableList<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, exportable: true })}
      ${pagination({ page: 0, pageCount: 3, total: 30, pageSize: 10, labelRange: true, pageSizes: [10, 20] })}
      ${appShell({ brand: "X", nav: [], content: "", search: {} })}
      ${fileUpload({ items: [{ id: "a", name: "n.pdf", size: 3000 }], onRemove: () => {} })}
      ${searchFilter({ fields: [{ id: "f", label: "Campo" }], filters: [{ id: "a", label: "Filtro" }], groupBy: [{ id: "b", label: "Agrupar" }] })}
      ${searchableSelect({ options: [{ value: "a", label: "Opção" }] })}
      ${dateRangePicker({})}
      ${timer({})}
      ${calendar({})}
      ${datePicker({})}
      ${timePicker({ hour12: true, value: "13:30" })}
      ${commandPalette({ open: true, groups: [] })}
      ${carousel({ slides: [html`<p>a</p>`, html`<p>b</p>`] })}
      ${kanban({ columns: [{ id: "c1", title: "C1", cards: [{ id: "k", title: "K" }] }, { id: "c2", title: "C2", cards: [] }] })}
      ${gantt({ tasks: [{ id: "t", label: "T", start: "2026-01-01", end: "2026-01-05" }] })}
      ${planner({ events: [] })}
      ${taskPanel({ tasks: [] })}
      ${pullToRefresh({ content: "", onRefresh: () => {} })}
      ${actionSheet({ open: true, actions: [{ label: "Acção" }] })}
      ${bottomSheet({ open: true, title: "T", body: "b", onClose: () => {} })}
      ${popconfirm({ trigger: "x", title: "T", onConfirm: () => {} })}
      ${alert({ tone: "info", body: "b", onDismiss: () => {} })}
      ${modal({ open: true, title: "T", body: "b", onClose: () => {} })}
      ${navPanel({ groups: [{ label: "G", items: [{ id: "n", label: "N" }] }], active: "n" })}
      ${breadcrumb([{ label: "Raiz" }, { label: "Folha" }])}
      ${numberInput({ value: 1, onChange: () => {} })}
      ${tagsInput({ value: ["t"], onChange: () => {} })}
      ${spinner()}
      ${toaster.host()}`,
    host,
  );
};

/** Every English default still readable under `host`, and every `{placeholder}`
 *  that escaped unsubstituted. */
const englishLeaks = (host: Element): { leaked: string[]; unsubstituted: string[] } => {
  const english = new Set<string>(Object.values(DEFAULT_UI_LABELS));
  const leaked: string[] = [];
  const unsubstituted: string[] = [];
  for (const text of userFacingText(host)) {
    if (english.has(text)) leaked.push(text);
    if (/\{\w+\}/.test(text)) unsubstituted.push(text);
  }
  return { leaked, unsubstituted };
};

test("labels: a full dictionary leaves no English anywhere in the kit", () => {
  setUiLabels(fullDictionary());
  const host = body();
  renderTheKit(host);

  const { leaked, unsubstituted } = englishLeaks(host);
  assert.deepEqual(leaked, [], `English leaked through: ${leaked.join(" | ")}`);
  assert.deepEqual(unsubstituted, [], `unsubstituted placeholders: ${unsubstituted.join(" | ")}`);

  // Sanity: the sweep really did look at a lot of text, so an empty `leaked`
  // means "all translated", not "nothing rendered".
  assert.ok(userFacingText(host).length > 60, `only ${userFacingText(host).length} strings swept`);
});

// The one above installs the dictionary BEFORE anything mounts, which is the easy
// case. This one mounts in English FIRST and translates after — a console whose
// user picks a language from the top bar, which is the normal case, not an edge
// one. A component that resolves its labels once at construction instead of
// inside a binding thunk passes the test above and fails this one: that is
// exactly how `datePicker` was caught keeping "Su Mo Tu" after `setUiLabels`.
test("labels: translating AFTER mount retranslates the whole kit in place", () => {
  const host = body();
  renderTheKit(host);
  // Mounted in English: the sweep must find plenty to translate.
  assert.ok(englishLeaks(host).leaked.length > 10, "the kit did not mount in English");

  const before = [...host.querySelectorAll("*")];
  setUiLabels(fullDictionary());

  const { leaked, unsubstituted } = englishLeaks(host);
  assert.deepEqual(
    leaked,
    [],
    `left in English after setUiLabels — a label resolved at construction instead of inside a thunk: ${leaked.join(" | ")}`,
  );
  assert.deepEqual(unsubstituted, [], `unsubstituted placeholders: ${unsubstituted.join(" | ")}`);

  // In place, not remounted. A handful of nodes ARE legitimately recreated: a
  // binding whose whole job is one label returns a fresh template, so its own
  // element is replaced. None of these holds state — no focus, no input, no
  // scroll — so recreating them costs nothing. Anything else in this list would
  // mean a component tore itself down, which is what this assertion guards.
  const REBUILT_BY_DESIGN = [
    "div.dx-cmd-empty", // the command palette's "no results" line
    "span.dx-cal-wd", // the calendar's seven weekday spans
    "span.dx-dp-wd", // the date picker's seven weekday spans
    "span.dx-pg-range", // the pager's "1–10 of 30" label
  ];
  const after = [...host.querySelectorAll("*")];
  assert.equal(after.length, before.length, "the tree was rebuilt, not re-derived");
  const replaced = before.filter((el) => !after.includes(el));
  assert.deepEqual(
    [...new Set(replaced.map((el) => `${el.tagName.toLowerCase()}.${el.className}`))].sort(),
    REBUILT_BY_DESIGN,
    "a component remounted instead of re-deriving its text",
  );

  // And back again, so a picker can return to English.
  setUiLabels(null);
  assert.ok(englishLeaks(host).leaked.length > 10, "setUiLabels(null) did not restore English");
});

// --- the resolver and the locale names together ---------------------------
// `resolve` says HOW to look a label up; `weekdayNames` says WHAT the locale's
// names are. They are orthogonal, so one object carries both. A bare
// `setUiLabels(fn)` cannot carry the names — a resolver returns one string and
// these are seven — and that bites exactly in European Portuguese, the locale
// that needs them, so it is worth pinning down.
test("labels: one object carries a resolver AND weekdayNames", () => {
  const dict: Record<string, string> = { "ui.tablePrev": "‹ Anterior", "ui.tableNext": "Seguinte ›" };
  setUiLabels({
    resolve: (key) => dict[`ui.${key}`],
    weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  });

  const table = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), table);
  const foot = table.querySelector(".dx-tbl-foot")!;
  assert.match(foot.textContent!, /‹ Anterior/, "the resolver answered a label key");
  assert.match(foot.textContent!, /Showing 1 – 2 of 3/, "and an unanswered key fell back to English");

  const cal = body();
  render(calendar({ locale: "pt-AO", value: "2026-11-15" }), cal);
  assert.deepEqual(
    [...cal.querySelectorAll(".dx-cal-wd")].map((e) => e.textContent),
    ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
    "the same object supplied the weekday names",
  );
});

test("labels: a bare resolver carries no weekdayNames — the locale's own are used", () => {
  setUiLabels(() => undefined);
  const cal = body();
  render(calendar({ locale: "pt-AO", value: "2026-11-15" }), cal);
  // Not blank, not English: the locale's own names, as if nothing were set.
  assert.equal(cal.querySelector(".dx-cal-wd")!.textContent, "domingo");
});

test("labels: a spelled-out key beats the object's own resolver", () => {
  setUiLabels({
    tablePrev: "‹ Anterior",
    resolve: () => "pt:resolvido",
  });
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);
  const foot = host.querySelector(".dx-tbl-foot")!;
  // Explicit beats generic — the same rule as per-call `labels` beating the registry.
  assert.match(foot.textContent!, /‹ Anterior/);
  // …and the resolver still answers everything the object did not spell out.
  assert.match(foot.textContent!, /pt:resolvido/);
});

test("labels: a per-call `labels` still beats both the key and the resolver", () => {
  setUiLabels({ tableNext: "Seguinte ›", resolve: () => "pt:resolvido" });
  const host = body();
  render(
    dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2, labels: { tableNext: "Avançar ›" } }),
    host,
  );
  assert.match(host.querySelector(".dx-tbl-foot")!.textContent!, /Avançar ›/);
});

test("labels: the object form with a resolver retranslates after mount too", () => {
  const host = body();
  render(dataTable<Row>({ columns: COLS, rows: ROWS, rowKey: (r) => r.id, pageSize: 2 }), host);
  const foot = host.querySelector(".dx-tbl-foot")!;
  assert.match(foot.textContent!, /‹ Prev/);

  setUiLabels({ resolve: (key) => (key === "tablePrev" ? "‹ Anterior" : undefined) });
  assert.equal(host.querySelector(".dx-tbl-foot"), foot, "same node");
  assert.match(foot.textContent!, /‹ Anterior/);
});
