// @dxjs/forms — signal-reactive forms (the dxjs answer to react-hook-form).
//
// Field values live in a single signal; `errors`, `isValid` and `dirty` are
// computeds derived from them, so the UI updates surgically. Validation is a plain
// `(values) => { field: message }` function — bring your own, or adapt a zod schema
// with `zodValidate(schema)` (duck-typed; @dxjs/forms does NOT depend on zod). No
// eval, no globals; built on @dxjs/core.

import { signal, computed, untrack, batch, onCleanup, type Accessor } from "@dxjs/core";

/**
 * Validation messages keyed by field path. A top-level field is its own name; a
 * nested value is its whole path joined by dots (`linhas.0.nome`); an error that
 * belongs to no field sits under {@link FORM_ERROR}.
 */
export type FieldErrors<V> = Partial<Record<keyof V, string>> & { [path: string]: string | undefined };
export type Validator<V> = (values: V) => FieldErrors<V>;
/** A check that needs the server (is this name taken?). It gets the values and an
 *  `AbortSignal` that fires when newer values replace them; a rejection becomes
 *  the form's error ({@link FORM_ERROR}). */
export type AsyncValidator<V> = (values: V, ctx: { signal: AbortSignal }) => Promise<FieldErrors<V>>;

type Depth = [never, 0, 1, 2, 3, 4];
/** The named keys of `T`, without an index signature's `string`/`number`. */
type Named<T> = keyof { [K in keyof T as string extends K ? never : number extends K ? never : K]: 0 } & string;
/** Every dotted path into `T`: `"cliente"`, `"cliente.nif"`, `"linhas"`,
 *  `` `linhas.${number}` ``, `` `linhas.${number}.qtd` ``… (five levels deep). */
export type Path<T, D extends number = 5> = [D] extends [never]
  ? never
  : T extends readonly (infer E)[]
    ? `${number}` | `${number}.${Path<E, Depth[D]>}`
    : T extends Date | RegExp | ((...a: never[]) => unknown)
      ? never
      : T extends object
        ? { [K in Named<T>]: K | `${K}.${Path<T[K], Depth[D]>}` }[Named<T>]
        : never;
/** The type of the value at `P` in `T`. */
export type PathValue<T, P extends string> = P extends `${infer K}.${infer R}`
  ? PathValue<Step<T, K>, R>
  : Step<T, P>;
type Step<T, K extends string> = T extends readonly (infer E)[]
  ? K extends `${number}`
    ? E
    : never
  : K extends keyof NonNullable<T>
    ? NonNullable<T>[K]
    : never;
/** A key with a dot is a path: the key overloads refuse it, so a misspelt path
 *  is an error even when `V` has an index signature. */
type NoDot<K> = K extends `${string}.${string}` ? never : unknown;
/** The paths in `T` that hold an array. */
export type ArrayPath<T> = { [P in Path<T>]: PathValue<T, P> extends readonly unknown[] ? P : never }[Path<T>];

/** Rows of an array field, with a key that follows each row (for `list()`). */
export interface FieldArray<E> {
  items: Accessor<E[]>;
  /** One key per row, stable across `insert`, `remove` and `move`. An array
   *  replaced from outside with another length is new rows, with new keys. */
  keys: Accessor<number[]>;
  append(item: E): void;
  insert(index: number, item: E): void;
  /** Out of range: nothing changes. */
  remove(index: number): void;
  /** Out of range: nothing changes. */
  move(from: number, to: number): void;
}

/** The key of the error that belongs to the whole form, not to one field: a
 *  cross-field rule such as "the passwords do not match" (ADR 0023). */
export const FORM_ERROR = "";

export interface FieldBinding<T> {
  value: Accessor<T>;
  /** For text inputs: reads `event.target.value` into the field. */
  onInput: (event: { target: { value: unknown } }) => void;
  /** Marks the field touched (e.g. on blur). */
  onBlur: () => void;
}

export interface Form<V extends Record<string, unknown>> {
  /** Reactive snapshot of all field values. */
  values: Accessor<V>;
  /** A value by its key, or a nested one by its dotted path (`"linhas.0.qtd"`). */
  value<P extends Path<V>>(path: P): Accessor<PathValue<V, P>>;
  value<K extends keyof V>(name: K & NoDot<K>): Accessor<V[K]>;
  /** Replace the value at a key or a dotted path, copying only the branch it
   *  walks; a missing step is created (an array for a numeric key). */
  setValue<P extends Path<V>>(path: P, value: PathValue<V, P>): void;
  setValue<K extends keyof V>(name: K & NoDot<K>, value: V[K]): void;
  /** Reactive validation errors (empty when valid). */
  errors: Accessor<FieldErrors<V>>;
  /** The field's own error, else the first error nested under it: `error("linhas")`
   *  shows `linhas.0.nome`. A whole path (`"linhas.0.nome"`) reads just that one. */
  error<K extends keyof V>(name: K | `${K & string}.${string}`): Accessor<string | undefined>;
  /** The error that belongs to no field ({@link FORM_ERROR}); it keeps the form invalid. */
  formError: Accessor<string | undefined>;
  /** The path of the error to focus: fields in the order of `initial`, a nested
   *  path under its field, then paths the form does not have, then
   *  {@link FORM_ERROR}. `undefined` when there is no error. */
  firstError: Accessor<string | undefined>;
  /** Show the server's answer (a 422, a 409) on the form; {@link problemErrors}
   *  reads a Problem Details body. An edit clears the errors of that field, nested
   *  ones included, and the form's error; `reset` clears all. On the same path the
   *  client's own rules win. */
  setErrors(errors: FieldErrors<V>): void;
  touched<K extends keyof V>(name: K): Accessor<boolean>;
  /** True once any value differs from the initial values. */
  dirty: Accessor<boolean>;
  /** False while the async check is pending or in flight: "valid" is not known yet. */
  isValid: Accessor<boolean>;
  /** True from an edit that passes the sync rules until the async check of those
   *  values answers. Always false without `asyncValidate`. */
  validating: Accessor<boolean>;
  /** True while a submit runs: awaiting the async check, then `onValid`'s promise.
   *  A submit started meanwhile is ignored (no double submit). */
  isSubmitting: Accessor<boolean>;
  /** Handlers for binding a single field to an input. */
  field<P extends Path<V>>(path: P): FieldBinding<PathValue<V, P>>;
  field<K extends keyof V>(name: K & NoDot<K>): FieldBinding<V[K]>;
  /** The rows of the array at `path`, with stable keys and edits that keep them. */
  array<P extends ArrayPath<V>>(path: P): FieldArray<PathValue<V, P> extends ReadonlyArray<infer E> ? E : never>;
  /** Returns a submit handler: marks all fields touched, validates, and calls
   *  `onValid(values)` only when the form is valid. A pending async check runs at
   *  once and is awaited first. The handler's promise settles with `onValid`'s,
   *  and rejects with it: a failed save is the caller's to handle. When the submit
   *  is blocked, `onInvalid` gets {@link Form.firstError} (to focus that field). */
  handleSubmit(
    onValid: (values: V) => unknown,
    onInvalid?: (first: string | undefined, errors: FieldErrors<V>) => void,
  ): (event?: { preventDefault?: () => void }) => Promise<void>;
  /** Restore the initial values and clear touched state. */
  reset(): void;
}

export interface FormOptions<V> {
  initial: V;
  validate?: Validator<V>;
  /** Runs only when `validate` passes, `asyncDebounce` ms after the last edit
   *  (and on creation); the newest values win, an older call is aborted and its
   *  answer dropped. Its errors join `validate`'s, and any edit clears them until
   *  the new answer comes. */
  asyncValidate?: AsyncValidator<V>;
  /** Milliseconds of quiet before `asyncValidate` runs. Default 300. */
  asyncDebounce?: number;
}

/** Create a reactive form over `initial` values with optional `validate`. */
export function createForm<V extends Record<string, unknown>>(options: FormOptions<V>): Form<V> {
  const initial = options.initial;
  const values = signal<V>({ ...initial });
  const touchedMap = signal<Record<string, boolean>>({});

  const asyncErrors = signal<FieldErrors<V>>({});
  const serverErrors = signal<FieldErrors<V>>({});
  const validating = signal(false);
  const submitting = signal(false);
  const syncErrors = computed<FieldErrors<V>>(() => (options.validate ? options.validate(values()) : {}));
  const errors = computed<FieldErrors<V>>(() => ({ ...serverErrors(), ...asyncErrors(), ...syncErrors() }));
  const isValid = computed(() => Object.keys(errors()).length === 0 && !validating());
  const dirty = computed(() => {
    const v = values();
    return (Object.keys(initial) as Array<keyof V>).some((k) => !Object.is(v[k], initial[k]));
  });

  // FM-02. `ctrl` names the one check whose answer may land; any edit replaces
  // it, so an older answer finds itself stale and is dropped.
  let timer: ReturnType<typeof setTimeout> | undefined;
  let ctrl: AbortController | undefined;
  let running: Promise<void> | undefined;
  const stop = (): void => {
    clearTimeout(timer);
    ctrl?.abort();
    timer = ctrl = running = undefined;
  };
  const check = (): Promise<void> => {
    timer = undefined;
    const c = (ctrl = new AbortController());
    const v = untrack(values);
    return (running = Promise.resolve()
      .then(() => options.asyncValidate!(v, { signal: c.signal }))
      .catch((err: unknown) => ({ [FORM_ERROR]: err instanceof Error ? err.message : String(err) }) as FieldErrors<V>)
      .then((found) => {
        if (ctrl !== c) return;
        ctrl = running = undefined;
        batch(() => {
          asyncErrors.set(found || {});
          validating.set(false);
        });
      }));
  };
  const schedule = (): void => {
    if (!options.asyncValidate) return;
    stop();
    const ok = Object.keys(untrack(syncErrors)).length === 0;
    batch(() => {
      asyncErrors.set({});
      validating.set(ok);
    });
    if (ok) timer = setTimeout(check, options.asyncDebounce ?? 300);
  };
  // Submit skips the debounce, and follows edits made while it waits.
  const settle = async (): Promise<void> => {
    while (timer || running) await (timer ? (clearTimeout(timer), check()) : running);
  };
  onCleanup(stop);
  schedule();

  const under = (path: string, name: string): boolean => path === name || path.startsWith(`${name}.`);
  const own = (all: FieldErrors<V>, name: string): string | undefined => {
    for (const path in all) if (under(path, name) && all[path] !== undefined) return path;
    return undefined;
  };
  // FM-01. A name that is a top-level key stays one, dots and all (as before).
  const steps = (o: object | undefined, name: string): string[] => (o && name in o ? [name] : name.split("."));
  const getIn = (o: unknown, name: string): unknown =>
    steps(o as object, name).reduce<unknown>((x, k) => (x as Record<string, unknown> | undefined)?.[k], o);
  const setIn = (o: unknown, [k, ...rest]: string[], value: unknown): unknown => {
    const copy = (Array.isArray(o) ? [...o] : { ...(o as object) }) as Record<string, unknown>;
    const next = (o as Record<string, unknown> | undefined)?.[k!];
    copy[k!] = rest.length ? setIn(next ?? (/^\d+$/.test(rest[0]!) ? [] : {}), rest, value) : value;
    return copy;
  };
  const setValue = (name: string, value: unknown): void => {
    batch(() => {
      values.update((o) => setIn(o, steps(o, name), value) as V);
      // The edit answers the server about this field (its rows, its parents too)
      // and about the whole form.
      const left: Record<string, string | undefined> = {};
      const old = untrack(serverErrors);
      for (const path in old) if (path && !under(path, name) && !under(name, path)) left[path] = old[path];
      serverErrors.set(left as FieldErrors<V>);
    });
    schedule();
  };
  let nextKey = 0;
  const rowKeys = new Map<string, number[]>();
  const keysOf = (path: string, rows: unknown[]): number[] => {
    let keys = rowKeys.get(path);
    if (!keys || keys.length !== rows.length) rowKeys.set(path, (keys = rows.map(() => ++nextKey)));
    return keys;
  };
  const rowsOf = (path: string, from = values()): unknown[] => (getIn(from, path) as unknown[] | undefined) ?? [];
  const edit = (path: string, change: (rows: unknown[], keys: number[]) => void): void => {
    const rows = [...rowsOf(path, untrack(values))];
    const keys = [...keysOf(path, rows)];
    change(rows, keys);
    rowKeys.set(path, keys);
    setValue(path, rows);
  };
  const within = (path: string, ...at: number[]): boolean => {
    const n = rowsOf(path, untrack(values)).length;
    return at.every((i) => i >= 0 && i < n);
  };
  const firstError = computed(() => {
    const all = errors();
    for (const name in initial) {
      const path = all[name] !== undefined ? name : own(all, name);
      if (path !== undefined) return path;
    }
    for (const path in all) if (path !== FORM_ERROR && all[path] !== undefined) return path;
    return all[FORM_ERROR] !== undefined ? FORM_ERROR : undefined;
  });
  const touch = (name: string): void => {
    touchedMap.update((t) => (t[name as string] ? t : { ...t, [name as string]: true }));
  };

  return {
    values,
    // The overloads (key or path) share one implementation, typed at the boundary.
    value: ((name: string) => () => getIn(values(), name)) as Form<V>["value"],
    setValue: setValue as Form<V>["setValue"],
    errors,
    error: (name) => () => {
      const all = errors();
      const mine = all[name as string];
      if (mine !== undefined) return mine;
      const path = own(all, name as string);
      return path === undefined ? undefined : all[path];
    },
    formError: () => errors()[FORM_ERROR],
    firstError,
    setErrors: (found) => serverErrors.set(found),
    touched: (name) => () => !!touchedMap()[name as string],
    dirty,
    isValid,
    validating,
    isSubmitting: submitting,
    field: ((name: string) => ({
      value: () => getIn(values(), name),
      onInput: (event: { target: { value: unknown } }) => setValue(name, event.target.value),
      onBlur: () => touch(name),
    })) as Form<V>["field"],
    array: ((path: string): FieldArray<unknown> => ({
      items: () => rowsOf(path),
      keys: () => keysOf(path, rowsOf(path)),
      append: (item: unknown) =>
        edit(path, (rows, keys) => {
          rows.push(item);
          keys.push(++nextKey);
        }),
      insert: (i: number, item: unknown) =>
        edit(path, (rows, keys) => {
          rows.splice(i, 0, item);
          keys.splice(i, 0, ++nextKey);
        }),
      remove: (i: number) =>
        within(path, i) &&
        edit(path, (rows, keys) => {
          rows.splice(i, 1);
          keys.splice(i, 1);
        }),
      move: (from: number, to: number) =>
        within(path, from, to) &&
        edit(path, (rows, keys) => {
          rows.splice(to, 0, ...rows.splice(from, 1));
          keys.splice(to, 0, ...keys.splice(from, 1));
        }),
    })) as Form<V>["array"],
    handleSubmit: (onValid, onInvalid) => (event) => {
      event?.preventDefault?.();
      if (untrack(submitting)) return Promise.resolve();
      // Mark everything touched so all errors show after a submit attempt.
      touchedMap.set((Object.keys(initial) as string[]).reduce((t, k) => ((t[k] = true), t), {} as Record<string, boolean>));
      const finish = (): unknown =>
        untrack(isValid) ? onValid(untrack(values)) : onInvalid?.(untrack(firstError), untrack(errors));
      submitting.set(true);
      let out: unknown;
      let later = false;
      try {
        out = timer || running ? settle().then(finish) : finish();
        later = typeof (out as PromiseLike<unknown> | undefined)?.then === "function";
      } finally {
        if (!later) submitting.set(false);
      }
      return later ? Promise.resolve(out).then(() => {}).finally(() => submitting.set(false)) : Promise.resolve();
    },
    reset: () => {
      serverErrors.set({});
      values.set({ ...initial });
      touchedMap.set({});
      schedule();
    },
  };
}

// --- zod adapter (duck-typed; no dependency on zod) ------------------------

/** The slice of a zod schema `@dxjs/forms` uses (so it needn't depend on zod). */
export interface ZodLike<V> {
  safeParse(value: unknown): { success: boolean; error?: { issues: Array<{ path: Array<string | number>; message: string }> } };
  // Phantom to tie the schema to V without importing zod's types.
  readonly _output?: V;
}

/**
 * Adapt a zod (or zod-like) schema into a {@link Validator}. Each issue keeps its
 * whole path as the key (`["linhas", 0, "nome"]` → `"linhas.0.nome"`), the first
 * issue per path wins, and an issue that names no field — an empty path, as a
 * schema-level `refine` gives, or one that starts at an index — becomes the form's
 * error ({@link FORM_ERROR}), so it blocks the submit and can be shown (ADR 0023).
 */
export function zodValidate<V extends Record<string, unknown>>(schema: ZodLike<V>): Validator<V> {
  return (values: V): FieldErrors<V> => {
    const result = schema.safeParse(values);
    if (result.success || !result.error) return {};
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      // Object keys reach zod as strings, so a leading number names no field.
      const named = issue.path.length > 0 && typeof issue.path[0] === "string";
      const key = named ? issue.path.join(".") : FORM_ERROR;
      if (errors[key] === undefined) errors[key] = issue.message;
    }
    return errors as FieldErrors<V>;
  };
}

// --- Problem Details (RFC 9457) → field errors ---------------------------------

/**
 * Read the field errors out of an RFC 9457 problem document, for
 * {@link Form.setErrors}. Field errors are an extension, not part of the RFC; this
 * reads the shapes of the RFCs' own examples:
 *
 * - `errors: [{ detail, pointer }]` (RFC 9457 §3), where `pointer` is a JSON
 *   Pointer (RFC 6901): `#/linhas/0/qtd` becomes `linhas.0.qtd`;
 * - `"invalid-params": [{ name, reason }]` (RFC 7807 §3).
 *
 * The first message per path wins. A pointer to the whole body (`#`, or empty) is
 * the form's error ({@link FORM_ERROR}). With no field error at all, `detail`,
 * else `title`, becomes the form's error, so a failed save is never silent.
 */
export function problemErrors<V extends Record<string, unknown> = Record<string, unknown>>(problem: unknown): FieldErrors<V> {
  const out: Record<string, string> = {};
  if (typeof problem !== "object" || problem === null) return out as FieldErrors<V>;
  const p = problem as Record<string, unknown>;
  const put = (path: string, message: unknown): void => {
    if (typeof message === "string" && message && out[path] === undefined) out[path] = message;
  };
  const list = (v: unknown): Array<Record<string, unknown>> =>
    Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => typeof x === "object" && x !== null) : [];
  for (const e of list(p.errors)) {
    if (typeof e.pointer !== "string") continue;
    let ptr = e.pointer;
    if (ptr.startsWith("#")) {
      try {
        ptr = decodeURIComponent(ptr.slice(1));
      } catch {
        continue;
      }
    }
    const path = ptr.split("/").slice(1).map((t) => t.replace(/~1/g, "/").replace(/~0/g, "~")).join(".");
    put(path, e.detail);
  }
  for (const e of list(p["invalid-params"])) if (typeof e.name === "string") put(e.name, e.reason);
  if (!Object.keys(out).length) put(FORM_ERROR, p.detail || p.title);
  return out as FieldErrors<V>;
}
