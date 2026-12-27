// @dxjs/openapi/openapi — parse an OpenAPI 3 document into Transport
// MethodDescriptors + @dxjs/forms validators, at runtime (ADR 0001 §7). No code
// emission, no eval — the app reads openapi.json and gets a typed, validated client
// over any adapter (the same shape the Seiva admin console already consumes).

import { method, type MethodDescriptor, type Transport, type CallCtx } from "@dxjs/transport";
import { compileValidator, deref, type ContractProblem, type JsonSchema, type SchemaValidator, type Resolver } from "./schema.ts";

/** A document with constructs this client will not run, refused in strict mode. */
export class ContractError extends Error {
  readonly problems: readonly ContractProblem[];
  constructor(problems: readonly ContractProblem[]) {
    super(
      "openapi: unsupported constructs — " +
        problems.map((p) => `${p.operation}.${p.field}: ${p.pattern && `pattern ${JSON.stringify(p.pattern)} `}${p.reason}`).join("; "),
    );
    this.name = "ContractError";
    this.problems = problems;
  }
}

export interface OpenApiOptions {
  /** Throw a {@link ContractError} instead of warning when the document uses
   *  constructs the client will not run (ADR 0020). Default false. */
  strict?: boolean;
  /** Builds each operation's validator. Default `compileValidator` (one level, English).
   *  `deepValidator()` from `@dxjs/openapi/deep` follows nested objects and gives a
   *  code with each failure (ADR 0031). */
  compile?: typeof compileValidator;
}

export interface OpenApiDocument {
  openapi?: string;
  paths?: Record<string, Record<string, unknown>>;
  components?: { schemas?: Record<string, JsonSchema> };
}

interface Operation {
  operationId?: string;
  tags?: string[];
  parameters?: Array<{ name: string; in: string; required?: boolean; schema?: JsonSchema }>;
  requestBody?: { content?: Record<string, { schema?: JsonSchema }> };
}

const VERBS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

function makeResolver(doc: OpenApiDocument): Resolver {
  const schemas = doc.components?.schemas ?? {};
  return (ref) => {
    const m = /^#\/components\/schemas\/(.+)$/.exec(ref);
    return m ? schemas[m[1]!] : undefined;
  };
}

/** operationId, or a synthesized "<verb><PathSegments>" fallback. Shared with
 *  the codegen, so the generated names are the ones the client answers to. */
export function operationId(verb: string, path: string, op: Operation): string {
  if (op.operationId) return op.operationId;
  const seg = path
    .replace(/[{}]/g, "")
    .split("/")
    .filter(Boolean)
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .join("");
  return verb + seg;
}

/** A literal path, or a function that substitutes {params} from the request. */
function pathValue(template: string): string | ((req: unknown) => string) {
  if (!template.includes("{")) return template;
  return (req) =>
    template.replace(/\{([^{}]+)\}/g, (_, k: string) =>
      encodeURIComponent(String((req as Record<string, unknown> | undefined)?.[k] ?? "")),
    );
}

/** The part of a request whose names pass `keep`. */
const only = (req: unknown, keep: (name: string) => unknown): Record<string, unknown> =>
  Object.fromEntries(Object.entries(req ?? {}).filter(([k]) => keep(k)));

function bodySchema(op: Operation): JsonSchema | undefined {
  const content = op.requestBody?.content;
  if (!content) return undefined;
  return content["application/json"]?.schema ?? Object.values(content)[0]?.schema;
}

/** Build an object schema from required/typed query+path parameters. */
function paramSchema(op: Operation): JsonSchema {
  const params = (op.parameters ?? []).filter((p) => p.in === "query" || p.in === "path");
  return {
    properties: Object.fromEntries(params.map((p) => [p.name, p.schema ?? { type: "string" }])),
    required: params.filter((p) => p.required).map((p) => p.name),
  };
}

export interface OpenApiResult {
  /** Descriptors keyed by operationId. */
  methods: Record<string, MethodDescriptor>;
  /** The descriptor for an operation (throws if unknown). */
  method(id: string): MethodDescriptor;
  /** A @dxjs/forms validator for an operation's request (empty if none). */
  validator(id: string): SchemaValidator;
  /** Constructs the client will not run (left to the server), one per field. */
  problems: readonly ContractProblem[];
}

/** Parse an OpenAPI 3 document into descriptors + validators. */
export function openapi(doc: OpenApiDocument, options: OpenApiOptions = {}): OpenApiResult {
  const resolve = makeResolver(doc);
  const problems: ContractProblem[] = [];
  const methods: Record<string, MethodDescriptor> = {};
  const validators: Record<string, SchemaValidator> = {};

  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const verb of VERBS) {
      const op = (item as Record<string, Operation | undefined>)[verb];
      if (!op || typeof op !== "object") continue;
      const id = operationId(verb, path, op);
      const service = op.tags?.[0] ?? path.split("/").filter(Boolean)[0] ?? "api";
      const report = (p: ContractProblem): void => void problems.push({ ...p, operation: id });
      const hasBody = /^p/.test(verb); // post, put, patch
      const body = hasBody ? bodySchema(op) : undefined;
      // The document says where each parameter goes, and it goes there, once (#95).
      const inPath = path.match(/[^{}]+(?=\})/g) ?? ([] as string[]);
      const inQuery = (op.parameters ?? []).filter((p) => p.in === "query").map((p) => p.name);
      const params = [...inPath, ...inQuery];
      // A body field with a parameter's name: one value fills both, as a body that
      // repeats the name of its resource expects. It may not be what was meant: say so.
      const fields = (body && deref(body, resolve).properties) ?? {};
      for (const field of params) if (fields[field]) report({ field, pattern: "", reason: "is a parameter and a body field, sent as one value" });
      methods[id] = method({
        id,
        service,
        method: id,
        wire: {
          http: {
            method: verb.toUpperCase(),
            path: pathValue(path),
            query: (hasBody ? inQuery : inPath).length ? (req: unknown) => only(req, (k) => (hasBody ? inQuery.includes(k) : !inPath.includes(k))) : !hasBody,
            body: params.length && ((req: unknown) => {
              const rest = only(req, (k) => fields[k] || !params.includes(k));
              return op.requestBody || Object.keys(rest).length ? rest : undefined;
            }),
          },
        },
        idempotent: !/^(post|patch)$/.test(verb),
      });
      validators[id] = (options.compile ?? compileValidator)(body ?? paramSchema(op), resolve, report);
    }
  }
  if (problems.length) {
    const err = new ContractError(problems);
    if (options.strict) throw err;
    console.warn(err.message);
  }

  return {
    methods,
    method(id) {
      const m = methods[id];
      if (!m) throw new Error(`openapi: no operation "${id}"`);
      return m;
    },
    validator: (id) => validators[id] ?? (() => ({})),
    problems,
  };
}

export interface OpenApiClient extends OpenApiResult {
  /** Call an operation by id over the bound transport. */
  call<Res = unknown, Req = unknown>(id: string, req?: Req, ctx?: CallCtx): Promise<Res>;
}

/** Bind an OpenAPI document to a transport → a typed, validated client over any adapter. */
export function openapiClient(doc: OpenApiDocument, transport: Transport, options?: OpenApiOptions): OpenApiClient {
  const r = openapi(doc, options);
  return {
    ...r,
    // Descriptors in the map are MethodDescriptor<unknown,unknown>; the caller names
    // Res/Req, so bridge the dynamic lookup to the declared return type.
    call: <Res = unknown, Req = unknown>(id: string, req?: Req, ctx?: CallCtx): Promise<Res> =>
      transport.unary(r.method(id), req, ctx) as Promise<Res>,
  };
}
