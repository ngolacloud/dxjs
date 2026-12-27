// @dxjs/openapi/schema — a minimal JSON-Schema → validator compiler. It produces a
// function with the @dxjs/forms `Validator` shape (values → { field: message }), so
// client-side validation mirrors the server's OpenAPI request schema. Scope: the
// object's own properties (one level), `required`, type, `format: email`,
// `format: int64|uint64` (a decimal string, exact past 2^53), `pattern`,
// min/maxLength, minimum/maximum, `enum`, `$ref` into components.schemas, and `anyOf`
// of one schema and `null` (#89). What is inside an object or a map, and a code with
// each failure, are in ./deep.ts, an entry of its own (ADR 0031).

export type JsonType = "object" | "string" | "number" | "integer" | "boolean" | "array" | "null";

export interface JsonSchema {
  type?: JsonType | JsonType[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: unknown[];
  format?: string;
  pattern?: string;
  minLength?: number;
  maxLength?: number;
  minimum?: number;
  maximum?: number;
  nullable?: boolean;
  anyOf?: JsonSchema[];
  additionalProperties?: boolean | JsonSchema;
  $ref?: string;
}

/** Resolve a `$ref` (e.g. "#/components/schemas/User") to a schema, or undefined. */
export type Resolver = (ref: string) => JsonSchema | undefined;

/** The @dxjs/forms-compatible validator shape. */
export type SchemaValidator = (values: Record<string, unknown>) => Record<string, string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A `pattern` the client will not run, and why (ADR 0020); or, with an empty
 *  `pattern`, a name that is both a parameter and a body field (#95). */
export interface ContractProblem {
  /** The operation it belongs to, when known (set by `openapi()`). */
  operation?: string;
  field: string;
  pattern: string;
  reason: string;
}

// `schema.pattern` comes from the (untrusted) runtime openapi.json and runs against
// what the user types, on a backtracking engine with no timeout. A heuristic for
// "nested quantifier" let three exponential shapes through (F67), so the client
// runs only a SUBSET it can bound, checked token by token (ADR 0020):
//   - only `?` may follow a group: a repeated group is where the exponential
//     shapes live — (a+)+, ((a+))+, (a|a)*, the OWASP ^(([a-z])+.)+… ;
//   - no backreference, no lookaround;
//   - at most two unbounded repetitions (*, +, {n,}, or a bound above 64): two cost
//     1.7 ms on 2048 characters, three cost 1.2 s (measured).
// A pattern outside the subset is not run — the server stays the authority — and
// it is REPORTED, never dropped silently (N5). The input handed to the matcher is
// capped as well.
const MAX_PATTERN_INPUT = 2048;
const MAX_UNBOUNDED = 2;
const BIG_BOUND = 64;

/** Why `src` is outside the supported pattern subset, or null when it is inside. */
export function unsupportedPattern(src: string): string | null {
  try {
    new RegExp(src);
  } catch {
    return "does not compile";
  }
  // An escape or a class is one atom, whatever is in it, except a backreference, which
  // stays. In JavaScript `[]` and `[^]` are whole classes: a `]` right after the opening
  // ends it.
  const flat = src.replace(/\\[^1-9k]|\[(\\[^]|[^\]\\])*\]/g, "a");
  if (flat.includes("\\")) return "uses a backreference";
  if (/\(\?<?[=!]/.test(flat)) return "uses a lookaround";
  let unbounded = 0;
  // Every quantifier, with the `)` of the group it repeats. The `?` of `(?:` is not one.
  for (const [q, group, from, comma, to] of flat.replace(/\(\?/g, "(").matchAll(/(\))?(?:[*+?]|\{(\d+)(,?)(\d*)\})\??/g)) {
    const max = Number(to || (from && !comma ? from : q[group ? 1 : 0] === "?" ? 1 : Infinity));
    if (group && max > 1) return "repeats a group (only ? may)";
    if (max > BIG_BOUND && ++unbounded > MAX_UNBOUNDED) return `has more than ${MAX_UNBOUNDED} unbounded repetitions`;
  }
  return null;
}

// Kept for as long as the schema it is in: patterns come from data (N5).
const compiled = new WeakMap<JsonSchema, RegExp | null>();
function safePattern(schema: JsonSchema, src: string): RegExp | null {
  let re = compiled.get(schema);
  if (re === undefined) compiled.set(schema, (re = unsupportedPattern(src) ? null : new RegExp(src)));
  return re;
}

/** Follow `$ref`, and read `{ anyOf: [T, { type: "null" }] }`, in either order, as a
 *  nullable `T`. Any other `anyOf` is left as it is: not checked. */
export function deref(s: JsonSchema, resolve: Resolver, depth = 0): JsonSchema {
  if (depth > 9) return s;
  const target = resolve(s.$ref ?? "");
  if (target) return deref(target, resolve, depth + 1);
  const some = (s.anyOf ?? []).filter((a) => a.type !== "null");
  return some.length === 1 && s.anyOf![1] ? { ...deref(some[0]!, resolve, depth + 1), nullable: true } : s;
}

function matchesType(ty: JsonType, value: unknown): boolean {
  const list = Array.isArray(value);
  const known: Record<string, boolean> = {
    string: false,
    boolean: false,
    object: false,
    array: list,
    null: value === null,
    [value === null || list ? "" : typeof value]: true,
    // After it: NaN is a number to `typeof`, and not to JSON.
    number: Number.isFinite(value),
    integer: typeof value === "bigint" || Number.isInteger(value),
  };
  return known[ty] ?? true; // an unknown type is not checked
}

const typesOf = (s: JsonSchema): JsonType[] => ([] as JsonType[]).concat(s.type ?? []);

/** Whether a property has nothing in it. `null` is a value where the schema has it. */
export function isMissing(s: JsonSchema, value: unknown): boolean {
  return value === null ? !s.nullable && !typesOf(s).includes("null") : value === undefined || value === "";
}

const bounds = (n: number, min: number | undefined, max: number | undefined, least: string, most: string, unit: string): string | false =>
  min != null && n < min ? `must be ${least}${min}${unit}` : max != null && n > max && `must be ${most}${max}${unit}`;

/** First validation error for one value against one schema, or null if valid. */
export function checkValue(schema: JsonSchema, value: unknown): string | null {
  // An int64 travels as a decimal string: the only JSON form that keeps every
  // digit (T-07, ADR 0026). It is checked as a BigInt, whose comparison with the
  // schema's numeric bounds is exact past 2^53. A JS number past 2^53 has already
  // lost digits, so it is refused rather than passed as valid.
  const int = /^(u?)int64$/.exec(schema.format!);
  if (int) {
    if (typeof value === "string" && (int[1] ? /^\d+$/ : /^-?\d+$/).test(value)) value = BigInt(value);
    else if (typeof value === "number" && !Number.isSafeInteger(value)) return "exceeds 2^53: send it as a string";
  }
  const types = typesOf(schema);
  if (types.length && !types.some((t) => matchesType(t, value))) {
    return `must be ${types.join(" or ")}`;
  }
  if (typeof value === "string") {
    const size = bounds(value.length, schema.minLength, schema.maxLength, "at least ", "at most ", " characters");
    if (size) return size;
    if (schema.format === "email" && !EMAIL.test(value)) return "must be a valid email";
    if (schema.pattern) {
      const re = safePattern(schema, schema.pattern);
      // Skip oversized inputs: even a linear pattern over a huge string is a DoS;
      // the server revalidates authoritatively.
      if (re && value.length <= MAX_PATTERN_INPUT && !re.test(value)) return "has an invalid format";
    }
  }
  const size = (typeof value === "number" || typeof value === "bigint") && bounds(value as number, schema.minimum, schema.maximum, "≥ ", "≤ ", "");
  if (size) return size;
  if (schema.enum?.includes(value) === false) return `must be one of: ${schema.enum.join(", ")}`;
  return null;
}

/** Compile an object schema into a @dxjs/forms validator. Every `pattern` outside
 *  the supported subset is passed to `report` (it is not run on the client). */
export function compileValidator(
  schema: JsonSchema,
  resolve: Resolver = () => undefined,
  report: (problem: ContractProblem) => void = () => {},
): SchemaValidator {
  const root = deref(schema, resolve);
  const props = Object.entries(root.properties ?? {}).map(([field, p]) => {
    const s = deref(p, resolve);
    const { pattern } = s;
    const reason = pattern && unsupportedPattern(pattern);
    if (reason) report({ field, pattern, reason });
    return [field, s] as const;
  });
  return (values) => {
    const errors: Record<string, string> = {};
    for (const [key, s] of props) {
      const val = values?.[key];
      const msg = isMissing(s, val)
        ? root.required?.includes(key) && "is required" // optional + empty → fine
        : val !== null && checkValue(s, val);
      if (msg) errors[key] = msg;
    }
    return errors;
  };
}
