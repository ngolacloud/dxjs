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

## Beside an application that already has `dx-` classes

`ui.css` styles the whole page. If your application has a `.dx-btn` of its own, load
`ui.scoped.css` instead and put the kit in an element with the class `dxjs-root`:

```html
<link rel="stylesheet" href="/app.css" />
<link rel="stylesheet" href="/ui.scoped.css" />
…
<div class="dxjs-root" id="new-part"></div>
```

Outside that element nothing changes; inside, your rules for the same names do not reach
the kit. Re-point its tokens on `.dxjs-root`, where you would use `:root`.
[ADR 0034](../../docs/adr/0034-the-kit-inside-one-element.md) has the limits.

If you only need your rules to win, the normal file in a layer is enough:
`@import url("/ui.css") layer(dxjs);`.

## Re-pointing the accent

A fill and the text on it are two tokens. When you change one, change the other:
`--dx-accent` with `--dx-accent-ink`, `--dx-neg` with `--dx-neg-ink`, `--dx-primary` with
`--dx-primary-ink`.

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

### It is not a one-shot start-up call

The registry is a signal and the components read it **inside their binding
thunks**, so every label is resolved again each time its text is drawn. A second
`setUiLabels` therefore retranslates whatever is already on screen, in place —
nothing remounted, no page reload. That is the whole point: an application whose
users switch language at runtime calls it from the one place that already
switches the locale, not once at boot.

```ts
function setLocale(lang) {
  myI18n.setLocale(lang);
  setUiLabels(DICTS[lang]);   // ← here, not once at start-up
}
```

Miss this and a language picker leaves every mounted table, calendar and date
picker in the old language until the page reloads. (With the resolver form below
your own `setLocale` retranslates the **labels** by itself, as long as the
resolver reads a reactive locale — but see the warning there about
`weekdayNames`, which no resolver can carry.)

Pass `null` to go back to the built-in English.

### 2. `labels` on one call — wins over the registry

For the one table that needs different wording:

```ts
dataTable({
  columns, rows, rowKey,
  labels: { tableEmpty: "Nenhuma factura em atraso." },
});
```

Resolution order is **per-call `labels` → the registry's own key → the
registry's `resolve` → English default**.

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
thunks, `i18n.setLocale("fr")` alone retranslates every **label**.

#### A bare resolver carries no `weekdayNames`

A resolver answers a label key with one string; `weekdayNames` is seven, so no
resolver can supply it. The two are not alternatives — `resolve` says *how to
look a label up*, `weekdayNames` says *what the locale's names are* — so put
both in the one object:

```ts
setUiLabels({
  resolve: (key, params) => lookup(`ui.${key}`, params),
  weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
});
```

A spelled-out key in that object wins over its own `resolve`, and a per-call
`labels` still wins over both. Passing a bare function stays shorthand for
`{ resolve: fn }`.

This matters most in the language that needed `weekdayNames` in the first place:
an application in European Portuguese that reaches for the resolver and stops
there gets its labels translated and its calendar still showing "domingo
segunda terça…" clipped to fit. If you set `weekdayNames`, you are back to
calling `setUiLabels` yourself whenever the language changes, because that is
the call that carries them.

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

### Weekday names, and why they are not a label

A label has a universal English default the kit can fall back to. Weekday names
do not — the right value depends on the locale — so they live in the same
dictionary under their own key, and the kit uses them only when you set them:

```ts
setUiLabels({ weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] });
```

**Sunday first, always**, whatever `weekStart` is: the component rotates the
array. `calendar`, `datePicker` and `dateRangePicker` all read it, and each still
takes its own `weekdayNames` per call, which wins. Like every other entry it is
application-wide, so it applies whatever each component's `locale` is; a calendar
that must show another language passes its own in the call.

Left unset, `calendar` takes the names from its `locale` via `Intl` and the
pickers use their English constant. You will want to set it for European
Portuguese: CLDR's *abbreviated* weekday for `pt-PT` and `pt-AO` is the whole
word — `"domingo"`, `"segunda"` … — where `pt-BR` gives `"dom."`, `"seg."`. Seven
whole words do not fit a seven-column grid, so the header clips them with an
ellipsis and keeps the full name on the element's `title`. That is deliberate:
the kit will not invent an abbreviation for a language it does not know, and the
clipping is the visible sign that the convention is yours to supply.

### Not covered yet

`datePicker`'s `monthNames`, `planner`'s `dayLabels` and `gantt`'s month ruler
are still English arrays you override per call. They are locale **data** like the
weekday names; the better fix for the first two is to derive them from `Intl` the
way `calendar` already does, which changes behaviour rather than wording, so it
is deliberately not part of this mechanism.

## Licence

MIT OR Apache-2.0
