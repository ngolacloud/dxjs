# @dxjs/ui

A styled, **CSP-safe** component kit for the NgolaCloud / Seiva console: app
shell, stat cards, a sortable/searchable/paginated data table, and ~110 more
pieces (controls, feedback, navigation, pickers, calendar, gantt, planner,
kanban, carousel, upload, command palette, mobile sheets…).

Components only toggle CSS **classes** — the look lives in the served `ui.css` —
so they run under a strict CSP (`style-src 'self'`, no inline styles, no `eval`).
They build on `@dxjs/dom`'s safe sinks and `@dxjs/core` signals: output escaped,
deterministic teardown, `sideEffects: false` so apps pull only what they import.

```ts
import { dataTable } from "@dxjs/ui";
import "@dxjs/ui/ui.css";

dataTable({
  columns: [
    { key: "name", label: "Name", sortable: true },
    { key: "mrr", label: "MRR", numeric: true },
  ],
  rows,
  rowKey: (r) => r.id,
});
```

## Translating the kit

Every user-facing string the kit renders — visible text, `aria-label`, `title`,
`placeholder` — comes from one dictionary with English defaults. Two levers, and
you never touch the DOM after mount:

### 1. `setUiLabels(dict)` — once per application

```ts
import { setUiLabels } from "@dxjs/ui";

setUiLabels({
  searchPlaceholder: "Procurar…",
  tableSearchLabel: "Procurar registos",
  tableLabel: "Tabela de dados",
  tableEmpty: "Nenhum registo corresponde ao filtro.",
  tableRange: "A mostrar {from} – {to} de {total}",
  tablePrev: "‹ Anterior",
  tableNext: "Seguinte ›",
  tablePageOf: "Página {page} / {count}",
  prevPage: "Página anterior",
  nextPage: "Página seguinte",
});
```

Every table, pager and picker in the application now reads Portuguese. The
dictionary is **partial**: keys you leave out stay English, so you can translate
as you go.

`setUiLabels` writes a signal, so calling it **after** mount re-derives the text
in place — that is how a live language switcher works, with no remount:

```ts
languagePicker.onChange((lang) => setUiLabels(DICTS[lang]));
```

Pass `null` to go back to the built-in English.

### 2. `labels` on one call — wins over the registry

For the one table that needs different wording:

```ts
dataTable({
  columns, rows, rowKey,
  labels: { tableEmpty: "Nenhuma factura em atraso." },
});
```

Resolution order is **per-call `labels` → registry → English default**.

### Driving it from `@dxjs/i18n` (or any i18n layer)

`@dxjs/ui` does **not** depend on `@dxjs/i18n` — zero cost when you do not use
it. Pass `setUiLabels` a resolver instead of a dictionary and the two meet in one
line. Return `undefined` for a key you have not translated and the English
default applies:

```ts
import { createI18n } from "@dxjs/i18n";
import { setUiLabels } from "@dxjs/ui";

const i18n = createI18n({ messages: { "pt-AO": { ui: { tablePrev: "‹ Anterior" } } } });

setUiLabels((key, params) => {
  const hit = i18n.t(`ui.${key}`, params);
  // `t` echoes the key back when it is missing — treat that as "not translated".
  return hit === `ui.${key}` ? undefined : hit;
});
```

Because `i18n.t` reads the locale signal and the kit reads labels inside binding
thunks, `i18n.setLocale("fr")` alone retranslates the whole UI.

### Interpolation

A label may carry `{name}` placeholders; the component supplies the values
(`{from}`, `{to}`, `{total}` for a table's range, `{title}`, `{page}`,
`{count}`, `{column}`, `{n}`, `{priority}`…). Substitution is a plain string
replace — never `eval`, never a compiled template — so it stays CSP-safe. A
placeholder with no matching value is left as written rather than blanked, which
makes a wrong key visible instead of silent.

### The keys

`UiLabels` is the full, documented list; `DEFAULT_UI_LABELS` is the frozen
English fallback, handy as the base of a new dictionary:

```ts
import { DEFAULT_UI_LABELS, type UiLabels, type UiLabelKey } from "@dxjs/ui";

const PT: UiLabels = { ...DEFAULT_UI_LABELS, tablePrev: "‹ Anterior" };
```

They are grouped by where they appear: shared (`searchPlaceholder`, `remove`,
`close`, `cancel`, `confirm`, `prevPage`, `nextPage`, `prevMonth`, `nextMonth`…),
then `shell*`, `table*`, `pagination*`, `export*`, `upload*`/`byte*`, `filter*`,
`select*`, `timer*`, `command*`, `slide*`, `card*`, `gantt*`, `tasks*`, `time*`
and the rest. Your editor's completion on `UiLabelKey` is the fastest index.

A component option that already took a string — `title`, `ariaLabel`,
`placeholder`, `cancelLabel`, `emptyText`, `label`, `monthNames`,
`weekdayNames`, `dayLabels` — still wins over everything: those are content, not
chrome.

### Not covered yet

`datePicker`'s month and weekday names, `planner`'s day labels and `gantt`'s
month ruler are English arrays you override per call (`monthNames`,
`weekdayNames`, `dayLabels`). They are locale **data**, not chrome: the right fix
is to derive them from `Intl` the way `calendar` already does, which changes
behaviour rather than wording, so it is deliberately not part of this mechanism.

## Licence

MIT OR Apache-2.0
