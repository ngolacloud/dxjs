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
    this.problems = problems;
    this.name = "ContractError";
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

const VERBS = "get post put patch delete head options".split(" ");

/** operationId, or a synthesized "<verb><PathSegments>" fallback. Shared with
 *  the codegen, so the generated names are the ones the client answers to. */
export function operationId(verb: string, path: string, op: Operation): string {
  return op.operationId || verb + `/${path.replace(/[{}]/g, "")}`.replace(/\/+(.?)/g, (_, first: string) => first.toUpperCase());
}

/** The part of a request whose names pass `keep`. */
const only = (req: unknown, keep: (name: string) => unknown): Record<string, unknown> =>
  Object.fromEntries(Object.entries(req ?? {}).filter(([k]) => keep(k)));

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
export function openapi(doc: OpenApiDocument, { strict, compile = compileValidator }: OpenApiOptions = {}): OpenApiResult {
  const resolve: Resolver = (ref) => doc.components?.schemas?.[/^#\/components\/schemas\/(.+)/.exec(ref)?.[1] ?? ""];
  const problems: ContractProblem[] = [];
  const methods: Record<string, MethodDescriptor> = {};
  const validators: Record<string, SchemaValidator> = {};

  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const verb of VERBS) {
      const op = (item as Record<string, Operation | undefined>)[verb];
      if (!op) continue;
      const id = operationId(verb, path, op);
      const report = (p: ContractProblem): void => void problems.push({ ...p, operation: id });
      const hasBody = /^p/.test(verb); // post, put, patch
      const content = op.requestBody?.content ?? {};
      const body = hasBody ? (content["application/json"] ?? Object.values(content)[0])?.schema : undefined;
      // The document says where each parameter goes, and it goes there, once (#95).
      const inPath = path.match(/[^{}]+(?=})/g) ?? ([] as string[]);
      // "query" and "path", not "header" nor "cookie".
      const declared = (op.parameters ?? []).filter((p) => /^[qp]/.test(p.in));
      const inQuery = declared.filter((p) => p.in === "query").map((p) => p.name);
      const params = inPath.concat(inQuery);
      const apart = hasBody ? inQuery : inPath;
      // A body field with a parameter's name: one value fills both, as a body that
      // repeats the name of its resource expects. It may not be what was meant: say so.
      const fields = deref(body ?? {}, resolve).properties ?? {};
      for (const field of params) if (fields[field]) report({ field, pattern: "", reason: "is a parameter too" });
      methods[id] = method({
        id,
        service: op.tags?.[0] ?? /[^/]+/.exec(path)?.[0] ?? "api",
        method: id,
        wire: {
          http: {
            path: inPath.length ? (req: unknown) => path.replace(/{([^{}]+)}/g, (_, k: string) => encodeURIComponent(String((req as Record<string, unknown> | undefined)?.[k] ?? ""))) : path,
            // With a body, the query is what the document puts there; without, all but the path.
            method: verb.toUpperCase(),
            query: apart.length ? (req: unknown) => only(req, (k) => apart.includes(k) === hasBody) : !hasBody,
            body: params.length && ((req: unknown) => {
              const rest = only(req, (k) => fields[k] || !params.includes(k));
              return op.requestBody || Object.keys(rest).length ? rest : undefined;
            }),
          },
        },
        idempotent: !/^p[oa]/.test(verb),
      });
      // With no body to check, the parameters are the request.
      const request = {
        properties: Object.fromEntries(declared.map((p) => [p.name, p.schema ?? { type: "string" as const }])),
        required: declared.filter((p) => p.required).map((p) => p.name),
      };
      validators[id] = compile(body ?? request, resolve, report);
    }
  }
  if (problems.length) {
    const err = new ContractError(problems);
    if (strict) throw err;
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
