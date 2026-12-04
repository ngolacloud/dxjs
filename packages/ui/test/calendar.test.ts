import { readFileSync } from "node:fs";
import { body, fire } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal } from "@dxjs/core";
import { render } from "@dxjs/dom";
import { easterSunday, easterPlus, nthWeekday, holidaysFor, registerHolidays, holidayIndex } from "../src/holidays.ts";
import { calendar } from "../src/calendar.ts";
import { datePicker, dateRangePicker } from "../src/pickers.ts";
import { setUiLabels } from "../src/labels.ts";

// --- holiday engine --------------------------------------------------------
test("easterSunday matches known Gregorian dates", () => {
  assert.equal(easterSunday(2026).toISOString().slice(0, 10), "2026-04-05");
  assert.equal(easterSunday(2025).toISOString().slice(0, 10), "2025-04-20");
  assert.equal(easterSunday(2024).toISOString().slice(0, 10), "2024-03-31");
  // Good Friday 2026 = Easter - 2
  assert.equal(easterPlus(2026, -2).toISOString().slice(0, 10), "2026-04-03");
});

test("nthWeekday computes the n-th weekday of a month (UTC)", () => {
  // 1st Monday of Sep 2026 = 2026-09-07
  assert.equal(nthWeekday(2026, 9, 1, 1).toISOString().slice(0, 10), "2026-09-07");
  // 3rd Sunday of June 2026 = 2026-06-21
  assert.equal(nthWeekday(2026, 6, 0, 3).toISOString().slice(0, 10), "2026-06-21");
});

test("Angola (pt-AO) public holidays for 2026 include the national days", () => {
  const h = holidaysFor("pt-AO", 2026);
  const dates = new Set(h.map((x) => x.date));
  assert.ok(dates.has("2026-01-01"), "Ano Novo");
  assert.ok(dates.has("2026-11-11"), "Independência");
  assert.ok(dates.has("2026-02-17"), "Carnaval (Easter-47)"); // movable
  assert.ok(dates.has("2026-04-03"), "Sexta-feira Santa");
  assert.ok(dates.has("2026-09-17"), "Herói Nacional");
  // language-prefix fallback: unknown region → "pt" not registered → "en"
  assert.ok(holidaysFor("xx-YY", 2026).some((x) => x.date === "2026-01-01"));
});

test("registerHolidays adds a custom region; holidayIndex merges years", () => {
  registerHolidays("zz-TEST", (y) => [{ date: `${y}-07-15`, name: "Test Day", type: "public" }]);
  assert.equal(holidaysFor("zz-TEST", 2030)[0]!.date, "2030-07-15");
  const idx = holidayIndex("pt-AO", [2025, 2026]);
  assert.ok(idx.has("2025-11-11") && idx.has("2026-11-11"));
});

// --- calendar component ----------------------------------------------------
test("calendar renders the selected month, localized, with holiday + event marks", () => {
  const host = body();
  const sel = signal("2026-11-11");
  render(
    calendar({
      value: () => sel(),
      locale: "pt-AO",
      holidays: true,
      events: [{ date: "2026-11-20", title: "Deploy", tone: "info" }],
      onSelect: (iso) => sel.set(iso),
    }),
    host,
  );
  // 7 weekday headers
  assert.equal(host.querySelectorAll(".dx-cal-wd").length, 7);
  // November 2026 has 30 day buttons
  assert.equal(host.querySelectorAll(".dx-cal-cell:not(.is-empty)").length, 30);
  // Independence day (11) is marked holiday + selected
  const cells = [...host.querySelectorAll(".dx-cal-cell:not(.is-empty)")];
  const d11 = cells.find((c) => c.querySelector(".dx-cal-num")!.textContent === "11")!;
  assert.ok(d11.classList.contains("is-holiday"), "11 Nov is a holiday");
  assert.ok(d11.classList.contains("is-selected"), "11 Nov is selected");
  assert.equal(d11.getAttribute("title"), "Dia da Independência Nacional");
  // event dot on the 20th
  const d20 = cells.find((c) => c.querySelector(".dx-cal-num")!.textContent === "20")!;
  assert.ok(d20.querySelector(".dx-cal-ev"), "event marker on the 20th");
  // selecting the 5th fires onSelect
  const d5 = cells.find((c) => c.querySelector(".dx-cal-num")!.textContent === "5")!;
  fire(d5, "click");
  assert.equal(sel(), "2026-11-05");
});

test("calendar next-month navigation updates the title", () => {
  const host = body();
  render(calendar({ value: () => "2026-01-15", locale: "en" }), host);
  const title = () => host.querySelector(".dx-cal-title")!.textContent;
  assert.ok(/January 2026/i.test(title()!), `got ${title()}`);
  fire(host.querySelector('[aria-label="Next month"]')!, "click");
  assert.ok(/February 2026/i.test(title()!), `got ${title()}`);
});

// --- sentence case, not title case ----------------------------------------
// Intl gives the month header in the locale's own casing: "novembro de 2026" in
// pt, "novembre 2026" in fr, "November 2026" in en. `text-transform: capitalize`
// capitalises EVERY word, so pt came out "Novembro De 2026" — the preposition
// "de" wrongly capitalised. The component must not case the string itself, and
// the stylesheet must raise only its FIRST letter.
test("calendar: the month header keeps Intl's own casing — the kit never title-cases it", () => {
  for (const [locale, expected] of [
    ["pt-AO", "novembro de 2026"],
    ["pt-PT", "novembro de 2026"],
    ["fr-FR", "novembre 2026"],
    ["es-ES", "noviembre de 2026"],
    ["en-GB", "November 2026"],
  ] as const) {
    const host = body();
    render(calendar({ locale, value: "2026-11-15" }), host);
    const title = host.querySelector(".dx-cal-title")!.textContent!.trim();
    // Exactly what Intl produced — no per-word capitalisation in JS.
    assert.equal(
      title,
      new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(Date.UTC(2026, 10, 1)),
      ),
    );
    assert.equal(title, expected, `${locale} month header`);
  }
});

test("ui.css: no rule title-cases locale text with `text-transform: capitalize`", () => {
  const css = readFileSync(new URL("../ui.css", import.meta.url), "utf8");
  // Strip comments so the rule explained in the stylesheet does not trip this.
  const offenders = css
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .map((line, i) => [i + 1, line] as const)
    .filter(([, line]) => /text-transform:\s*capitalize/.test(line));
  assert.deepEqual(
    offenders.map(([n, l]) => `ui.css:${n} ${l.trim()}`),
    [],
    "capitalize raises EVERY word (pt `de`, fr `de`, nl `van`) — use ::first-letter",
  );
  // And the replacement is in place where the locale text lives.
  assert.match(css, /\.dx-cal-title::first-letter\s*\{[^}]*text-transform:\s*uppercase/);
  assert.match(css, /\.dx-cal-wd::first-letter\s*\{[^}]*text-transform:\s*uppercase/);
});

// --- weekday names: the locale, or the convention you pass -----------------
// CLDR's abbreviated weekday for EUROPEAN Portuguese is the whole word
// ("segunda"), unlike pt-BR ("seg."). Seven whole words do not fit a 7-column
// grid. The kit does not invent an abbreviation; it clips (keeping the full name
// on `title`) and lets you pass the convention you want.
test("calendar: weekday names come from the locale, with the full name on title", () => {
  const host = body();
  render(calendar({ locale: "pt-AO", value: "2026-11-15" }), host);
  const wd = [...host.querySelectorAll(".dx-cal-wd")] as HTMLElement[];
  assert.equal(wd.length, 7);
  // Exactly what Intl gave — nothing truncated or invented in JS.
  const intl = new Intl.DateTimeFormat("pt-AO", { weekday: "short", timeZone: "UTC" });
  const expected = Array.from({ length: 7 }, (_, i) => intl.format(new Date(Date.UTC(1970, 0, 4 + i))));
  assert.deepEqual(wd.map((e) => e.textContent), expected);
  // The full name is on `title`, because the CSS clips what overflows.
  assert.deepEqual(wd.map((e) => e.getAttribute("title")), expected);
});

test("calendar: `weekdayNames` per call wins, and is rotated by weekStart", () => {
  const PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
  const sunday = body();
  render(calendar({ locale: "pt-AO", weekdayNames: PT, value: "2026-11-15" }), sunday);
  assert.deepEqual([...sunday.querySelectorAll(".dx-cal-wd")].map((e) => e.textContent), PT);

  const monday = body();
  render(calendar({ locale: "pt-AO", weekdayNames: PT, weekStart: 1, value: "2026-11-15" }), monday);
  assert.deepEqual(
    [...monday.querySelectorAll(".dx-cal-wd")].map((e) => e.textContent),
    ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"],
    "the array is always Sunday-first; the component rotates it",
  );
});

test("calendar: setUiLabels({ weekdayNames }) sets them application-wide, reactively", () => {
  const host = body();
  render(calendar({ locale: "pt-AO", value: "2026-11-15" }), host);
  const row = host.querySelector(".dx-cal-dow")!;
  assert.equal(row.querySelector(".dx-cal-wd")!.textContent, "domingo");

  // ONE call at start-up; no remount.
  setUiLabels({ weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] });
  assert.equal(host.querySelector(".dx-cal-dow"), row);
  assert.deepEqual(
    [...host.querySelectorAll(".dx-cal-wd")].map((e) => e.textContent),
    ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  );

  // Back to the locale's own names.
  setUiLabels(null);
  assert.equal(host.querySelector(".dx-cal-wd")!.textContent, "domingo");
});

test("calendar: a per-call `weekdayNames` beats the registry", () => {
  setUiLabels({ weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] });
  const host = body();
  const narrow = ["D", "S", "T", "Q", "Q", "S", "S"];
  render(calendar({ locale: "pt-AO", weekdayNames: narrow, value: "2026-11-15" }), host);
  assert.deepEqual([...host.querySelectorAll(".dx-cal-wd")].map((e) => e.textContent), narrow);
  setUiLabels(null);
});

test("calendar: an array that is not exactly seven long is ignored, not rendered short", () => {
  setUiLabels({ weekdayNames: ["Dom", "Seg"] });
  const host = body();
  render(calendar({ locale: "pt-AO", value: "2026-11-15" }), host);
  // Falls back to the locale rather than drawing a two-column header.
  assert.equal(host.querySelectorAll(".dx-cal-wd").length, 7);
  assert.equal(host.querySelector(".dx-cal-wd")!.textContent, "domingo");
  setUiLabels(null);
});

test("datePicker/dateRangePicker take the same registry weekdayNames", () => {
  const plain = body();
  render(datePicker({}), plain);
  // Unset, the pickers keep their English constant (they do not read `locale`).
  assert.equal(plain.querySelector(".dx-dp-wd")!.textContent, "Su");

  setUiLabels({ weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] });
  const dp = body();
  render(datePicker({}), dp);
  assert.deepEqual(
    [...dp.querySelectorAll(".dx-dp-wd")].map((e) => e.textContent),
    ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  );
  const dr = body();
  render(dateRangePicker({}), dr);
  assert.equal(dr.querySelector(".dx-dp-wd")!.textContent, "Dom");
  setUiLabels(null);
});

test("ui.css: the weekday header clips instead of pushing its columns apart", () => {
  const css = readFileSync(new URL("../ui.css", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const sel of [".dx-cal-wd", ".dx-dp-wd"]) {
    const rule = new RegExp(`\\${sel}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    // min-width:0 is the part that is easy to forget: without it a grid item
    // refuses to shrink below its content and the ellipsis never engages.
    for (const decl of ["min-width: 0", "overflow: hidden", "text-overflow: ellipsis", "white-space: nowrap"]) {
      assert.ok(rule.includes(decl), `${sel} is missing \`${decl}\``);
    }
  }
});

test("datePicker: setUiLabels after mount re-derives its header too — no remount", () => {
  const host = body();
  render(datePicker({}), host);
  const row = host.querySelector(".dx-dp-dow")!;
  assert.equal(row.querySelector(".dx-dp-wd")!.textContent, "Su");

  setUiLabels({ weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"] });
  assert.equal(host.querySelector(".dx-dp-dow"), row, "same node");
  assert.equal(host.querySelector(".dx-dp-wd")!.textContent, "Dom");
  setUiLabels(null);
  assert.equal(host.querySelector(".dx-dp-wd")!.textContent, "Su");
});
