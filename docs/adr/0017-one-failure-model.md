# ADR 0017 — One failure model across every adapter

> **Status:** ACCEPTED (owner, 2026-12-16: "the subclasses option")
> **Date:** 2026-12-16
> **Upstream context:** [ADR 0001](0001-transport-port-and-adapters.md) (port + adapters),
> Gate zero of the enterprise evolution (`_reversa_forward/dxjs-evolution/`, items T-03, T-04, T-08),
> Reversa findings F43, F89, F90.
> **Numbering:** 0002–0016 are the retroactive ADRs recorded in `_reversa_sdd/adrs/`; new ADRs start at 0017.

---

## 1. Context

ADR 0001 made every protocol an adapter behind one port, and left the error model
"for a later slice". Each protocol kept its own error:

| Error | Raised by | Identifies the failure by |
|---|---|---|
| `HttpError` | REST client | `status` (number) |
| `ConnectError` | Connect client | `code` (string, `"permission_denied"`) |
| `GrpcError` | `@dxjs/edge` channel | `code` (number, `7`) |
| `TransportError` | adapters | `code` (string, `"unimplemented"`) |
| raw `TypeError` / `AbortError` | `fetch` | `name` |

Code above the port — `@dxjs/seiva`, `@dxjs/query`, a form — had to know every shape,
and got it wrong in measured ways:

- **F89.** `toSeivaError` matched gRPC codes as strings; `@dxjs/edge` produces numbers.
  Every gRPC failure from the monorepo's own channel became `unknown`.
- **F90.** Any `TypeError` was reported as a retryable network failure — including
  `x.y is not a function`, a bug that no retry fixes.
- **Retry ignored the call.** `toSeivaError` said `retryable: true` for every 5xx,
  including a POST that may already have taken effect.
- **No request id** distinct from the trace id; **`Retry-After` ignored**; RFC 9457
  bodies passed through unparsed.
- **F43.** A malformed `%` escape in `grpc-message` threw `URIError` inside an HTTP/2
  stream event handler: an uncaught exception that ended the Node process.

## 2. Decision

**One base, kept by every protocol's error.** `TransportFailure extends Error` adds:

| Field | Meaning |
|---|---|
| `kind` | protocol-neutral class: `validation`, `unauthorized`, `forbidden`, `not-found`, `conflict`, `precondition`, `rate-limit`, `timeout`, `unavailable`, `server`, `network`, `aborted`, `protocol`, `unknown` |
| `retryable` | the failure is transient **and** replaying this call is known to be safe |
| `requestId` | the server's id for this request (`x-request-id`, `request-id`, body `request_id`) |
| `traceId` | the distributed trace (`traceresponse`, `x-trace-id`, body `trace_id`) — never merged with `requestId` |
| `retryAfterMs` | the server's `Retry-After`, parsed (seconds or HTTP-date) |

`HttpError`, `ConnectError`, `GrpcError` and `TransportError` now **extend** it — the
"subclasses" option. They are structural interfaces, not JS classes, so "extend" means
the type and the runtime object gain the base fields; every existing field and `name`
is unchanged, and nothing that worked stops working. `HttpError` also gains `problem`
(the RFC 9457 document, recognised by media type or by shape).

**Tag where it happens.** The code that knows what happened sets `kind`:

- the REST and Connect clients tag a rejected `fetch()` as `network`, a per-attempt
  timeout as `timeout`, a caller abort as `aborted` — on the **original** error object,
  so a `TypeError` stays a `TypeError`;
- `@dxjs/edge` tags a `GrpcError` from its numeric code; Connect maps its spelled codes
  onto the same table.

**`retryable` is decided by whoever knows the call.** The REST client knows the method
and the `Idempotency-Key`; a bare Connect client or gRPC channel does not, and says
`false`; `connectAdapter` and `grpcNativeAdapter`, which see the descriptor's
`idempotent`, refine it. A mutation is never marked retryable by default.

**Retry honours the server.** The REST client waits at least `Retry-After` before a
retry; a `Retry-After` longer than `maxRetryAfter` (default 30 s) ends the retries and
surfaces the error with `retryAfterMs`, for the caller to decide. Full jitter is
available (`jitter: true`) and off by default, so existing timings do not move.

**`@dxjs/seiva` reads the tag.** When a failure is tagged, its `kind` and `retryable`
are authoritative. Untagged errors keep the old mapping, with two corrections: a
numeric gRPC code is mapped by the gRPC table (F89), and a `TypeError` counts as the
network only when its message is what an engine says when `fetch` fails (F90).

## 3. Consequences

- **Additive API.** New exports: `isTransportFailure`, `isTransient`, `kindFromStatus`,
  `kindFromGrpc`, `kindFromConnect`, `parseRetryAfter`, `problemOf`, `correlation`,
  `tagFailure`, `retryDelayMs`, and the types `TransportFailure`, `FailureKind`,
  `ProblemDetails`. New options: `jitter`, `maxRetryAfter`. New `SeivaError` fields:
  `requestId`, `retryAfterMs`.
- **Behaviour that changes, on purpose:**
  - a `SeivaError` from a non-idempotent call over the REST client is no longer
    `retryable` on a 5xx or a network failure;
  - a programming `TypeError` becomes `unknown`, not retryable `network`;
  - a 429/503 with `Retry-After` waits at least that long before the retry, or stops
    retrying when it is longer than 30 s.
- **Size.** `@dxjs/transport` grows from 4 409 to 5 475 B gzip measured on its whole
  entry (the gRPC/Connect code tables and the parsers). Its budget moves from 5 120 to
  6 144 B. An app that only uses `createClient` does not pay for the code tables
  (tree-shaken). `@dxjs/seiva` grows 1 145 → 1 332 B, `@dxjs/edge` 1 950 → 2 060 B,
  both within budget.
- **Limit.** `fetch` also rejects with `TypeError` for an invalid URL or header; those
  are tagged `network` too, because from the client's side the request never left.

## 4. Not decided here

- Whether `jitter` should default to `true` in a future major.
- A unified error type for **streams** (SSE/WS): part of the stream lifecycle work
  (Gate zero item R-01), which builds on this model.
