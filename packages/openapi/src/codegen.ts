// @dxjs/openapi/codegen — deterministic TypeScript types from an OpenAPI 3
// document (Gate zero T-06, ADR 0028). Pure: string in, string out, no node:*, no
// eval. The `dxcontract` CLI (bin/dxcontract.mjs) writes the result to a file
// (`sync`) and fails when the file no longer matches the document (`check`).
//
// Determinism: the same document gives the same bytes, whatever the order of its
// keys. Schemas, properties and operations are emitted sorted.
//
// Scope: exactly the JSON Schema subset the runtime client validates (schema.ts).
// Anything else (oneOf, allOf, an anyOf that is not "T or null", a $ref
// outside #/components/schemas, …) is REFUSED with every place listed, instead of
// being typed as something the client does not check (T-05).

import type { JsonSchema } from "./schema.ts";
import { operationId, type OpenApiDocument } from "./openapi.ts";

/** What the generator will not type, and where. */
export class CodegenError extends Error {
  readonly problems: readonly string[];
  constructor(problems: readonly string[]) {
    super(`openapi codegen: ${problems.length} unsupported construct(s):\n  ${problems.join("\n  ")}`);
    this.name = "CodegenError";
    this.problems = problems;
  }
}

// Keys whose meaning the generated type carries (or that do not change the type).
const TYPED = new Set([
  "type", "properties", "required", "items", "enum", "format", "nullable", "$ref", "additionalProperties",
  "anyOf", "pattern", "minLength", "maxLength", "minimum", "maximum",
]);
// Annotations: no effect on the type.
const NOTES = new Set([
  "description", "title", "example", "examples", "default", "deprecated", "readOnly", "writeOnly",
  "externalDocs", "xml", "$comment",
]);
const VERBS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;
const BODY_VERBS = new Set<string>(["post", "put", "patch"]);
const REF = /^#\/components\/schemas\/(.+)$/;
const IDENT = /^[A-Za-z_$][\w$]*$/;
// Names a type alias cannot take.
const RESERVED = new Set([
  "any", "unknown", "never", "string", "number", "boolean", "bigint", "symbol", "object", "undefined", "null",
  "void", "this", "true", "false", "type", "interface", "class", "enum", "default", "export", "import", "extends",
]);

interface Op {
  operationId?: string;
  parameters?: Array<{ name: string; in: string; required?: boolean; schema?: JsonSchema }>;
  requestBody?: { required?: boolean; content?: Record<string, { schema?: JsonSchema }> };
  responses?: Record<string, { content?: Record<string, { schema?: JsonSchema }> }>;
}

const byKey = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const sortedKeys = (o: object | undefined): string[] => Object.keys(o ?? {}).sort(byKey);
const key = (k: string): string => (IDENT.test(k) ? k : JSON.stringify(k));
const comment = (text: unknown, pad: string): string =>
  typeof text === "string" && text.trim()
    ? `${pad}/** ${text.trim().replace(/\*\//g, "*\\/").replace(/\n/g, `\n${pad} * `)} */\n`
    : "";

/** The TypeScript name of a component schema: invalid characters become `_`. */
function typeName(name: string): string {
  let n = name.replace(/[^\w$]/g, "_");
  if (/^\d/.test(n) || RESERVED.has(n)) n = "_" + n;
  return n;
}

/**
 * Generate the TypeScript types of an OpenAPI 3 document: one `export type` per
 * component schema, and an `Operations` map from operationId to its `request`
 * (what `client.call(id, req)` sends) and `response` (the first 2xx JSON body).
 * `Api` types an `openapiClient` by operationId. Throws a {@link CodegenError}
 * listing every unsupported construct.
 */
export function generateTypes(doc: OpenApiDocument): string {
  const problems: string[] = [];
  const schemas = doc.components?.schemas ?? {};
  const names = new Map<string, string>();
  const taken = new Map<string, string>();
  for (const name of sortedKeys(schemas)) {
    const ts = typeName(name);
    const other = taken.get(ts);
    if (other !== undefined) problems.push(`components.schemas: "${other}" and "${name}" both become the type ${ts}`);
    taken.set(ts, name);
    names.set(name, ts);
  }

  const type = (s: JsonSchema | undefined, at: string, pad: string): string => {
    if (s === undefined) return "unknown";
    if (typeof s !== "object" || s === null || Array.isArray(s)) {
      problems.push(`${at}: a schema must be an object`);
      return "unknown";
    }
    for (const k of Object.keys(s)) {
      if (!TYPED.has(k) && !NOTES.has(k) && !k.startsWith("x-")) problems.push(`${at}: \`${k}\` is not supported`);
    }
    const ap = (s as { additionalProperties?: unknown }).additionalProperties;
    if (ap !== undefined && typeof ap !== "boolean" && Object.keys(s.properties ?? {}).length) {
      problems.push(`${at}: a schema-valued \`additionalProperties\` is not supported beside \`properties\``);
    }

    if (s.$ref !== undefined) {
      const m = REF.exec(s.$ref);
      const target = m ? names.get(m[1]!) : undefined;
      if (target === undefined) {
        problems.push(`${at}: $ref ${JSON.stringify(s.$ref)} does not name a schema under #/components/schemas`);
        return "unknown";
      }
      return target;
    }

    if (s.anyOf !== undefined) {
      // Only "T or null", and with nothing beside it that would narrow it further.
      const isNull = (m: JsonSchema): boolean => m?.type === "null" && Object.keys(m).every((k) => k === "type" || NOTES.has(k) || k.startsWith("x-"));
      const rest = Array.isArray(s.anyOf) && s.anyOf.length === 2 ? s.anyOf.filter((m) => !isNull(m)) : [];
      if (rest.length !== 1 || Object.keys(s).some((k) => k !== "anyOf" && TYPED.has(k))) {
        problems.push(`${at}: \`anyOf\` is not supported, except as one schema and { "type": "null" }`);
        return "unknown";
      }
      const t = type(rest[0], `${at}.anyOf`, pad);
      return t === "unknown" || t.endsWith("| null") ? t : `${t} | null`;
    }

    const types = Array.isArray(s.type) ? s.type : s.type ? [s.type] : [];
    let nullable = s.nullable === true || types.includes("null");
    let out: string;
    if (Array.isArray(s.enum)) {
      if (s.enum.includes(null)) nullable = true;
      const lits = s.enum.filter((v) => v !== null).map((v) => JSON.stringify(v));
      out = lits.length ? [...new Set(lits)].join(" | ") : "never";
    } else {
      const parts = types
        .filter((t) => t !== "null")
        .map((t) => {
          switch (t) {
            case "string":
              return "string";
            case "integer":
            case "number":
              // An int64 travels as a decimal string (ADR 0026).
              return s.format === "int64" || s.format === "uint64" ? "string" : "number";
            case "boolean":
              return "boolean";
            case "array":
              return `Array<${type(s.items, `${at}.items`, pad)}>`;
            case "object":
              return objectType(s, at, pad);
            default:
              problems.push(`${at}: type ${JSON.stringify(t)} is not supported`);
              return "unknown";
          }
        });
      out = parts.length ? [...new Set(parts)].join(" | ") : s.properties || typeof ap === "object" ? objectType(s, at, pad) : "unknown";
    }
    return nullable && out !== "unknown" ? `${out} | null` : out;
  };

  const objectType = (s: JsonSchema, at: string, pad: string): string => {
    const props = s.properties;
    if (!props || !Object.keys(props).length) {
      const each = s.additionalProperties;
      return `Record<string, ${typeof each === "object" ? type(each, `${at}.additionalProperties`, pad) : "unknown"}>`;
    }
    const required = new Set(s.required ?? []);
    const inner = pad + "  ";
    const lines = sortedKeys(props).map(
      (k) =>
        `${comment((props[k] as { description?: unknown }).description, inner)}${inner}${key(k)}${required.has(k) ? "" : "?"}: ${type(props[k], `${at}.properties.${k}`, inner)};`,
    );
    return `{\n${lines.join("\n")}\n${pad}}`;
  };

  let out =
    "// Generated by @dxjs/openapi codegen. Do not edit: change the OpenAPI document\n" +
    "// and run `dxcontract sync` again; `dxcontract check` fails while they differ.\n" +
    "import type { CallCtx } from \"@dxjs/transport\";\n";

  for (const name of sortedKeys(schemas)) {
    const s = schemas[name]!;
    out += `\n${comment((s as { description?: unknown }).description, "")}export type ${names.get(name)} = ${type(s, `components.schemas.${name}`, "")};\n`;
  }

  const ops: Array<[string, string]> = [];
  const seen = new Set<string>();
  for (const path of sortedKeys(doc.paths)) {
    const item = doc.paths![path] as Record<string, Op | undefined>;
    for (const verb of VERBS) {
      const op = item[verb];
      if (!op || typeof op !== "object") continue;
      const id = operationId(verb, path, op);
      const at = `paths.${path}.${verb}`;
      if (seen.has(id)) problems.push(`${at}: operationId ${JSON.stringify(id)} is used twice`);
      seen.add(id);
      ops.push([id, operation(op, verb, at)]);
    }
  }

  function operation(op: Op, verb: string, at: string): string {
    const params = (op.parameters ?? []).filter((p) => p.in === "query" || p.in === "path");
    const paramType = (list: typeof params): string =>
      `{ ${list
        .slice()
        .sort((a, b) => byKey(a.name, b.name))
        .map((p) => `${key(p.name)}${p.required || p.in === "path" ? "" : "?"}: ${type(p.schema ?? { type: "string" }, `${at}.parameters.${p.name}`, "    ")};`)
        .join(" ")} }`;
    // The same choice the runtime client makes: a body verb takes its JSON body and
    // its params in one object; any other verb takes its params.
    const content = op.requestBody?.content;
    const bodySchema = content ? (content["application/json"]?.schema ?? Object.values(content)[0]?.schema) : undefined;
    let request: string;
    if (BODY_VERBS.has(verb) && bodySchema) {
      const body = type(bodySchema, `${at}.requestBody`, "    ");
      request = params.length ? `${body.endsWith("| null") ? `(${body})` : body} & ${paramType(params)}` : body;
    } else request = params.length ? paramType(params) : "undefined";

    const codes = sortedKeys(op.responses).filter((c) => /^2(\d\d|XX)$/.test(c));
    let response = "unknown";
    if (codes.length) {
      const r = op.responses![codes[0]!]!;
      const schema = r.content?.["application/json"]?.schema;
      response = schema ? type(schema, `${at}.responses.${codes[0]}`, "    ") : r.content ? "unknown" : "void";
    }
    return `{\n    request: ${request};\n    response: ${response};\n  }`;
  }

  out += "\n/** Every operation by operationId: what `call(id, request)` sends and gets back. */\n";
  out += "export interface Operations {\n";
  for (const [id, body] of ops.sort((a, b) => byKey(a[0], b[0]))) out += `  ${key(id)}: ${body};\n`;
  out += "}\n";
  out +=
    "\n/** An `openapiClient(doc, transport)` typed by operationId: `const api: Api = openapiClient(doc, t)`. */\n" +
    "export interface Api {\n" +
    "  call<K extends keyof Operations>(id: K, req: Operations[K][\"request\"], ctx?: CallCtx): Promise<Operations[K][\"response\"]>;\n" +
    "}\n";

  if (problems.length) throw new CodegenError(problems);
  return out;
}

/** The outcome of `dxcontract sync` / `check` for one document and its file. */
export interface ContractResult {
  /** True when the file is (or, for sync, now is) what the document generates. */
  ok: boolean;
  /** The generated text (write it to the file when `write` is true). */
  output: string;
  /** Sync only: the file must be (re)written. */
  write: boolean;
  /** A one-line report for the terminal. */
  message: string;
}

/** Decide what `sync` or `check` does, given the document's text and the file's
 *  current contents (undefined when it does not exist). Pure: the CLI does the I/O. */
export function contract(mode: "sync" | "check", specText: string, current: string | undefined): ContractResult {
  const output = generateTypes(JSON.parse(specText) as OpenApiDocument);
  if (current === output) return { ok: true, output, write: false, message: "up to date" };
  if (mode === "sync") return { ok: true, output, write: true, message: current === undefined ? "written" : "updated" };
  if (current === undefined) return { ok: false, output, write: false, message: "missing: run `dxcontract sync`" };
  const a = current.split("\n");
  const b = output.split("\n");
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return {
    ok: false,
    output,
    write: false,
    message: `out of date at line ${i + 1}: run \`dxcontract sync\`\n  file:      ${a[i] ?? "(end)"}\n  generated: ${b[i] ?? "(end)"}`,
  };
}
