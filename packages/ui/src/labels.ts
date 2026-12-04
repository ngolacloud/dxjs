// @dxjs/ui/labels — the kit's user-facing strings, overridable.
//
// Every component ships English defaults, so `dataTable({columns, rows, rowKey})`
// keeps working untouched. To translate the kit you have two levers:
//
//   1. `setUiLabels(dict)` — one call per application, at start-up. Partial: the
//      keys you leave out stay English.
//   2. `labels: {…}` on a single component call — wins over the registry, for the
//      one table that needs different wording.
//
// Resolution order is: per-call `labels` → registry → English default.
//
// The registry is a @dxjs/core signal, so `setUiLabels` mid-session re-derives
// every binding that read a label — components read labels inside thunks, which is
// what makes a live language switcher work without remounting.
//
// Interpolation is `{name}` by plain string replacement — no `eval`, no
// `new Function`, no template compilation of data, so it runs under a strict CSP
// (the same rule @dxjs/i18n follows).
//
// ZERO COST WHEN NOT USED: this module does NOT import @dxjs/i18n. The package
// keeps its three dependencies (@dxjs/core, @dxjs/dom, @dxjs/component). To drive
// the kit from @dxjs/i18n, bridge it yourself in one line — see the README.

import { signal } from "@dxjs/core";

/** Every user-facing string the kit renders. Values may contain `{name}`
 *  placeholders; the component passes the matching parameters. */
export interface UiLabels {
  // --- shared across components ------------------------------------------
  /** Placeholder of a search box (appShell, dataTable, searchFilter). */
  searchPlaceholder: string;
  /** Accessible name of a search box. */
  searchLabel: string;
  /** Accessible name of a "remove this item" button. `{name}` = the item. */
  remove: string;
  /** Accessible name of a dismiss button (alert, toast). */
  dismiss: string;
  /** Accessible name of a close button (modal, drawer, actionSheet). */
  close: string;
  /** Cancel action (popconfirm, actionSheet). */
  cancel: string;
  /** Confirm action (popconfirm). */
  confirm: string;
  /** Accessible name of the spinner. */
  loading: string;
  /** Accessible name of a previous-page button (dataTable, pagination). */
  prevPage: string;
  /** Accessible name of a next-page button (dataTable, pagination). */
  nextPage: string;
  /** Accessible name of a previous-month button (calendar, datePicker, dateRange). */
  prevMonth: string;
  /** Accessible name of a next-month button (calendar, datePicker, dateRange). */
  nextMonth: string;

  // --- appShell -----------------------------------------------------------
  /** Accessible name of the sidebar nav. */
  shellNavLabel: string;
  /** Accessible name of the burger button. */
  shellNavToggle: string;

  // --- dataTable ----------------------------------------------------------
  /** Accessible name of the search box when the table has no title. */
  tableSearchLabel: string;
  /** Accessible name of the search box when it has one. `{title}` = the title. */
  tableSearchLabelOf: string;
  /** Accessible name of the `<table>` when it has no title. */
  tableLabel: string;
  /** Accessible name of `tableList`'s `<table>` when it has no title. */
  tableListLabel: string;
  /** Shown instead of rows when the filter matches nothing. */
  tableEmpty: string;
  /** The footer range. `{from}`, `{to}`, `{total}`. */
  tableRange: string;
  /** The footer previous-page button's text. */
  tablePrev: string;
  /** The footer next-page button's text. */
  tableNext: string;
  /** The footer page counter. `{page}`, `{count}`. */
  tablePageOf: string;

  // --- pagination ---------------------------------------------------------
  /** Accessible name of the `<nav>`. */
  paginationLabel: string;
  /** The optional range label. `{from}`, `{to}`, `{total}`. */
  paginationRange: string;
  /** Accessible name of a numbered page button. `{page}`. */
  paginationPage: string;
  /** Text beside the rows-per-page select. */
  paginationRows: string;
  /** Accessible name of the rows-per-page select. */
  paginationRowsPerPage: string;

  // --- exportMenu ---------------------------------------------------------
  exportLabel: string;
  exportCsv: string;
  exportXls: string;
  exportXlsx: string;

  // --- upload -------------------------------------------------------------
  /** The emphasised half of the dropzone prompt. */
  uploadAction: string;
  /** The rest of the dropzone prompt. */
  uploadHint: string;
  /** Byte units used by `formatBytes`. */
  byteB: string;
  byteKB: string;
  byteMB: string;
  byteGB: string;
  byteTB: string;

  // --- searchFilter -------------------------------------------------------
  filterFilters: string;
  filterGroupBy: string;
  /** First half of a suggestion: `Search <field> for “q”`. */
  filterSuggestPrefix: string;
  /** Second half, between the field and the query. */
  filterSuggestInfix: string;

  // --- select2 ------------------------------------------------------------
  selectPlaceholder: string;
  /** Placeholder of the option filter inside the panel. */
  selectFilterPlaceholder: string;
  /** Accessible name of that filter. */
  selectFilterLabel: string;
  /** Shown when no option matches. */
  selectNoMatches: string;

  // --- datePicker / dateRange / timer -------------------------------------
  datePlaceholder: string;
  rangePlaceholder: string;
  timerStart: string;
  timerPause: string;
  timerReset: string;

  // --- commandPalette -----------------------------------------------------
  commandPlaceholder: string;
  /** Accessible name of the input (the placeholder without its ellipsis). */
  commandInputLabel: string;
  commandEmpty: string;
  /** Accessible name of the dialog. */
  commandPaletteLabel: string;
  /** Accessible name of the result list. */
  commandListLabel: string;

  // --- toastHost ----------------------------------------------------------
  notificationsLabel: string;

  // --- carousel -----------------------------------------------------------
  carouselLabel: string;
  slidePrev: string;
  slideNext: string;
  /** Accessible name of a dot. `{n}` = the 1-based slide number. */
  slideN: string;

  // --- stepper ------------------------------------------------------------
  decrease: string;
  increase: string;

  // --- nav ----------------------------------------------------------------
  breadcrumbLabel: string;
  navigationLabel: string;

  // --- kanban -------------------------------------------------------------
  boardLabel: string;
  /** `{column}` = the destination column's title. */
  cardMoveTo: string;
  cardNoPrevColumn: string;
  cardNoNextColumn: string;

  // --- gantt --------------------------------------------------------------
  /** The corner column header. */
  ganttTask: string;
  /** Accessible name of the chart. */
  timelineLabel: string;
  /** Accessible name of one bar. `{label}`, `{start}`, `{end}`. */
  ganttBarLabel: string;

  // --- planner ------------------------------------------------------------
  plannerLabel: string;

  // --- taskPanel ----------------------------------------------------------
  tasksTitle: string;
  tasksEmpty: string;
  /** `{priority}` = the priority name. */
  taskPriority: string;

  // --- timePicker ---------------------------------------------------------
  timePlaceholder: string;
  timeLabel: string;
  am: string;
  pm: string;

  // --- pullToRefresh ------------------------------------------------------
  refresh: string;
  refreshing: string;
  pullToRefresh: string;

  // --- tagInput -----------------------------------------------------------
  addTag: string;

  // --- actionSheet --------------------------------------------------------
  actionsTitle: string;
}

export type UiLabelKey = keyof UiLabels;

/** Locale DATA, as opposed to a label.
 *
 *  A label has a universal English default the kit can always fall back to. These
 *  do not: the right value depends on the locale, so the kit derives them from
 *  `Intl` (`calendar`) or from an English constant (`datePicker`, `dateRange`)
 *  and only uses what you set here when you set it. They live in the same
 *  dictionary, and go in through the same `setUiLabels` call, because an
 *  application configures its language once. */
export interface UiLocaleNames {
  /** The seven weekday names of the calendar header.
   *
   *  **SUNDAY FIRST, always** — index 0 is Sunday, index 6 is Saturday — however
   *  `weekStart` is set. The component rotates the array itself. This matches
   *  `datePicker`'s own `weekdayNames` option, so the two cannot disagree.
   *
   *  Set this when the locale's own abbreviation does not suit your layout.
   *  CLDR's abbreviated weekday for EUROPEAN Portuguese (`pt-PT`, `pt-AO`) is the
   *  whole word — `"domingo"`, `"segunda"` … — unlike Brazilian Portuguese
   *  (`"dom."`, `"seg."`), so seven of them do not fit a seven-column grid. The
   *  kit will not invent an abbreviation for a language it does not know; you
   *  pass the convention you want:
   *
   *      setUiLabels({ weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] });
   *
   *  Left unset, the names come from the locale and are clipped with an ellipsis
   *  if they overflow, with the full name on the element's `title`.
   *
   *  This is application-wide, so it applies to EVERY calendar and date picker
   *  whatever each one's `locale` is — the same as any other entry here. A
   *  calendar that must show a different language passes its own `weekdayNames`
   *  in the call, which wins. */
  weekdayNames?: string[];
}

/** What `setUiLabels` accepts: the labels you override, the locale data, and
 *  optionally a resolver for the labels you have not spelled out here.
 *
 *  The two are orthogonal, which is why they fit in one object: `resolve` says
 *  HOW to look a label key up, `weekdayNames` says WHAT the locale's names are —
 *  and a resolver cannot answer the second, because it returns one string and
 *  these are seven. Passing a bare function to `setUiLabels` is shorthand for
 *  `{ resolve: fn }`; spell the object out when you need both:
 *
 *      setUiLabels({
 *        resolve: (key, params) => myI18n.lookup(`ui.${key}`, params),
 *        weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
 *      });
 */
export type UiDictionary = Partial<UiLabels> &
  UiLocaleNames & {
    /** Looks up the label keys you have not written out in this object. An
     *  explicit key here wins over it; `undefined` from it falls through to the
     *  English default. This is the bridge to an existing i18n layer. */
    resolve?: UiLabelResolver;
  };

/** Parameters for a label's `{name}` placeholders. */
export type UiLabelParams = Record<string, string | number>;

/** A function that resolves a label, or returns undefined to fall through to the
 *  English default. This is the bridge for an external i18n layer. */
export type UiLabelResolver = (key: UiLabelKey, params?: UiLabelParams) => string | undefined;

/** What a component accepts in its `labels` option: a partial dictionary. */
export type UiLabelOverrides = Partial<UiLabels>;

/** The built-in English strings. Frozen: this is the fallback of last resort. */
export const DEFAULT_UI_LABELS: Readonly<UiLabels> = Object.freeze({
  searchPlaceholder: "Search…",
  searchLabel: "Search",
  remove: "Remove {name}",
  dismiss: "Dismiss",
  close: "Close",
  cancel: "Cancel",
  confirm: "Confirm",
  loading: "Loading",
  prevPage: "Previous page",
  nextPage: "Next page",
  prevMonth: "Previous month",
  nextMonth: "Next month",

  shellNavLabel: "Primary",
  shellNavToggle: "Toggle navigation",

  tableSearchLabel: "Search records",
  tableSearchLabelOf: "Search {title}",
  tableLabel: "Data table",
  tableListLabel: "Data",
  tableEmpty: "No records match your filter.",
  tableRange: "Showing {from} – {to} of {total}",
  tablePrev: "‹ Prev",
  tableNext: "Next ›",
  tablePageOf: "Page {page} / {count}",

  paginationLabel: "Pagination",
  paginationRange: "{from}–{to} of {total}",
  paginationPage: "Page {page}",
  paginationRows: "Rows",
  paginationRowsPerPage: "Rows per page",

  exportLabel: "Export",
  exportCsv: "CSV",
  exportXls: "Excel (.xls)",
  exportXlsx: "Excel (.xlsx)",

  uploadAction: "Click to upload",
  uploadHint: "or drag and drop",
  byteB: "B",
  byteKB: "KB",
  byteMB: "MB",
  byteGB: "GB",
  byteTB: "TB",

  filterFilters: "Filters",
  filterGroupBy: "Group By",
  filterSuggestPrefix: "Search",
  filterSuggestInfix: "for",

  selectPlaceholder: "Select…",
  selectFilterPlaceholder: "Filter…",
  selectFilterLabel: "Filter options",
  selectNoMatches: "No matches",

  datePlaceholder: "Pick a date",
  rangePlaceholder: "Pick a range",
  timerStart: "Start",
  timerPause: "Pause",
  timerReset: "Reset",

  commandPlaceholder: "Type a command or search…",
  commandInputLabel: "Type a command or search",
  commandEmpty: "No results found.",
  commandPaletteLabel: "Command palette",
  commandListLabel: "Commands",

  notificationsLabel: "Notifications",

  carouselLabel: "Carousel",
  slidePrev: "Previous slide",
  slideNext: "Next slide",
  slideN: "Slide {n}",

  decrease: "Decrease",
  increase: "Increase",

  breadcrumbLabel: "Breadcrumb",
  navigationLabel: "Navigation",

  boardLabel: "Board",
  cardMoveTo: "Move card to {column}",
  cardNoPrevColumn: "No previous column",
  cardNoNextColumn: "No next column",

  ganttTask: "Task",
  timelineLabel: "Timeline",
  ganttBarLabel: "{label}: {start} to {end}",

  plannerLabel: "Weekly agenda",

  tasksTitle: "Tasks",
  tasksEmpty: "No tasks.",
  taskPriority: "Priority: {priority}",

  timePlaceholder: "Select time",
  timeLabel: "Time",
  am: "AM",
  pm: "PM",

  refresh: "Refresh",
  refreshing: "Refreshing…",
  pullToRefresh: "Pull to refresh",

  addTag: "Add a tag",

  actionsTitle: "Actions",
} satisfies UiLabels);

// The application-wide override. A signal, so a later `setUiLabels` re-derives
// every binding that read a label.
const registry = signal<UiDictionary | UiLabelResolver | null>(null);

/** Install the kit's strings for the whole application.
 *
 *  Pass a partial dictionary — the keys you leave out stay English:
 *
 *      setUiLabels({ tablePrev: "‹ Anterior", tableNext: "Seguinte ›" });
 *
 *  …or a resolver, to drive the kit from an existing i18n layer. Return undefined
 *  for a key you do not translate and the English default applies:
 *
 *      setUiLabels((key, params) => myI18n.lookup(`ui.${key}`, params));
 *
 *  A bare function carries labels only. To drive the labels from your i18n layer
 *  AND set the locale names, put both in the object — `weekdayNames` is not a
 *  label key, so no resolver can answer it:
 *
 *      setUiLabels({
 *        resolve: (key, params) => myI18n.lookup(`ui.${key}`, params),
 *        weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
 *      });
 *
 *  Pass `null` to go back to the built-in English.
 *
 *  **Call it again whenever the language changes.** This is not a one-shot
 *  start-up call. The registry is a signal and the components read it INSIDE
 *  their binding thunks, so every label is resolved again each time its text is
 *  drawn — a second `setUiLabels` retranslates whatever is already on screen, in
 *  place, with nothing remounted and no page reload. An application with a
 *  language picker therefore calls it from the one place that already switches
 *  the locale:
 *
 *      function setLocale(lang) {
 *        myI18n.setLocale(lang);
 *        setUiLabels(DICTS[lang]);   // ← here, not once at start-up
 *      }
 *
 *  (With a resolver you need neither: `myI18n.setLocale` alone retranslates the
 *  kit, as long as the resolver reads a reactive locale.) */
export function setUiLabels(source: UiDictionary | UiLabelResolver | null): void {
  registry.set(source);
}

/** The override currently installed, or null. */
export function uiLabels(): UiDictionary | UiLabelResolver | null {
  return registry();
}

/** The application-wide `weekdayNames`, or undefined to derive them from the
 *  locale. Sunday first; the caller rotates. Reads the registry signal, so a
 *  later `setUiLabels` re-derives the header.
 *
 *  It has to come from the object form: a resolver returns one string and these
 *  are seven. Driving the labels from an i18n layer AND setting the names is
 *  `setUiLabels({ resolve: fn, weekdayNames: [...] })` — a bare `setUiLabels(fn)`
 *  carries no names, which matters most in European Portuguese, the locale that
 *  needs them. */
export function uiWeekdayNames(): string[] | undefined {
  const src = registry();
  if (typeof src === "function" || src == null) return undefined;
  const names = src.weekdayNames;
  return names?.length === 7 ? names : undefined;
}

/** Substitute `{name}` placeholders. A plain string replace, never code. */
function interpolate(str: string, params?: UiLabelParams): string {
  if (!params) return str;
  return str.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : whole,
  );
}

/** Resolve one label: per-call `overrides` → registry → English default.
 *
 *  Reads the registry signal, so calling this inside a binding thunk — which is
 *  what the components do — makes the text re-derive when `setUiLabels` runs. */
export function uiLabel(key: UiLabelKey, params?: UiLabelParams, overrides?: UiLabelOverrides): string {
  const own = overrides?.[key];
  if (own != null) return interpolate(own, params);
  const src = registry();
  // A bare function IS the resolver; an object may carry one under `resolve`,
  // and its own spelled-out key wins over it — explicit beats generic, the same
  // rule as a per-call `labels` beating the registry.
  const hit =
    typeof src === "function" ? src(key, params) : (src?.[key] ?? src?.resolve?.(key, params));
  // A resolver gets the params and may interpolate itself; re-running the plain
  // `{name}` replace on its answer is idempotent when it already did.
  if (hit != null) return interpolate(hit, params);
  return interpolate(DEFAULT_UI_LABELS[key], params);
}
