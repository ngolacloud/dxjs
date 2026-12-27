// @dxjs/openapi/deep — the validator that goes inside objects and maps, and gives a
// stable code with each failure (#96, #89, ADR 0031).
//
//   import { deepValidator } from "@dxjs/openapi/deep";
//   openapiClient(doc, transport, { compile: deepValidator({ message }) });
//
// An entry of its own for two reasons. It refuses values the one-level validator lets
// through, so an app chooses when its forms start to. And the runtime client does not
// grow for those that do not use it. The rules themselves are those of ./schema.ts.
//
// Not checked, as before: the items of an array, `oneOf`, `allOf`, and any `anyOf`
// that is not "T or null". The server stays the authority.

import {
  checkValue,
  deref,
  isMissing,
  unsupportedPattern,
  type compileValidator,
  type ContractProblem,
  type JsonSchema,
  type Resolver,
  type SchemaValidator,
} from "./schema.ts";

/** Levels of objects followed. A deeper value is left to the server. */
export const MAX_DEPTH = 8;

const RULES = ["type", "minLength", "maxLength", "format", "pattern", "minimum", "maximum", "enum"] as const;

/** One value that does not match its schema. */
export interface SchemaFailure {
  /** Where, as a dotted path: `spec.size` (the paths of `@dxjs/forms`, ADR 0023). */
  path: string;
  /** The JSON Schema keyword that failed. Stable: translate or act on it. */
  code: "required" | (typeof RULES)[number];
  /** What the schema gives for that keyword: `10` for `minimum: 10`, the list for
   *  `enum`, `"email"` for `format`. Undefined for `required`. */
  expected?: unknown;
  /** The English text. */
  message: string;
}

export interface DeepValidatorOptions {
  /** The text to show for a failure. Undefined keeps the English one. */
  message?: (failure: SchemaFailure) => string | undefined;
}

/** A validator that also gives its failures with their codes. */
export interface DeepSchemaValidator extends SchemaValidator {
  /** Every failure, in the order of the schema. Empty when the values are valid. */
  failures(values: Record<string, unknown>): SchemaFailure[];
}

/** The first keyword one value fails, looking only at the value itself. Each keyword
 *  is asked of `checkValue` alone, so there is one set of rules, not two. */
function firstFailure(s: JsonSchema, value: unknown): Omit<SchemaFailure, "path"> | undefined {
  // An int64 is a decimal string: its format decides how the other rules read it.
  const int = s.format === "int64" || s.format === "uint64" ? { format: s.format } : undefined;
  for (const code of int ? (["format", ...RULES] as const) : RULES) {
    if (s[code] === undefined) continue;
    const message = checkValue({ ...int, [code]: s[code] }, value);
    if (message) return { code, expected: s[code], message };
  }
}

/** The schema of a map's values: `additionalProperties` when there is no `properties`. */
function valuesOf(s: JsonSchema): JsonSchema | undefined {
  const each = s.additionalProperties;
  return typeof each === "object" && !Object.keys(s.properties ?? {}).length ? each : undefined;
}

const join = (path: string, key: string): string => (path ? `${path}.${key}` : key);
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Compile one schema. */
export function compileDeep(
  schema: JsonSchema,
  resolve: Resolver = () => undefined,
  report: (problem: ContractProblem) => void = () => {},
  options: DeepValidatorOptions = {},
): DeepSchemaValidator {
  // Report every pattern the client will not run, at any depth, once per schema.
  const seen = new Set<JsonSchema>();
  const scan = (raw: JsonSchema, path: string): void => {
    // Mark the schema as written: `deref` may build a new object, and a schema may
    // contain itself.
    if (seen.has(raw)) return;
    seen.add(raw);
    const s = deref(raw, resolve);
    if (s !== raw && seen.has(s)) return;
    seen.add(s);
    const reason = s.pattern == null ? null : unsupportedPattern(s.pattern);
    if (reason) report({ field: path, pattern: s.pattern!, reason });
    for (const [k, p] of Object.entries(s.properties ?? {})) scan(p, join(path, k));
    const each = valuesOf(s);
    if (each) scan(each, join(path, "*"));
  };
  scan(schema, "");

  const failures = (values: Record<string, unknown>): SchemaFailure[] => {
    const out: SchemaFailure[] = [];
    const check = (s: JsonSchema, value: unknown, path: string, depth: number): void => {
      if (value === null && !isMissing(s, value)) return; // null, where the schema has it
      const bad = firstFailure(s, value);
      if (bad) out.push({ path, ...bad });
      else if (isObject(value) && depth < MAX_DEPTH) inside(s, value, path, depth + 1);
    };
    const inside = (s: JsonSchema, value: Record<string, unknown>, path: string, depth: number): void => {
      for (const [k, p] of Object.entries(s.properties ?? {})) {
        const sub = deref(p, resolve);
        const v = Object.prototype.hasOwnProperty.call(value, k) ? value[k] : undefined;
        if (!isMissing(sub, v)) check(sub, v, join(path, k), depth);
        else if (s.required?.includes(k)) out.push({ path: join(path, k), code: "required", message: "is required" });
      }
      const each = valuesOf(s);
      // The value of a map is there, whatever it is: "" is a value, not a gap.
      if (each) for (const [k, v] of Object.entries(value)) check(deref(each, resolve), v, join(path, k), depth);
    };
    inside(deref(schema, resolve), values ?? {}, "", 1);
    return out;
  };

  const validate = (values: Record<string, unknown>): Record<string, string> =>
    Object.fromEntries(failures(values).map((f) => [f.path, options.message?.(f) ?? f.message]));
  return Object.assign(validate, { failures });
}

/** The `compile` option of `openapi()` and `openapiClient()`. */
export function deepValidator(options: DeepValidatorOptions = {}): typeof compileValidator {
  return (schema, resolve, report) => compileDeep(schema, resolve, report, options);
}
