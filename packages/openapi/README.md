# @dxjs/openapi

A **runtime** OpenAPI 3 profile for the [@dxjs/transport](../transport) port
(see [ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md)). It turns an
`openapi.json` into:

- typed `MethodDescriptor`s (one per operation, with `wire.http` = verb + path,
  path-parameter substitution, and idempotency), and
- [@dxjs/forms](../forms)-compatible validators derived from each operation's
  request schema — so client-side validation mirrors the server contract.

No build step, no `eval`, no code emission — it parses the document at runtime and
works under a strict CSP.

```ts
import { openapiClient } from "@dxjs/openapi";
import { restAdapter } from "@dxjs/transport";

const api = openapiClient(doc, restAdapter({ baseUrl: "/v1" }));
const user = await api.call("getUser", { id: 7 });     // typed descriptor over any adapter
const validate = api.validator("createUser");          // → createForm({ validate })
```

Swap `restAdapter` for `embeddedAdapter`/`connectAdapter`/`grpcNativeAdapter` and the
same calls run over a different protocol/deployment, unchanged.

## Patterns: a subset the client can bound

A `pattern` in the document runs against what the user types, on the browser's
backtracking regex engine, which has no timeout. The client runs only patterns
it can bound ([ADR 0020](../../docs/adr/0020-openapi-pattern-subset.md)):

- only `?` may follow a group, so `(ab)+`, `(a|b)*` and `(x){2,}` are refused;
- no backreferences (`\1`, `\k<name>`) and no lookarounds;
- at most two unbounded repetitions (`*`, `+`, `{n,}`, or a bound above 64).

A pattern outside the subset is not checked on the client; the server stays the
authority. It is never dropped silently either:

```ts
const api = openapi(doc);
api.problems;                      // [{ operation, field, pattern, reason }]
openapi(doc, { strict: true });    // throws ContractError instead of warning
unsupportedPattern("(a|a)*$");     // "repeats a group (only ? may follow a group)"
```

## Typed calls: `dxcontract`

Generate the types from the same document the client reads, and keep them in
step in CI ([ADR 0028](../../docs/adr/0028-openapi-codegen.md)):

```sh
npx dxcontract sync  openapi.json src/api.gen.ts   # writes only when something changed
npx dxcontract check openapi.json src/api.gen.ts   # exit 1 while the file is out of date
```

```ts
import { openapiClient } from "@dxjs/openapi";
import type { Api } from "./api.gen.ts";

const api: Api = openapiClient(doc, transport);       // no cast
const user = await api.call("getUser", { id: "7" });  // typed request and response
```

The generator types exactly the schema subset the client validates and refuses
anything else (`oneOf`, `allOf`, a schema-valued `additionalProperties`, an
external `$ref`, …), listing every place. An `int64` is a `string`: it travels as
a decimal string ([ADR 0026](../../docs/adr/0026-int64-as-decimal-string.md)).
