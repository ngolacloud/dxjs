# ADR 0028 — OpenAPI: deterministic TypeScript codegen (`dxcontract`)

> **Status:** ACCEPTED (owner, 2026-12-23). Built and merged before the decision.
> The alternatives in §3 stay as written: the `dxcontract` name, `string` for
> int64, and unions refused.
> **Date:** 2026-12-17
> **Upstream context:** Gate zero item T-06 ("deterministic types/SDK codegen;
> `contract sync` idempotent; `check` fails on drift; negative types by `tsc`").
> Builds on ADR 0020 (the pattern subset), ADR 0026 (int64 as a decimal string)
> and T-05 (refuse what is not supported).

---

## 1. Context

`@dxjs/openapi` reads an `openapi.json` at runtime and gives a client
`call<Res, Req>(id, req)`. The app had to write `Res` and `Req` by hand. Nothing
checked them against the document, so a field renamed on the server compiled
fine and failed in production.

## 2. Decision

1. **A pure generator** (`@dxjs/openapi/codegen`, `generateTypes(doc)`). It
   takes a document and returns a string, with no `node:*` and no eval. It is a
   separate entry point, so the runtime client does not grow (2280 B, unchanged).
2. **A CLI in the same package, `dxcontract`.**
   `dxcontract sync <openapi.json> <out.ts>` writes the file only when it
   changed, so a second run writes nothing. `dxcontract check` exits 1 with the
   first differing line when the file no longer matches the document. A refused
   document leaves the old file alone. Commit the generated file and run
   `check` in CI.
3. **Deterministic output.** Schemas, properties and operations are sorted, so
   the same document gives the same bytes whatever its key order.
4. **Exactly the subset the runtime validates.** That subset is `type`
   (including type arrays with `"null"`), `properties`, `required`, `items`,
   `enum`, `format`, `nullable`, `$ref` to `#/components/schemas/*`, and a
   boolean `additionalProperties`. Annotations and `x-*` keys are ignored.
   Anything else is **refused**: `oneOf`, `anyOf`, `allOf`, `not`, a
   schema-valued `additionalProperties`, an external `$ref`, an unknown `type`,
   two schema names that map to one TS name, or a repeated operationId. Each
   problem is reported with its location. Typing a construct the client does not
   check would promise something nothing enforces (T-05).
5. **Mapping.**
   - `integer` and `number` become `number`.
   - `format: int64` and `uint64` become **`string`**, because the value travels
     as a decimal string (ADR 0026).
   - `enum` becomes a union of literals.
   - `nullable` or a `"null"` type adds `| null`.
   - A schema with no type becomes `unknown`.
   - Every schema is emitted as an `export type`. Invalid characters in a name
     become `_`. A reserved word or a leading digit gets a `_` prefix.
6. **Operations.** `Operations[id] = { request; response }`, with the same choice
   the runtime client makes:
   - A body verb sends its JSON body, and the path params are read from it, so
     `request` is the body type plus the path params.
   - Any other verb sends its query and path params.
   - `response` is the JSON body of the lowest 2xx, or `void` when that response
     has no content.

   `Api` types a client by operationId: `const api: Api = openapiClient(doc, t)`
   compiles with no cast.

## 3. Alternatives left to the owner

- **The CLI's name.** The matrix says `dxjs contract sync`. There is no `dxjs`
  CLI yet, so the binary lives in the package that knows the format. A future
  umbrella CLI can call `contract()`.
- **int64.** `string` matches ADR 0026. The validator also accepts a safe JS
  number, so `string | number` would be looser and still true. `bigint` would
  need the client to convert responses, which it does not do.
- **Unions (`oneOf`/`anyOf`) as TS unions.** This is easy to generate, but the
  runtime validator does not check them, so it is refused for now.
- **Path params in a body verb.** The runtime reads them from the body object
  (`pathValue`). The types say so instead of hiding it. Sending them separately
  would be a runtime change.

## 4. Consequences

- `@dxjs/openapi` gains an export (`./codegen`) and a `bin`. Its runtime
  `index` is unchanged.
- A new gate, `npm run gate:contract` (part of `check`), runs `dxcontract check`
  on a fixture and compiles a positive fixture and a negative one against the
  generated types.
