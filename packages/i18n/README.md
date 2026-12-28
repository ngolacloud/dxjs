# @dxjs/i18n

A tiny, CSP-safe i18n layer for dxjs with a **reactive locale**, built on
`@dxjs/core` signals and the platform `Intl` API. Defaults to Angolan Portuguese
(**pt-AO**) and the Kwanza (**AOA**, `Kz`).

```ts
import { createI18n } from "@dxjs/i18n";

const i18n = createI18n({
  fallbackLocale: "pt-AO",
  messages: {
    "pt-AO": { greeting: "Olá, {name}!", nav: { users: "Utilizadores" } },
    "en-US": { greeting: "Hello, {name}!" },
  },
});

i18n.t("greeting", { name: "Ana" }); // "Olá, Ana!"
i18n.currency(1234.5);               // "1 234,50 Kz"
i18n.n(1234567.89);                  // "1 234 567,89"

// Reactive: any binding that read t/n/d re-derives when the locale changes.
i18n.setLocale("en-US");
```

Translation is dictionary lookup + `{param}` string interpolation — no `eval`,
no `new Function`, no data templating — so it runs under a strict CSP.

## Plurals

One key per form, as in i18next's JSON v4. `count` picks it with `Intl.PluralRules`:

```ts
// { classes_zero: "nenhuma aula", classes_one: "{count} aula", classes_other: "{count} aulas" }
i18n.t("classes", { count: 3 }); // "3 aulas"
```

The order is `_zero` for 0, the form the language names (`_one`, `_few`, `_many`…),
`_other`, and then the key with no suffix. Unicode counts 0 as `one` in Portuguese, so
write a `_zero` where "0 aula" is not what you want.

## Dictionaries on demand

```ts
const i18n = createI18n({
  messages: { "pt-AO": pt },
  fallbackLocale: "pt-AO",
  loaders: { "en-US": () => import("./en-US.js") }, // the default export is the dictionary
});

try {
  await i18n.setLocale("en-US"); // switches when the dictionary is here
} catch (e) {
  // It did not arrive: the locale is what it was. Calling again tries again.
}
i18n.addMessages("pt-AO", { reports: { title: "Relatórios" } }); // for one part of the app
```

A locale that has only a loader has no words until `setLocale` asks for them, the
initial `locale` too.

Out of scope (later): ICU `select`, ordinal plurals, message extraction, RTL.
