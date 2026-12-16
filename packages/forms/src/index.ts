// @dxjs/forms — signal-reactive forms (the dxjs answer to react-hook-form).
//
// Field values live in a single signal; `errors`, `isValid` and `dirty` are
// computeds derived from them, so the UI updates surgically. Validation is a plain
// `(values) => { field: message }` function — bring your own, or adapt a zod schema
// with `zodValidate(schema)` (duck-typed; @dxjs/forms does NOT depend on zod). No
// eval, no globals; built on @dxjs/core.

import { signal, computed, untrack, type Accessor } from "@dxjs/core";

/**
 * Validation messages keyed by field path. A top-level field is its own name; a
 * nested value is its whole path joined by dots (`linhas.0.nome`); an error that
 * belongs to no field sits under {@link FORM_ERROR}.
 */
export type FieldErrors<V> = Partial<Record<keyof V, string>> & { [path: string]: string | undefined };
export type Validator<V> = (values: V) => FieldErrors<V>;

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
  touched<K extends keyof V>(name: K): Accessor<boolean>;
  /** True once any value differs from the initial values. */
  dirty: Accessor<boolean>;
  isValid: Accessor<boolean>;
  /** Handlers for binding a single field to an input. */
  field<K extends keyof V>(name: K): FieldBinding<V[K]>;
  /** Returns a submit handler: marks all fields touched, validates, and calls
   *  `onValid(values)` only when the form is valid. */
  handleSubmit(onValid: (values: V) => void): (event?: { preventDefault?: () => void }) => void;
  /** Restore the initial values and clear touched state. */
  reset(): void;
}

export interface FormOptions<V> {
  initial: V;
  validate?: Validator<V>;
}

/** Create a reactive form over `initial` values with optional `validate`. */
export function createForm<V extends Record<string, unknown>>(options: FormOptions<V>): Form<V> {
  const initial = options.initial;
  const values = signal<V>({ ...initial });
  const touchedMap = signal<Record<string, boolean>>({});

  const errors = computed<FieldErrors<V>>(() => (options.validate ? options.validate(values()) : {}));
  const isValid = computed(() => Object.keys(errors()).length === 0);
  const dirty = computed(() => {
    const v = values();
    return (Object.keys(initial) as Array<keyof V>).some((k) => !Object.is(v[k], initial[k]));
  });

  const setValue = <K extends keyof V>(name: K, value: V[K]): void => {
    values.update((o) => ({ ...o, [name]: value }));
  };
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
      const own = all[name as string];
      if (own !== undefined) return own;
      const prefix = `${name as string}.`;
      for (const path in all) if (path.startsWith(prefix) && all[path] !== undefined) return all[path];
      return undefined;
    },
    formError: () => errors()[FORM_ERROR],
    touched: (name) => () => !!touchedMap()[name as string],
    dirty,
    isValid,
    field: (name) => ({
      value: () => values()[name],
      onInput: (event) => setValue(name, event.target.value as V[typeof name]),
      onBlur: () => touch(name),
    }),
    handleSubmit: (onValid) => (event) => {
      event?.preventDefault?.();
      // Mark everything touched so all errors show after a submit attempt.
      touchedMap.set((Object.keys(initial) as string[]).reduce((t, k) => ((t[k] = true), t), {} as Record<string, boolean>));
      if (untrack(() => isValid())) onValid(untrack(() => values()));
    },
    reset: () => {
      values.set({ ...initial });
      touchedMap.set({});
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
