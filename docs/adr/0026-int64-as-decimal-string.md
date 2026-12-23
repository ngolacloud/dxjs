# ADR 0026 — OpenAPI: an int64 travels as a decimal string

> **Status:** ACCEPTED (owner, 2026-12-23). Built and merged before the decision.
> The behaviour change in §3 (int64 strings accepted, numbers past 2^53 refused)
> is accepted with it.
> **Date:** 2026-12-16
> **Upstream context:** evolution matrix T-07: "fixtures com IDs > 2^53
> preservados como string". This ADR covers the validator half. The type
> generation half belongs to T-06 (codegen).

---

## 1. Context

A JavaScript number holds every integer only up to 2^53 (`Number.MAX_SAFE_INTEGER`
is 2^53 − 1). Past that, JSON parsing rounds silently: `9007199254740993` arrives
as `9007199254740992`. Database IDs, snowflake IDs and Kafka offsets routinely
pass 2^53. That is why the canonical JSON mapping of protobuf writes `int64` and
`uint64` as strings, and why many OpenAPI contracts send them that way.

`compileValidator` got both directions wrong (measured on 2026-12-16):

- **It refused the lossless form.** `{ type: integer, format: int64 }` with
  `"9007199254740993"` gave "must be integer".
- **It accepted the corrupted one.** The number `9007199254740993`, already
  `…992`, was reported valid.

## 2. Decision

1. With `format: int64` or `uint64`, **a decimal integer string is valid**. It
   must match `^-?\d+$`, with no sign for `uint64`. It is checked as a `BigInt`,
   so `minimum` and `maximum` compare exactly past 2^53. JavaScript compares a
   `BigInt` with a `number` without rounding.
2. With the same formats, **a number that is not a safe integer is refused**:
   "exceeds 2^53: send it as a string". Passing it would accept a value whose
   digits are already gone.
3. **A plain `integer` without an int64 format is unchanged:** numbers only.
4. **The validator only reads values; it never converts them.** A string stays a
   string in the form values and on the wire.

## 3. Consequences

- **Behaviour change, deliberate:**
  - An int64 field now accepts strings, which it refused before.
  - It refuses numbers past 2^53, which it accepted before. A form that held such
    a number was already sending a wrong value.
- `@dxjs/openapi`: 2172 → 2280 B gzip, of a 2304 B budget.
- **Not in scope:**
  - Generated types that say `string` for int64. That is T-06.
  - Parsing a JSON response so that a bare number past 2^53 survives. That needs
    the source-text access of `JSON.parse`, a newer feature whose support across
    the target browsers was not checked here.
  - `decimal`.
