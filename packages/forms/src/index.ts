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
  value<K extends keyof V>(name: K): Accessor<V[K]>;
  setValue<K extends keyof V>(name: K, value: V[K]): void;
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
  field<K extends keyof V>(name: K): FieldBinding<V[K]>;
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
  const setValue = <K extends keyof V>(name: K, value: V[K]): void => {
    batch(() => {
      values.update((o) => ({ ...o, [name]: value }));
      // The edit answers the server about this field, and about the whole form.
      const left: Record<string, string | undefined> = {};
      const old = untrack(serverErrors);
      for (const path in old) if (path !== FORM_ERROR && !under(path, name as string)) left[path] = old[path];
      serverErrors.set(left as FieldErrors<V>);
    });
    schedule();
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
  const touch = (name: keyof V): void => {
    touchedMap.update((t) => (t[name as string] ? t : { ...t, [name as string]: true }));
  };

  return {
    values,
    value: (name) => () => values()[name],
    setValue,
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
    field: (name) => ({
      value: () => values()[name],
      onInput: (event) => setValue(name, event.target.value as V[typeof name]),
      onBlur: () => touch(name),
    }),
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
