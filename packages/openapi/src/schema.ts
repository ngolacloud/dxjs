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
  let unbounded = 0;
  let prev = 0; // what a quantifier would apply to: 0 nothing, 1 an atom, 2 a group
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (c === "\\") {
      if (/[1-9k]/.test(src[i + 1] ?? "")) return "uses a backreference";
      i++;
      prev = 1;
      continue;
    }
    if (c === "[") {
      i++;
      if (src[i] === "^") i++;
      if (src[i] === "]") i++;
      for (; i < src.length && src[i] !== "]"; i++) if (src[i] === "\\") i++;
      prev = 1;
      continue;
    }
    if (c === "(") {
      if (/^\(\?<?[=!]/.test(src.slice(i, i + 4))) return "uses a lookaround";
      prev = 0;
      continue;
    }
    if (c === ")") {
      prev = 2;
      continue;
    }
    let max = -1; // the quantifier's upper bound; -1: c is not a quantifier
    if (c === "?") max = 1;
    else if (c === "*" || c === "+") max = Infinity;
    else if (c === "{") {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(src.slice(i));
      if (m) {
        max = m[2] === undefined ? Number(m[1]) : m[3] ? Number(m[3]) : Infinity;
        i += m[0].length - 1;
      }
    }
    if (max < 0 || prev === 0) {
      prev = c === "|" || c === "^" || c === "$" ? 0 : 1;
      continue;
    }
    if (src[i + 1] === "?") i++; // lazy: same bound
    if (prev === 2 && max > 1) return "repeats a group (only ? may follow a group)";
    if (max > BIG_BOUND && ++unbounded > MAX_UNBOUNDED) return `has more than ${MAX_UNBOUNDED} unbounded repetitions`;
    prev = 0;
  }
  return null;
}

const reCache = new Map<string, RegExp | null>();
function safePattern(src: string): RegExp | null {
  const hit = reCache.get(src);
  if (hit !== undefined) return hit;
  const re = unsupportedPattern(src) ? null : new RegExp(src);
  if (reCache.size >= 256) reCache.clear(); // bounded: patterns come from data (N5)
  reCache.set(src, re);
  return re;
}

/** Follow `$ref`, and read `{ anyOf: [T, { type: "null" }] }`, in either order, as a
 *  nullable `T`. Any other `anyOf` is left as it is: not checked. */
export function deref(s: JsonSchema, resolve: Resolver, depth = 0): JsonSchema {
  if (depth > 9) return s;
  const target = s.$ref && resolve(s.$ref);
  if (target) return deref(target, resolve, depth + 1);
  const [a, b, more] = s.anyOf ?? [];
  const some = b && !more && (a!.type === "null" ? b : b.type === "null" && a);
  return some ? { ...deref(some, resolve, depth + 1), nullable: true } : s;
}

const kindOf = (value: unknown): string => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value);

function matchesType(ty: JsonType, value: unknown): boolean {
  if (ty === "integer") return typeof value === "bigint" || Number.isInteger(value);
  if (ty === "number") return Number.isFinite(value);
  return kindOf(value) === ty || !/^(string|boolean|array|null|object)$/.test(ty); // an unknown type is not checked
}

const INT = /^-?\d+$/;

const typesOf = (s: JsonSchema): JsonType[] => ([] as JsonType[]).concat(s.type ?? []);

/** Whether a property has nothing in it. `null` is a value where the schema has it. */
export function isMissing(s: JsonSchema, value: unknown): boolean {
  return value == null ? value === undefined || !(s.nullable || typesOf(s).includes("null")) : value === "";
}

/** First validation error for one value against one schema, or null if valid. */
export function checkValue(schema: JsonSchema, value: unknown): string | null {
  // An int64 travels as a decimal string: the only JSON form that keeps every
  // digit (T-07, ADR 0026). It is checked as a BigInt, whose comparison with the
  // schema's numeric bounds is exact past 2^53. A JS number past 2^53 has already
  // lost digits, so it is refused rather than passed as valid.
  const u64 = schema.format === "uint64";
  if (u64 || schema.format === "int64") {
    if (typeof value === "string" && INT.test(value) && !(u64 && value[0] === "-")) value = BigInt(value);
    else if (typeof value === "number" && !Number.isSafeInteger(value)) return "exceeds 2^53: send it as a string";
  }
  const types = typesOf(schema);
  if (types.length && !types.some((t) => matchesType(t, value))) {
    return `must be ${types.join(" or ")}`;
  }
  if (typeof value === "string") {
    if (schema.minLength != null && value.length < schema.minLength) return `must be at least ${schema.minLength} characters`;
    if (schema.maxLength != null && value.length > schema.maxLength) return `must be at most ${schema.maxLength} characters`;
    if (schema.format === "email" && !EMAIL.test(value)) return "must be a valid email";
    if (schema.pattern) {
      const re = safePattern(schema.pattern);
      // Skip oversized inputs: even a linear pattern over a huge string is a DoS;
      // the server revalidates authoritatively.
      if (re && value.length <= MAX_PATTERN_INPUT && !re.test(value)) return "has an invalid format";
    }
  }
  if (typeof value === "number" || typeof value === "bigint") {
    if (schema.minimum != null && value < schema.minimum) return `must be ≥ ${schema.minimum}`;
    if (schema.maximum != null && value > schema.maximum) return `must be ≤ ${schema.maximum}`;
  }
  if (schema.enum && !schema.enum.includes(value)) return `must be one of: ${schema.enum.join(", ")}`;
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
    const reason = s.pattern == null ? null : unsupportedPattern(s.pattern);
    if (reason) report({ field, pattern: s.pattern!, reason });
    return [field, s] as const;
  });
  return (values) => {
    const errors: Record<string, string> = {};
    for (const [key, s] of props) {
      const val = values?.[key];
      const msg = !isMissing(s, val)
        ? val !== null && checkValue(s, val)
        : root.required?.includes(key) && "is required"; // optional + empty → fine
      if (msg) errors[key] = msg;
    }
    return errors;
  };
}
