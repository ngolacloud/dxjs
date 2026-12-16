# ADR 0020 — OpenAPI patterns: a subset the client can bound, refused out loud

> **Status:** ACCEPTED (within the owner's mandate for the enterprise evolution, 2026-12-16)
> **Date:** 2026-12-16
> **Upstream context:** [ADR 0001](0001-transport-port-and-adapters.md); Gate zero
> item T-05 and finding N5; Reversa finding F67. ADRs 0017–0019 are in open pull
> requests (#36–#38). This ADR does not depend on them.

---

## 1. Context

`@dxjs/openapi` compiles each `pattern` of an `openapi.json` into a `RegExp` and
runs it against what the user types. The document comes from the server; the
engine is the browser's backtracking one, with no timeout.

- **F67.** The guard was one regex looking for "a quantified group that contains
  a quantifier". Three known exponential shapes got past it. Measured on the old
  validator in this repository: `((a+))+$` took 65 ms at 20 characters and
  1395 ms at 24; `(a|a)*$` took 121 ms and 1914 ms. Both double every two
  characters, so a form field freezes the tab. The OWASP example
  `^(([a-z])+.)+[A-Z]([a-z])+$` grows more slowly but the same way (Reversa:
  462 ms at 32).
- **N5.** A pattern the guard refused, or that did not compile, was treated as
  "no pattern". The field passed and nobody was told.

Recognising every dangerous pattern is a research problem. Recognising a subset
that is safe is a tokenizer.

## 2. Decision

1. **The client runs a subset**, checked token by token (`unsupportedPattern`).
   Classes and escapes count as single atoms.
   - Only `?` (or `{0,1}`, `{1}`) may follow a group. Repeated groups are where
     the exponential shapes live.
   - No backreferences and no lookarounds.
   - At most **two** unbounded repetitions (`*`, `+`, `{n,}`, or an upper bound
     above 64). Measured on 2048 characters: two cost 1.7 ms, three cost 1.2 s.
   - The pattern must compile.

   The input handed to the matcher stays capped at 2048 characters, and the
   compiled-pattern cache is capped at 256 entries.
2. **Outside the subset: not run, and reported.** `compileValidator` passes each
   refused pattern to a `report` callback. `openapi()` collects them into
   `result.problems` (operation, field, pattern, reason) and logs one
   `console.warn`. The field is not checked on the client; the server remains
   the authority, as it always was.
3. **`strict: true`** (on `openapi` and `openapiClient`) throws a `ContractError`
   that lists every problem. A team that owns its contract can make an
   unsupported construct a build or boot failure.

## 3. Consequences

- Patterns that used to run may now be refused. For a quantified group such as
  `^(\d{3}-)+\d{4}$`, the fix is to rewrite it with `?`, or to accept that the
  server checks it. Field validation for those fields moves to the server; the UI
  is told, through the warning and `problems`.
- The three F67 shapes cost 0 ms at 40 characters, because they are never run.
- Size: `@dxjs/openapi` goes from 1550 to 2173 B gzip, and its budget from 2048
  to 2304.

## 4. Not decided here

- Running refused patterns on a linear-time engine (RE2 in WebAssembly, or V8's
  experimental `l` flag). Both cost far more than this package's whole budget.
- Validating nested objects and arrays. The validator still covers one level of
  properties, as before.
- Code generation of types from the document (T-06), the rest of increment I-5.
