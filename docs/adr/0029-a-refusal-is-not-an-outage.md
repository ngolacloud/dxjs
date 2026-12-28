# ADR 0029 — A refusal is not an outage, and both read the same on a call and a stream

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issues #85, #90, #93, #94. Builds on
> [ADR 0017](0017-one-failure-model.md) (which left streams undecided) and
> [ADR 0018](0018-honest-stream-capabilities-and-lifecycle.md).

---

## 1. Context

Measured on `develop` at `5b94891`:

- `sseAdapter({ reconnect: true })` treated a 401, 403, 404 or 410 as a dropped
  connection. It repeated the same request for ever (8 to 10 times in 2.5 s) and told
  the consumer nothing. After a 410 it kept sending the cursor the server had refused.
- Without `reconnect` the error arrived with the status only inside its message, and
  the body was thrown away.
- `createLiveSource` ended as `failed` with no cause. A browser hides the HTTP status
  of an `EventSource`, so this cannot be fixed inside it.
- A successful REST call gave only its body: the `Location` of a 202 was lost.
- `resource()` cleared its error at the start of each attempt, so an outage flickered.

## 2. Decision

1. **One form for an HTTP answer that says no.** `TransportFailure` gains `status`,
   `body` and `problem` (RFC 9457), all optional. The REST client and the event stream
   fill them with the same function. `e.status === 410` reads the same for both. Names
   and codes do not change: a stream's error is still a `TransportError` with code
   `"stream"`, a call's is still an `HttpError`.
2. **An outage is waited out; a refusal ends the stream.** Outage: the network, a 5xx,
   a 408, a 429 — the kinds `isTransient` already names. Everything else is an answer
   that repeating cannot change, and it throws even with `reconnect`. The adapter does
   not renew a session or drop a cursor: the caller knows how, and it does not.
3. **`Retry-After` is a floor on the wait**, never past `maxRetryMs`.
4. **The cursor belongs to the caller too.** `CallCtx` gains `onEventId` and
   `lastEventId`: read everything again after a 410 and start without a cursor, or
   resume later from the last one.
5. **`onResponse` in `CallCtx`** receives `{ status, headers }` of a successful answer
   before the call resolves. The return type stays what it is. Other adapters ignore it.
6. **A live source that knows why.** `@dxjs/transport/live-source` exports
   `createFetchLiveSource`: the API of `createLiveSource`, over the same fetch stream as
   `sseAdapter`, with `error()` and an `onRefused` hook that can renew the session or
   change the cursor and go on. The same refusal twice in a row stops it: a remedy that
   does not work must not loop. `createLiveSource` stays, and says in its documentation
   that it cannot tell a refusal from an outage.
7. **`resource()` keeps its error until an attempt succeeds**, as `@dxjs/query` does,
   and writes each outcome in one batch.

## 3. Alternatives

- **An optional check in `createLiveSource`** that asks over a normal request why the
  source closed. Built and measured: +154 B in an entry with 78 B left, for a second
  request that may get a different answer from the first.
- **`caps` or a new error class for streams.** Two forms for one fact.

## 4. Consequences

- **Behaviour that changes, on purpose:**
  - a stream with `reconnect: true` now throws on a refusal. Code that relied on it
    never ending must catch: renew after a 401, start again without `lastEventId`
    after a 410. `liveInvalidation` already stops at `failed` for these kinds, and
    `liveSignal` reports `failed` and `error()`;
  - the error of a stream says `retryable: true` for an outage (it said `false`);
  - `resource().error()` stays set while a new attempt runs. A view that shows an
    error only when there is one now also shows it while retrying: read `loading()`
    to tell the two apart.
- **Size.** `@dxjs/transport` stays within its 6144 B (6066 → 6135 B): repeated code
  was joined to pay for this. `live-source` is an entry of its own with its own budget.
