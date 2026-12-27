# ADR 0031 — OpenAPI: nullable `anyOf`, maps, and a validator that goes inside

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issues #89, #95, #96. Widens point 4 of
> [ADR 0028](0028-openapi-codegen.md) and answers its open point on path params in a
> body verb.

---

## 1. Context

- `dxcontract` refused a whole document over two shapes a resource API needs: `anyOf` of
  a schema and `null` (a field that an update may clear), and a map (labels).
- `compileValidator` checks one level: `{ spec: { size: "nothing" } }` was valid.
- A failure was only an English sentence.
- A path parameter filled the path and was sent again, in the body or in the query.

## 2. Decision

1. **`anyOf` with exactly two members, one of them `{ "type": "null" }`,** in either
   order, is `T | null`. With anything beside it that narrows it, or in any other form,
   it stays refused, like `oneOf` and `allOf`.
2. **A map** — a schema in `additionalProperties` and no `properties` — is
   `Record<string, T>`. Beside `properties` it stays refused.
3. **Every validator accepts `null` where the schema has it**, also for a required
   field. A required `T | null` with `null` used to be "is required".
4. **`@dxjs/openapi/deep`** has the validator that follows objects, `$ref` and maps to
   8 levels. A failure has a dotted `path` (the paths of ADR 0023), a `code`, what was
   `expected`, and the English `message`. **The code is the JSON Schema keyword**
   (`required`, `minimum`, `enum`…): already stable, already documented. `message` in its
   options writes the text in another language. An application turns it on:
   `openapiClient(doc, t, { compile: deepValidator() })`.
5. **Each parameter goes where the document says, once.** Path names fill the path;
   with a body, `in: query` names go in the query and the rest in the body. A body field
   with a parameter's name is sent in both places, because a body that repeats the name
   of its resource expects it, and is listed in `problems`.

## 3. Why the deep validator is not the default

- It refuses what the one-level one lets through. A form that submits today, and gets
  its answer from the server, would stop submitting after an update.
- It is 1.9 kB, and the runtime client is at its size budget.

So, for a map or a nested object, the generated type promises what only the deep
validator checks. That was already so for nested objects under ADR 0028.

## 4. Not followed

The items of an array, and values past 8 levels. The server stays the authority.

## 5. Consequences

- **Behaviour that changes, on purpose:**
  - path parameters are no longer in the body or in the query. A server that read
    them there has to read them from the path;
  - `in: query` parameters of a POST, PUT or PATCH go in the query, not in the body;
  - a POST that declares no body and has nothing left to send has no body;
  - `wire.http.query` may be a function and `wire.http.body` may exist: an adapter of
    your own over `wire.http` has to call them;
  - with `strict: true`, a body field with a parameter's name now throws.
- The generated type of a body verb now includes its query parameters. Run
  `dxcontract sync` again.
- **Size.** The main entry measures 2548 B, over its budget of 2304 B. The owner
  decides whether to raise it to 2560 B.
