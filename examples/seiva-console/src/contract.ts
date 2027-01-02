// Pure logic for the Seiva admin console — a port of the functions of the same names in
// seiva/crates/seiva/src/console_admin/mod.rs. No DOM, no network: these are the
// unit-test core. The UI (resource.ts, fields.ts) renders from what these return.

/** A JSON Schema fragment (the subset the console inspects). */
export interface JsonSchema {
  type?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  anyOf?: JsonSchema[];
}

/** One parameter of an operation, in its path or its query. */
export interface Parameter {
  name: string;
  in: string;
  schema?: JsonSchema;
}

/** One OpenAPI operation object (only the fields the console reads). */
export interface Operation {
  operationId?: string;
  parameters?: Parameter[];
  requestBody?: { content?: Record<string, { schema?: JsonSchema }> };
  /** Seiva records the required permission here (presentational only). */
  requires?: string;
  "x-seiva-requires"?: string;
  [extra: string]: unknown;
}

/** A path item: the operations keyed by HTTP method. */
export interface PathItem {
  get?: Operation;
  post?: Operation;
  put?: Operation;
  patch?: Operation;
  delete?: Operation;
}

/** An OpenAPI 3.1 document (only `paths` is read). */
export interface OpenApiSpec {
  paths?: Record<string, PathItem>;
  [extra: string]: unknown;
}

/** An operation tagged with the method and URL it was found under. */
export interface ClassifiedOp {
  method: string;
  path: string;
  op: Operation;
}

/** What names the operations of a resource: a row of /admin/registry.json has it. */
export interface ResourceRef {
  resource: string;
  facade?: string;
  version?: string;
}

/** The CRUD roles a resource's operations fall into. */
export interface Classified {
  /** The path every operation of the facade starts with. */
  base?: string;
  list?: ClassifiedOp;
  get?: ClassifiedOp;
  create?: ClassifiedOp;
  update?: ClassifiedOp;
  delete?: ClassifiedOp;
}

const METHODS = ["get", "post", "put", "patch", "delete"] as const;

/**
 * The operations of a resource, and the console shows ONLY these: those of its facade
 * in its version, wherever they live (`/v1/projects/{project}/disks`), or else those
 * with its segment (`/{version}/{resource}`).
 */
export function opsForResource(spec: OpenApiSpec, r: ResourceRef): ClassifiedOp[] {
  const byFacade: ClassifiedOp[] = [];
  const bySegment: ClassifiedOp[] = [];
  const prefix = r.facade ? r.facade.toLowerCase() + "_" : "";
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    const seg = path.split("/").filter(Boolean);
    for (const method of METHODS) {
      const op = item[method];
      if (!op) continue;
      const o = { method, path, op };
      if (prefix && seg[0] === r.version && (op.operationId ?? "").startsWith(prefix)) byFacade.push(o);
      if ((seg[1] ?? seg[0]) === r.resource) bySegment.push(o);
    }
  }
  return byFacade.length ? byFacade : bySegment;
}

/**
 * Classify a resource's operations by CRUD role, from their verbs and paths:
 *   - list, create       = GET and POST on the facade's own path
 *   - get, update, delete = GET, PATCH or PUT, and DELETE on `{path}/{id}`
 * Without a declared route, update and delete are POST `{path}/update` and
 * `{path}/delete`, and create may be another POST.
 */
export function classifyOps(spec: OpenApiSpec, r: ResourceRef): Classified {
  const ops = opsForResource(spec, r);
  if (!ops.length) return {};
  // The facade's own path is the start of every other one. No route is at it when the
  // facade has neither a list nor a create.
  const base = ops.map((o) => o.path).reduce((a, b) => (b.length < a.length ? b : a));
  if (base.endsWith("}") || !ops.every((o) => o.path === base || o.path.startsWith(base + "/"))) return {};
  const isItem = (o: ClassifiedOp): boolean => /^\/\{[^}]+\}$/.test(o.path.slice(base.length));
  const at = (path: string) => (o: ClassifiedOp): boolean => o.path === path;
  const find = (method: string, test: (o: ClassifiedOp) => boolean): ClassifiedOp | undefined =>
    ops.find((o) => o.method === method && test(o));
  const update = find("patch", isItem) ?? find("put", isItem) ?? find("post", at(base + "/update"));
  const del = find("delete", isItem) ?? find("post", at(base + "/delete"));
  const parents = pathNames(base).length;
  return {
    base,
    list: find("get", at(base)),
    get: find("get", isItem),
    update,
    delete: del,
    create:
      find("post", at(base)) ??
      find("post", (o) => o !== update && o !== del && pathNames(o.path).length === parents),
  };
}

/** The names in the `{name}` segments of a path. */
export function pathNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1] as string);
}

/**
 * The path with its values. It refuses one that would reach another route: an empty
 * segment, or `.` and `..`, which a URL resolves even when they are escaped.
 */
export function fillPath(path: string, values: Record<string, unknown>): string {
  return path.replace(/\{([^}]+)\}/g, (_, name: string) => {
    const v = String(values[name] ?? "");
    if (v === "" || v === "." || v === "..") throw new Error("fill in " + name);
    return encodeURIComponent(v);
  });
}

/** The JSON schema of an operation's body, if it takes one. */
export function bodySchema(op: Operation): JsonSchema | undefined {
  return op.requestBody?.content?.["application/json"]?.schema;
}

/** The parameters of an operation as fields. An object in the query is its fields. */
export function paramFields(op: Operation, where: "path" | "query"): [string, JsonSchema][] {
  const out: [string, JsonSchema][] = [];
  for (const p of op.parameters ?? []) {
    if (p.in !== where) continue;
    const props = where === "query" ? p.schema?.properties : undefined;
    if (props) out.push(...Object.entries(props));
    else out.push([p.name, p.schema ?? {}]);
  }
  return out;
}

/** What a field accepts. A field that an update can clear (`Change<T>` in Seiva) is
 *  published as `anyOf` its own schema and `null`. */
export function kindOf(schema: JsonSchema): { type: string; clearable: boolean } {
  const any = schema.anyOf ?? [];
  const clearable = any.some((s) => s.type === "null");
  const own = clearable ? any.find((s) => s.type !== "null") : schema;
  return { type: own?.type ?? "string", clearable };
}

/** The JSON value of what was typed in a field, or undefined when it is empty. */
export function parseField(type: string, text: string): unknown {
  if (type === "string") return text === "" ? undefined : text;
  const t = text.trim();
  if (t === "") return undefined;
  switch (type) {
    case "integer":
    case "number":
      return Number(t);
    case "boolean":
      return t === "true";
    case "object":
    case "array":
      return JSON.parse(t);
    default:
      return text;
  }
}

/** One field of a form, as it was read from the page. */
export interface FieldInput {
  /** The field, or "" when the body is this value and not an object. */
  name: string;
  type: string;
  value: unknown;
  clearable: boolean;
  /** The box that clears it is ticked. */
  clear: boolean;
}

/**
 * The body of a write. A field that can be cleared is sent as `null` when its box is
 * ticked, and is left out when it did not change. `loaded` is the record being edited.
 */
export function buildBody(fields: FieldInput[], loaded?: Record<string, unknown>): unknown {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.clear) {
      body[f.name] = null;
      continue;
    }
    let v = f.value;
    const old = loaded?.[f.name] ?? undefined;
    if (f.clearable && loaded && JSON.stringify(v) === JSON.stringify(old)) continue;
    // Text that was erased is empty text; for any other type there is nothing to send.
    if (v === undefined && old !== undefined && f.type === "string") v = "";
    if (v === undefined) continue;
    if (f.name === "") return v;
    body[f.name] = v;
  }
  return body;
}
