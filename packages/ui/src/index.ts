// @dxjs/ui — a styled, CSP-safe component kit for the NgolaCloud/Seiva console.
//
// Components only toggle CSS CLASSES (the look lives in the served `ui.css`), so
// they run under a strict CSP (`style-src 'self'`, no inline styles). They build
// on @dxjs/dom's safe sinks and @dxjs/core signals — no eval, output escaped,
// deterministic teardown.

import { signal, computed, onCleanup } from "@dxjs/core";
import { html, list, type TemplateResult } from "@dxjs/dom";
import { read, nextId, cx, type Maybe, type Tone } from "./base.ts";
import { checkbox } from "./controls.ts";
import { exportMenu } from "./tables.ts";
import type { ExportColumn, ExportFormat } from "./export.ts";
import { uiLabel, type UiLabelOverrides } from "./labels.ts";

export type { Tone, Size, SizeTier, Maybe } from "./base.ts";
export { resolveSize, sizeClass } from "./base.ts";

// Translating the kit: one `setUiLabels` per application, or `labels` per call.
export {
  setUiLabels,
  uiLabels,
  uiLabel,
  uiWeekdayNames,
  DEFAULT_UI_LABELS,
  type UiLabels,
  type UiLabelKey,
  type UiLabelParams,
  type UiLabelResolver,
  type UiLabelOverrides,
  type UiLocaleNames,
  type UiDictionary,
} from "./labels.ts";

export { virtualList, visibleRange } from "./virtual.ts";
export type { VirtualListOptions, VisibleRange } from "./virtual.ts";
export { createThemeController, type Theme, type ThemeController } from "./theme.ts";

// New kit modules (base controls, feedback, navigation, rich pickers, sparkline).
export * from "./controls.ts";
export * from "./feedback.ts";
export * from "./nav.ts";
export * from "./pickers.ts";
export * from "./sparkline.ts";
// Advanced suite (export, tables, calendar/holidays, metrics, media, map, rating,
// gantt, planner, Ctrl+K search/filter).
export * from "./export.ts";
export * from "./tables.ts";
export * from "./holidays.ts";
export * from "./calendar.ts";
export * from "./metrics.ts";
export * from "./media.ts";
export * from "./map.ts";
export * from "./rating.ts";
export * from "./gantt.ts";
export * from "./planner.ts";
export * from "./searchfilter.ts";
// Visible interactive components (overlays, disclosure, board).
export * from "./overlay.ts";
export * from "./disclosure.ts";
export * from "./kanban.ts";
export * from "./icons.ts";
export * from "./upload.ts";
export * from "./taskpanel.ts";
// Component fleet (desktop + mobile).
export * from "./command.ts";
export * from "./tree.ts";
export * from "./pagination.ts";
export * from "./popover.ts";
export * from "./numinputs.ts";
export * from "./timepicker.ts";
export * from "./desclist.ts";
export * from "./layout.ts";
export * from "./sheet.ts";
export * from "./mobilenav.ts";
export * from "./touch.ts";

// --- App shell ------------------------------------------------------------
export interface NavItem {
  label: string;
  active?: boolean;
  onSelect?: () => void;
}
/** A labelled set of navigation items. One level deep on purpose: a group holds
 *  items, never other groups — a sidebar that needs a tree needs a tree
 *  component, not a shell. */
export interface NavGroup {
  label: string;
  items: NavItem[];
  /** Let the reader fold the group away. Omitted, the label is a static
   *  heading and everything under it stays on screen. */
  collapsible?: boolean;
  /** Only read when `collapsible`: start folded. Default is open, because a
   *  console that hides its own navigation on first paint teaches nothing. */
  open?: boolean;
}
/** What `nav` accepts: a bare item, or a group of them. The two mix freely, so
 *  a shell can keep "Overview" at the top and group the rest. */
export type NavEntry = NavItem | NavGroup;
export interface AppShellOptions {
  brand: string;
  nav: Maybe<NavEntry[]>;
  user?: { name: string; initials: string };
  search?: { placeholder?: string; onInput?: (value: string) => void };
  /** Extra top-bar content on the left (e.g. a token field, an environment
   *  selector, a connection indicator). Rendered BEFORE `search`; given alone,
   *  it takes the search field's place. */
  topbar?: Maybe<TemplateResult>;
  /** Top-bar content on the right, between `search` and `user` — help,
   *  settings, a notification bell. Separate from `topbar` because the two ends
   *  of a bar hold different things, and a caller should not have to lay the
   *  whole bar out to put one icon on the right. */
  headerActions?: Maybe<TemplateResult>;
  /** Where the brand sits, and therefore the shape of the whole shell.
   *
   *  - `"sidebar"` (the default, and what every existing caller gets): the
   *    brand is the top of the navigation pane.
   *  - `"full-width"`: the brand is the first thing in a top bar that spans
   *    the window, with the navigation pane beneath it. This is the shape a
   *    console wants when the bar carries product-wide state — a liveness
   *    indicator, an environment selector — because that state is not about
   *    the navigation and should not look as if it were. */
  header?: "sidebar" | "full-width";
  content: Maybe<TemplateResult>;
  /** An optional details pane down the right-hand side, the same width on
   *  every screen. Given, it becomes a third grid column; omitted, the shell
   *  has two and nothing about it changes. */
  aside?: Maybe<TemplateResult>;
  /** Override this shell's strings (wins over `setUiLabels`). */
  labels?: UiLabelOverrides;
}

/** A dashboard shell: dark sidebar nav + top bar (search/topbar + user) + content.
 *  Responsive: below ~860px the sidebar becomes a slide-in drawer toggled by a
 *  hamburger; a backdrop and selecting an item both close it (CSP-safe — a signal
 *  drives a class, no inline styles). */
export function appShell(o: AppShellOptions): TemplateResult {
  const navOpen = signal(false);
  const navItem = (item: NavItem): TemplateResult =>
    html`<button
      class=${item.active ? "dx-nav-item is-active" : "dx-nav-item"}
      aria-current=${item.active ? "page" : false}
      @click=${() => {
        item.onSelect?.();
        navOpen.set(false);
      }}
    >
      <span class="dx-dot" aria-hidden="true"></span>${item.label}
    </button>`;
  // A group is told from an item by the array it carries, not by a tag field a
  // caller could forget. `ui.css` has styled `.dx-nav-group` since the kit
  // shipped; until now no component could emit it.
  const isGroup = (e: NavEntry): e is NavGroup => Array.isArray((e as NavGroup).items);
  const navGroup = (g: NavGroup): TemplateResult =>
    g.collapsible
      ? html`<details class="dx-nav-fold" open=${g.open !== false}>
          <summary class="dx-nav-group">${g.label}</summary>
          ${g.items.map(navItem)}
        </details>`
      : html`<div class="dx-nav-section" role="group" aria-label=${g.label}>
          <div class="dx-nav-group" aria-hidden="true">${g.label}</div>
          ${g.items.map(navItem)}
        </div>`;
  const navEntry = (e: NavEntry): TemplateResult => (isGroup(e) ? navGroup(e) : navItem(e));
  const user = o.user
    ? html`<div class="dx-user"><span class="dx-avatar">${o.user.initials}</span>${o.user.name}</div>`
    : "";
  // `topbar` and `search` are not alternatives. A console that must keep an
  // environment selector or a connection indicator on screen AND offer search
  // used to have to rebuild this bar by hand, because whichever came second was
  // silently dropped. Both now render, topbar first; either alone behaves as
  // before, and the empty `.dx-search` keeps the user block to the right when
  // neither is given.
  const searchField = o.search
    ? html`<div class="dx-search"><input
        placeholder=${() => o.search!.placeholder ?? uiLabel("searchPlaceholder", undefined, o.labels)}
        aria-label=${() => o.search!.placeholder ?? uiLabel("searchLabel", undefined, o.labels)}
        type="search"
        @input=${(e: Event) => o.search!.onInput?.((e.target as HTMLInputElement).value)}
      /></div>`
    : "";
  const extra = o.topbar ? html`${() => read(o.topbar!)}` : "";
  const left =
    o.search || o.topbar ? html`${extra}${searchField}` : html`<div class="dx-search"></div>`;
  const actions = o.headerActions ? html`${() => read(o.headerActions!)}` : "";
  const burger = html`<button
    class="dx-burger"
    type="button"
    aria-label=${() => uiLabel("shellNavToggle", undefined, o.labels)}
    aria-expanded=${() => (navOpen() ? "true" : "false")}
    @click=${() => navOpen.set(!navOpen())}
  >☰</button>`;
  const brand = html`<div class="dx-brand">${o.brand}</div>`;
  const navPane = html`<nav class="dx-nav" aria-label=${() => uiLabel("shellNavLabel", undefined, o.labels)}>${() => read(o.nav).map(navEntry)}</nav>`;
  const details = o.aside ? html`<aside class="dx-aside">${() => read(o.aside!)}</aside>` : "";
  const backdrop = html`<div class="dx-nav-backdrop" @click=${() => navOpen.set(false)}></div>`;

  // Two shapes, one shell. `full-width` lifts the bar out of `.dx-main` and
  // makes it a child of the grid, so that it spans every column and can carry
  // the brand; the sidebar shape is left exactly as it was, which is what keeps
  // every existing caller rendering as before.
  //
  // The grid areas live in `ui.css`. Nothing here sets a style attribute: a
  // policy that forbids `unsafe-inline` forbids it for layout too, and a shell
  // that reached for one would be the first thing to break under the CSP this
  // kit exists to survive.
  if (o.header === "full-width") {
    return html`<div
      class=${() =>
        cx("dx-shell", "is-header-full", o.aside && "has-aside", navOpen() && "is-nav-open")}
    >
      ${backdrop}
      <header class="dx-top">${burger}${brand}${left}${actions}${user}</header>
      <aside class="dx-side">${navPane}</aside>
      <main class="dx-content">${() => read(o.content)}</main>
      ${details}
    </div>`;
  }
  return html`<div
    class=${() => cx("dx-shell", o.aside && "has-aside", navOpen() && "is-nav-open")}
  >
    ${backdrop}
    <aside class="dx-side">${brand}${navPane}</aside>
    <div class="dx-main">
      <header class="dx-top">${burger}${left}${actions}${user}</header>
      <main class="dx-content">${() => read(o.content)}</main>
    </div>
    ${details}
  </div>`;
}

// --- Stat cards -----------------------------------------------------------
export interface StatCardOptions {
  label: string;
  value: Maybe<string>;
  delta?: Maybe<string>;
  tone?: Tone;
}

/** A single KPI tile. */
export function statCard(o: StatCardOptions): TemplateResult {
  const tone = `dx-stat-delta is-${o.tone ?? "mut"}`;
  return html`<div class="dx-stat">
    <div class="dx-stat-label">${o.label}</div>
    <div class="dx-stat-value">${() => read(o.value)}</div>
    ${o.delta ? html`<div class=${tone}>${() => read(o.delta!)}</div>` : ""}
  </div>`;
}

/** A responsive grid of stat cards. */
export function statGrid(cards: StatCardOptions[]): TemplateResult {
  return html`<div class="dx-stats">${list(cards, (c) => c.label, statCard)}</div>`;
}

// --- Card -----------------------------------------------------------------
export function card(o: { title?: string; body: Maybe<TemplateResult> }): TemplateResult {
  const titleId = o.title ? nextId("dx-card") : "";
  return html`<section class="dx-card" aria-labelledby=${titleId || false}>
    ${o.title ? html`<div class="dx-card-head"><h2 class="dx-card-title" id=${titleId}>${o.title}</h2></div>` : ""}
    <div class="dx-card-body">${() => read(o.body)}</div>
  </section>`;
}

/** A status pill. */
export function pill(label: string, tone: Tone = "mut"): TemplateResult {
  return html`<span class=${`dx-pill is-${tone}`}>${label}</span>`;
}

// --- Data table -----------------------------------------------------------
export interface Column<T> {
  key: string;
  label: string;
  sortable?: boolean;
  numeric?: boolean;
  /** Cell alignment. `numeric` implies "right" unless overridden here. */
  align?: "left" | "center" | "right";
  /** Sort/filter/display value (defaults to `row[key]`). */
  value?: (row: T) => string | number;
  /** Custom cell content (defaults to the string value). */
  render?: (row: T) => TemplateResult | string;
}
export interface DataTableOptions<T> {
  columns: Column<T>[];
  rows: Maybe<T[]>;
  rowKey: (row: T) => string | number;
  title?: string;
  search?: boolean;
  /** Debounce (ms) applied to the search box so typing does not re-run the
   *  O(n·m) filter synchronously on every keystroke. Default 150; `0` disables it
   *  (filter immediately). (Audit M10) */
  debounce?: number;
  pageSize?: number;
  /** Add a CSV/XLS/XLSX export menu that exports the current (filtered+sorted) view. */
  exportable?: boolean | { filename?: string; formats?: ExportFormat[] };
  /** Extra toolbar content, e.g. an Export button. */
  toolbar?: TemplateResult;
  /** Leading checkbox column; the header checkbox toggles the current page. */
  selectable?: boolean;
  /** Fires with the selected `rowKey`s whenever the selection changes. */
  onSelectionChange?: (keys: Array<string | number>) => void;
  /** Click (or Enter) on a row invokes this (rows become focusable + pointer). */
  onRow?: (row: T) => void;
  /** While true, render skeleton rows instead of the empty state (header stays). */
  loading?: Maybe<boolean>;
  /** Row padding: "comfortable" (default) or "compact". */
  density?: "compact" | "comfortable";
  /** Zebra-stripe body rows. */
  striped?: boolean;
  /** Keep the header visible while the body scrolls inside `.dx-tbl-wrap`. */
  stickyHeader?: boolean;
  /** Override this table's strings (wins over `setUiLabels`). A fully Portuguese
   *  table needs nothing else — no DOM poking after mount. */
  labels?: UiLabelOverrides;
}

const cellValue = <T,>(col: Column<T>, row: T): string | number =>
  col.value ? col.value(row) : ((row as Record<string, unknown>)[col.key] as string | number) ?? "";

/** Resolve the alignment class for a column (numeric ⇒ right unless `align` set). */
const alignClass = <T,>(col: { align?: "left" | "center" | "right"; numeric?: boolean }): string => {
  const a = col.align ?? (col.numeric ? "right" : null);
  return a ? `dx-ta-${a}` : "";
};

/** A sortable, searchable, paginated data table (keyed rows).
 *
 * Minimal call — just `columns`, `rows`, `rowKey`:
 * ```ts
 * dataTable({
 *   columns: [{ key: "name", label: "Name" }, { key: "mrr", label: "MRR", numeric: true }],
 *   rows: accounts,
 *   rowKey: (r) => r.id,
 * });
 * ```
 * Opt-in extras: `selectable`, `onRow`, `loading`, `striped`, `density`,
 * `stickyHeader`, per-column `sortable`/`align`. */
export function dataTable<T>(o: DataTableOptions<T>): TemplateResult {
  const query = signal("");
  const sortKey = signal<string | null>(null);
  const sortDesc = signal(false);
  const page = signal(0);
  const pageSize = o.pageSize ?? 10;
  const sel = signal<Set<string | number>>(new Set());

  // Search is debounced so a burst of keystrokes coalesces into ONE filter pass
  // instead of re-running the O(n·m) filter synchronously per key. The <input> is
  // uncontrolled, so the typed text still shows immediately — only the expensive
  // `query` signal (which drives filtered→sorted→paged) is deferred. (Audit M10)
  const debounceMs = o.debounce ?? 150;
  const applyQuery = (value: string): void => {
    query.set(value);
    page.set(0);
  };
  // Cleared when the table leaves the screen (registered by the input's ref,
  // which runs inside the owner that renders the table): a pending search must
  // not fire into a disposed scope (U-03, F1).
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  const onSearch = (value: string): void => {
    if (debounceMs <= 0) {
      applyQuery(value);
      return;
    }
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => applyQuery(value), debounceMs);
  };

  const filtered = computed(() => {
    const q = query().trim().toLowerCase();
    const rows = read(o.rows);
    if (!q) return rows;
    return rows.filter((r) => o.columns.some((c) => String(cellValue(c, r)).toLowerCase().includes(q)));
  });
  const sorted = computed(() => {
    const key = sortKey();
    const rows = filtered();
    if (!key) return rows;
    const col = o.columns.find((c) => c.key === key);
    if (!col) return rows;
    const dir = sortDesc() ? -1 : 1;
    return [...rows].sort((a, b) => {
      const av = cellValue(col, a);
      const bv = cellValue(col, b);
      if (typeof av === "number" && typeof bv === "number") return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  });
  const total = computed(() => sorted().length);
  const pageCount = computed(() => Math.max(1, Math.ceil(total() / pageSize)));
  const paged = computed(() => {
    const p = Math.min(page(), pageCount() - 1);
    return sorted().slice(p * pageSize, p * pageSize + pageSize);
  });

  const toggleSort = (col: Column<T>): void => {
    if (!col.sortable) return;
    if (sortKey() === col.key) sortDesc.set(!sortDesc());
    else {
      sortKey.set(col.key);
      sortDesc.set(false);
    }
    page.set(0);
  };

  const header = (col: Column<T>): TemplateResult => {
    const cls = cx(col.sortable && "is-sortable", alignClass(col));
    const arrow = (): string => (sortKey() === col.key ? (sortDesc() ? "▼" : "▲") : "");
    // aria-sort reflects the live sort state for THIS column (only on sortable
    // headers, per ARIA). Keyboard: a sortable header is focusable and Enter/Space
    // toggles the sort — not just a mouse `@click` on a non-focusable <th>.
    const ariaSort = (): string | false =>
      col.sortable ? (sortKey() === col.key ? (sortDesc() ? "descending" : "ascending") : "none") : false;
    const onKey = (e: KeyboardEvent): void => {
      if (col.sortable && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        toggleSort(col);
      }
    };
    return html`<th
      class=${cls}
      aria-sort=${ariaSort}
      tabindex=${col.sortable ? "0" : false}
      @click=${() => toggleSort(col)}
      @keydown=${onKey}
    >${col.label}<span class="dx-arrow" aria-hidden="true">${arrow}</span></th>`;
  };

  // --- selection (keyed by rowKey; header toggles the current page) --------
  const emit = (next: Set<string | number>): void => {
    sel.set(next);
    o.onSelectionChange?.([...next]);
  };
  const setSel = (key: string | number, on: boolean): void => {
    const next = new Set(sel());
    if (on) next.add(key);
    else next.delete(key);
    emit(next);
  };
  const pageKeys = (): Array<string | number> => paged().map((r) => o.rowKey(r));
  const allOnPage = (): boolean => {
    const ks = pageKeys();
    return ks.length > 0 && ks.every((k) => sel().has(k));
  };
  const togglePage = (on: boolean): void => {
    const next = new Set(sel());
    for (const k of pageKeys()) if (on) next.add(k); else next.delete(k);
    emit(next);
  };

  const cell = (c: Column<T>, r: T): TemplateResult =>
    html`<td class=${cx(c.numeric && "dx-num", alignClass(c))}>${c.render ? c.render(r) : String(cellValue(c, r))}</td>`;

  const row = (r: T): TemplateResult => {
    const key = o.rowKey(r);
    const onKey = o.onRow
      ? (e: KeyboardEvent): void => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            o.onRow!(r);
          }
        }
      : undefined;
    return html`<tr
      class=${() => cx(o.selectable && sel().has(key) && "is-selected", o.onRow && "is-click")}
      tabindex=${o.onRow ? "0" : false}
      @click=${o.onRow ? () => o.onRow!(r) : undefined}
      @keydown=${onKey}
    >${o.selectable
        ? html`<td class="dx-tbl-sel" @click=${(e: Event) => e.stopPropagation()}>${checkbox({
            checked: () => sel().has(key),
            onChange: (on) => setSel(key, on),
          })}</td>`
        : ""}${list(o.columns, (c) => c.key, (c) => cell(c, r))}</tr>`;
  };

  // Skeleton body: N shimmer rows spanning every column while `loading`.
  const colCount = (): number => o.columns.length + (o.selectable ? 1 : 0);
  const skeletonBody = (): TemplateResult => {
    const n = Math.min(pageSize, 5);
    const skelRow = (): TemplateResult =>
      html`<tr class="dx-tbl-skel" aria-hidden="true">${Array.from(
        { length: colCount() },
        () => html`<td><span class="dx-skel dx-skel-line"></span></td>`,
      )}</tr>`;
    return html`${Array.from({ length: n }, skelRow)}`;
  };
  const isLoading = (): boolean => read(o.loading ?? false);

  // Labels resolve per read (inside a thunk), so `setUiLabels` re-derives the text.
  const t = (key: Parameters<typeof uiLabel>[0], params?: Parameters<typeof uiLabel>[1]): string =>
    uiLabel(key, params, o.labels);

  const from = (): number => (total() === 0 ? 0 : Math.min(page(), pageCount() - 1) * pageSize + 1);
  const to = (): number => Math.min(from() + pageSize - 1, total());

  return html`<section class="dx-card">
    ${o.title ? html`<div class="dx-card-head"><h2 class="dx-card-title">${o.title}</h2></div>` : ""}
    <div class="dx-tbl-toolbar">
      ${o.search === false
        ? ""
        : html`<div class="dx-tbl-search"><input
            ref=${() => onCleanup(() => clearTimeout(searchTimer))}
            placeholder=${() => t("searchPlaceholder")}
            aria-label=${() => (o.title ? t("tableSearchLabelOf", { title: o.title }) : t("tableSearchLabel"))}
            type="search"
            @input=${(e: Event) => onSearch((e.target as HTMLInputElement).value)}
          /></div>`}
      <div class="dx-spacer"></div>
      ${o.toolbar ?? ""}
      ${o.exportable
        ? exportMenu<T>({
            rows: () => sorted(),
            columns: o.columns.map((c) => ({ key: c.key, label: c.label, value: c.value }) as ExportColumn<T>),
            filename: (o.exportable === true ? undefined : o.exportable.filename) ?? (o.title ? o.title.toLowerCase().replace(/\s+/g, "-") : "export"),
            formats: o.exportable === true ? undefined : o.exportable.formats,
            labels: o.labels,
          })
        : ""}
    </div>
    <div class="dx-tbl-wrap">
      <table class=${cx("dx-tbl", o.density === "compact" && "is-compact", o.striped && "is-striped", o.stickyHeader && "is-sticky")} aria-label=${() => o.title ?? t("tableLabel")}>
        <thead><tr>${o.selectable
          ? html`<th class="dx-tbl-sel">${checkbox({ checked: () => allOnPage(), onChange: (on) => togglePage(on) })}</th>`
          : ""}${list(o.columns, (c) => c.key, header)}</tr></thead>
        <tbody>${() => (isLoading() ? skeletonBody() : "")}${list(() => (isLoading() ? [] : paged()), (r) => o.rowKey(r), row)}</tbody>
      </table>
    </div>
    ${() => (!isLoading() && total() === 0 ? html`<div class="dx-tbl-empty" role="status">${() => t("tableEmpty")}</div>` : "")}
    <div class="dx-tbl-foot">
      <span aria-live="polite">${() => t("tableRange", { from: from(), to: to(), total: total() })}</span>
      <div class="dx-spacer"></div>
      <button class="dx-btn" aria-label=${() => t("prevPage")} ?disabled=${() => page() <= 0} @click=${() => page.set(Math.max(0, page() - 1))}>${() => t("tablePrev")}</button>
      <span>${() => t("tablePageOf", { page: Math.min(page(), pageCount() - 1) + 1, count: pageCount() })}</span>
      <button class="dx-btn" aria-label=${() => t("nextPage")} ?disabled=${() => page() >= pageCount() - 1} @click=${() => page.set(Math.min(pageCount() - 1, page() + 1))}>${() => t("tableNext")}</button>
    </div>
  </section>`;
}
