// Issue #87: plural forms, and dictionaries that arrive when they are asked for.
import { test } from "node:test";
import assert from "node:assert/strict";
import { effect } from "@dxjs/core";
import { createI18n, type Messages } from "../src/index.ts";

test("#87: count picks the form of the active language", () => {
  const i18n = createI18n({
    locale: "en-US",
    messages: {
      "en-US": { nav: { classes_one: "{count} class", classes_other: "{count} classes" } },
      zh: { nav: { classes_other: "{count} 节课" } },
      pl: { nav: { classes_one: "{count} lekcja", classes_few: "{count} lekcje", classes_many: "{count} lekcji", classes_other: "{count} lekcji." } },
    },
  });
  const say = (n: number): string => i18n.t("nav.classes", { count: n });
  assert.deepEqual([0, 1, 2].map(say), ["0 classes", "1 class", "2 classes"]);
  void i18n.setLocale("zh");
  assert.deepEqual([1, 2].map(say), ["1 节课", "2 节课"]);
  void i18n.setLocale("pl");
  assert.deepEqual([1, 3, 5, 1.5].map(say), ["1 lekcja", "3 lekcje", "5 lekcji", "1.5 lekcji."]);
});

test("#87: a form that is not in the dictionary falls to _other, then to the plain key", () => {
  const i18n = createI18n({
    messages: { "pt-AO": { a_one: "{count} aula", a_other: "{count} aulas", b: "{count} itens", c_zero: "nenhuma", c_one: "uma", c_other: "várias" } },
  });
  assert.equal(i18n.t("a", { count: 1_000_000 }), "1000000 aulas", "pt has a form `many`");
  assert.equal(i18n.t("b", { count: 1 }), "1 itens", "a message with no forms stays what it was");
  assert.equal(i18n.t("b", { count: "3" }), "3 itens", "a string counts nothing");
  assert.deepEqual([0, 1, 2].map((n) => i18n.t("c", { count: n })), ["nenhuma", "uma", "várias"]);
  assert.equal(i18n.t("a"), "a", "no count, no form");
});

test("#87: the fallback dictionary uses the rules of its own language", () => {
  const i18n = createI18n({ locale: "zh", fallbackLocale: "en", messages: { zh: {}, en: { x_one: "one x", x_other: "{count} x" } } });
  assert.equal(i18n.t("x", { count: 1 }), "one x");
});

test("#87: addMessages adds by group, and what is on screen follows", () => {
  const given: Record<string, Messages> = { "pt-AO": { nav: { home: "Início" } } };
  const i18n = createI18n({ messages: given });
  const seen: string[] = [];
  const stop = effect(() => void seen.push(`${i18n.t("nav.home")} ${i18n.t("nav.users")}`));
  i18n.addMessages("pt-AO", { nav: { users: "Utilizadores" } });
  assert.deepEqual(seen, ["Início nav.users", "Início Utilizadores"]);
  assert.deepEqual(given, { "pt-AO": { nav: { home: "Início" } } }, "the caller's object is not touched");
  stop();
});

function deferred<T>(): { promise: Promise<T>; ok: (v: T) => void; no: (e: unknown) => void } {
  let ok!: (v: T) => void, no!: (e: unknown) => void;
  const promise = new Promise<T>((a, b) => ((ok = a), (no = b)));
  return { promise, ok, no };
}

test("#87: setLocale switches only when the dictionary is there, and loads it once", async () => {
  const d = deferred<{ default: Messages }>();
  let calls = 0;
  const i18n = createI18n({ messages: { "pt-AO": { hi: "Olá" } }, loaders: { en: () => (calls++, d.promise) } });
  const seen: string[] = [];
  const stop = effect(() => void seen.push(`${i18n.locale()} ${i18n.t("hi")}`));
  const done = i18n.setLocale("en");
  await Promise.resolve();
  assert.equal(i18n.locale(), "pt-AO", "still waiting");
  d.ok({ default: { hi: "Hello" } });
  await done;
  assert.equal(seen.at(-1), "en Hello");
  assert.ok(!seen.includes("en hi"), "never the new locale without its words");
  await i18n.setLocale("pt-AO");
  await i18n.setLocale("en");
  assert.equal(calls, 1);
  stop();
});

test("#87: a load that fails leaves the locale, says why, and can be tried again", async () => {
  let up = false;
  const i18n = createI18n({
    messages: { "pt-AO": { hi: "Olá" } },
    loaders: { en: async () => { if (!up) throw new Error("offline"); return { hi: "Hello" }; } },
  });
  await assert.rejects(i18n.setLocale("en"), /offline/);
  assert.equal(i18n.locale(), "pt-AO");
  assert.equal(i18n.t("hi"), "Olá");
  up = true;
  await i18n.setLocale("en");
  assert.equal(i18n.t("hi"), "Hello");
});

test("#87: when choices overlap, the last one decides", async () => {
  const en = deferred<Messages>();
  const i18n = createI18n({ messages: { "pt-AO": { hi: "Olá" }, fr: { hi: "Salut" } }, loaders: { en: () => en.promise } });
  const slow = i18n.setLocale("en");
  void i18n.setLocale("fr");
  assert.equal(i18n.locale(), "fr", "a dictionary that is here switches at once");
  en.ok({ hi: "Hello" });
  await slow;
  assert.equal(i18n.locale(), "fr");
});
