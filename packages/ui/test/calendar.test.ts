import { readFileSync } from "node:fs";
import { body, fire } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal } from "@dxjs/core";
import { render } from "@dxjs/dom";
import { easterSunday, easterPlus, nthWeekday, holidaysFor, registerHolidays, holidayIndex } from "../src/holidays.ts";
import { calendar } from "../src/calendar.ts";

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
