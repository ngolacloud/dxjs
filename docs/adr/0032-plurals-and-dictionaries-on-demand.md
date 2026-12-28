# ADR 0032 — i18n: plural forms by suffix, dictionaries by loader

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issue #87.

---

## 1. Decision

1. **A plural is a set of keys**: `classes_one`, `classes_other`. It is the format of
   i18next's JSON v4, so an application that has those dictionaries keeps them. No ICU
   message syntax: that needs a parser.
2. **`t(key, { count })`** with a number tries `key_zero` for 0, the form that
   `Intl.PluralRules` names, `key_other`, and then `key`. The plain key comes last, so
   a message that already used `{count}` with no forms does not change.
3. **Each dictionary uses the rules of its own language**, the fallback one too.
4. **`addMessages(locale, messages)`** merges by group and re-derives what is on screen.
5. **`loaders`: locale → `() => Promise<dictionary>`.** `setLocale` switches when the
   dictionary is here, so no screen shows keys. A failure leaves the locale and rejects.
   Of overlapping calls, the last decides.

## 2. Consequences

- `setLocale` returns a promise. For a locale with no loader it still switches before it
  returns, so existing calls do not change.
- `options.messages` is no longer read again after `createI18n`: an application that
  wrote into that object to add messages has to call `addMessages`.
- **`pt` counts 0 as `one`** in Unicode's data, and `pt-AO` follows it: "0 aula". Where
  the text should be "0 aulas" or "nenhuma aula", write `key_zero`.
- `@dxjs/i18n` is 749 B, within its 768 B.
