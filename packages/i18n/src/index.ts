// @dxjs/i18n — a tiny, CSP-safe i18n layer with a REACTIVE locale, built on
// @dxjs/core signals and the platform `Intl` API. Defaults to Angolan Portuguese
// (pt-AO) with the Kwanza (AOA) as the default currency.
//
// Translation is a dictionary lookup + `{param}` interpolation via string
// replacement — no `eval`, no `new Function`, no template compilation of data,
// so it runs under a strict CSP. `t`/`n`/`d`/`currency` read the locale signal,
// so any binding that uses them re-derives when the locale changes.

import { signal, type Accessor } from "@dxjs/core";

/** A (possibly nested) message dictionary. Leaves are strings. A message that counts
 *  has one leaf per plural form: `classes_one`, `classes_other`. */
export interface Messages {
  [key: string]: string | Messages;
}

export interface I18nOptions {
  /** Initial locale (BCP-47). Defaults to "pt-AO". */
  locale?: string;
  /** Locale consulted when a key is missing in the active locale. */
  fallbackLocale?: string;
  /** Default currency for `currency()`. Defaults to "AOA" (Kwanza). */
  defaultCurrency?: string;
  /** locale → messages. */
  messages: Record<string, Messages>;
  /** locale → how to get a dictionary that is not in `messages`, asked for by
   *  `setLocale`: `{ "en-US": () => import("./en-US.js") }`. */
  loaders?: Record<string, () => Promise<Messages | { default: Messages }>>;
}

export interface I18n {
  /** Reactive current locale. */
  locale: Accessor<string>;
  /** Switch the active locale (re-derives every binding that read `t`/`n`/`d`). At
   *  once, or, for a locale that has a loader and no messages yet, when its dictionary
   *  is here. A load that fails leaves the locale as it was and rejects; the next call
   *  tries again. When calls overlap, the last one decides. */
  setLocale(locale: string): Promise<void>;
  /** Add messages to a locale, group by group; what is on screen re-derives. */
  addMessages(locale: string, messages: Messages): void;
  /** Translate `key` (dot-path) with optional `{param}` interpolation. Falls back
   *  to `fallbackLocale`, then returns the key itself if still unresolved.
   *
   *  With a number in `count`, the form is `key_zero` for 0, then the one that
   *  `Intl.PluralRules` names in the language of the dictionary (`key_one`,
   *  `key_few`…), then `key_other`, then `key`. */
  t(key: string, params?: Record<string, string | number>): string;
  /** Format a number with `Intl.NumberFormat` in the active locale. */
  n(value: number, options?: Intl.NumberFormatOptions): string;
  /** Format a date with `Intl.DateTimeFormat` in the active locale. */
  d(value: Date | number, options?: Intl.DateTimeFormatOptions): string;
  /** Format a currency amount (defaults to the configured `defaultCurrency`). */
  currency(value: number, currency?: string): string;
}

const DEFAULT_LOCALE = "pt-AO";
const DEFAULT_CURRENCY = "AOA";

function resolve(messages: Messages | undefined, key: string): string | undefined {
  let cur: string | Messages | undefined = messages;
  for (const part of key.split(".")) {
    if (cur && typeof cur === "object") cur = (cur as Messages)[part];
    else return undefined;
  }
  return typeof cur === "string" ? cur : undefined;
}

/** `add` over `base`, group by group. Neither is changed. */
function merge(base: Messages | undefined, add: Messages): Messages {
  const out = { ...base };
  for (const k in add) {
    const v = add[k]!;
    out[k] = typeof v === "string" ? v : merge(out[k] as Messages, v);
  }
  return out;
}

function interpolate(str: string, params?: Record<string, string | number>): string {
  if (!params) return str;
  // Only substitutes `{name}` placeholders with provided values — a plain string
  // replace, never code execution.
  return str.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : whole,
  );
}

/** Create a reactive i18n instance. */
export function createI18n(options: I18nOptions): I18n {
  const locale = signal(options.locale ?? DEFAULT_LOCALE);
  const fallback = options.fallbackLocale;
  const defaultCurrency = options.defaultCurrency ?? DEFAULT_CURRENCY;
  // One signal for all: a dictionary that arrives re-derives like a locale that changes.
  const messages = signal(options.messages);
  let asked = 0;

  // Cache Intl formatters (constructing them is relatively costly). Keyed by
  // locale + serialized options.
  const numCache = new Map<string, Intl.NumberFormat>();
  const dateCache = new Map<string, Intl.DateTimeFormat>();
  const numFmt = (loc: string, opts?: Intl.NumberFormatOptions): Intl.NumberFormat => {
    const k = loc + "|" + (opts ? JSON.stringify(opts) : "");
    let f = numCache.get(k);
    if (!f) {
      f = new Intl.NumberFormat(loc, opts);
      numCache.set(k, f);
    }
    return f;
  };
  const dateFmt = (loc: string, opts?: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
    const k = loc + "|" + (opts ? JSON.stringify(opts) : "");
    let f = dateCache.get(k);
    if (!f) {
      f = new Intl.DateTimeFormat(loc, opts);
      dateCache.set(k, f);
    }
    return f;
  };

  const addMessages = (loc: string, add: Messages): void => {
    const all = messages.peek();
    messages.set({ ...all, [loc]: merge(all[loc], add) });
  };
  const lookup = (loc: string | undefined, key: string, count: unknown): string | undefined => {
    const dict = loc && messages()[loc];
    if (!dict) return;
    const form = (name: string): string | undefined => resolve(dict, `${key}_${name}`);
    return (
      (typeof count === "number"
        ? (count === 0 ? form("zero") : undefined) ?? form(new Intl.PluralRules(loc).select(count)) ?? form("other")
        : undefined) ?? resolve(dict, key)
    );
  };

  return {
    locale: () => locale(),
    async setLocale(next: string): Promise<void> {
      const mine = ++asked;
      const load = messages.peek()[next] ? undefined : options.loaders?.[next];
      if (load) {
        const m = await load();
        addMessages(next, (typeof m.default === "object" ? m.default : m) as Messages);
      }
      if (mine === asked) locale.set(next);
    },
    addMessages,
    t(key: string, params?: Record<string, string | number>): string {
      const loc = locale(); // reactive dependency
      const count = params?.count;
      return interpolate(lookup(loc, key, count) ?? lookup(fallback, key, count) ?? key, params);
    },
    n(value: number, opts?: Intl.NumberFormatOptions): string {
      return numFmt(locale(), opts).format(value);
    },
    d(value: Date | number, opts?: Intl.DateTimeFormatOptions): string {
      return dateFmt(locale(), opts).format(value);
    },
    currency(value: number, currency?: string): string {
      return numFmt(locale(), { style: "currency", currency: currency ?? defaultCurrency }).format(value);
    },
  };
}
