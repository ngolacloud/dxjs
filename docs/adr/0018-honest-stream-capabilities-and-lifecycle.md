# ADR 0018 — Honest stream capabilities, bounded buffers, a visible lifecycle

> **Status:** ACCEPTED (within the owner's mandate for the enterprise evolution, 2026-12-16)
> **Date:** 2026-12-16
> **Upstream context:** [ADR 0001](0001-transport-port-and-adapters.md), [ADR 0017](0017-one-failure-model.md),
> Gate zero items T-01, R-01, R-02, R-04; Gate zero finding N3; Reversa findings F91, F92.

---

## 1. Context

Three measured problems in the streaming path:

- **N3 — a capability nobody can call.** `wsAdapter` advertised `caps.bidi: true`. The
  port has no bidirectional operation (`MethodKind` is `"unary" | "serverStream"`), so
  capability negotiation would pick an adapter for something it cannot do.
- **N3 — unbounded buffer, silent ends.** Messages a slow reader had not taken piled up
  without limit, and the `close` handler ignored the close code: an abnormal closure
  (1006), a policy rejection (1008) or a server error (1011) ended the stream exactly
  like a normal end — the reader saw "no more data", not "something broke".
- **F91 — a dead stream is silence.** `liveInvalidation` swallowed every failure and
  every end. The UI kept showing data that no event would ever correct again, with no
  status, no error and no reconnection.

## 2. Decision

1. **Advertise only what can be called.** `wsAdapter` reports `bidi: false`. A test
   walks every adapter the package exports and fails if one claims `bidi` without a
   `bidi` operation. A real bidirectional operation, if one is ever added, comes with
   its own ADR and makes that test pass by existing.
2. **Bounded, and loud when full.** `wsAdapter` buffers at most `maxQueue` messages
   (default 1000). Past that the stream fails with a `TransportError` of kind
   `overflow` (a new `FailureKind`), after delivering what was already buffered. No
   message is dropped without the reader knowing.
3. **Close codes mean something.** 1000 (normal) and 1005 (no status) end the stream;
   the caller's own abort ends it; any other code fails it with a kind:
   1008 → `forbidden`, 1011 → `server`, 1001/1012/1013 → `unavailable`, the rest
   (1006 included) → `network`.
4. **`liveInvalidation` has a lifecycle.** The handle gains `status`
   (`connecting | connected | reconnecting | failed | closed`) and `error`, both
   reactive; `onError` is called on every failure. A failure or an end is followed by
   a reopening with exponential backoff and full jitter (defaults: unlimited attempts,
   1 s doubling to 30 s; `reconnect: false` or `{ retries, backoff, maxBackoff }`).
   A failure a retry cannot fix — `unauthorized`, `forbidden`, `not-found`,
   `validation`, `protocol`, `precondition` — stops at `failed` instead of looping.
5. **Resync after a gap.** There is no replay on this path, so events sent while the
   stream was down are lost. Every reopening revalidates every query key the stream
   has produced so far (plus `resyncKeys`), right after the new subscription is
   requested. Stale data is refetched, not trusted; nothing claims exactly-once.

## 3. Consequences

- **Behaviour change, on purpose.** A stream that used to end quietly now reconnects.
  Created inside an owner, it stops on dispose as before. Created outside one — after
  an `await`, for instance — `onCleanup` cannot reach it (F92), and only `stop()`
  ends it; one existing test did exactly that and now calls `stop()`.
- **`connected` means "an event has arrived since (re)opening".** The port has no
  "opened" signal; a quiet but healthy stream reads `connecting` until its first
  event. A heartbeat event from the server makes the status exact.
- **`caps.bidi` of `wsAdapter` flips to `false`**: a correction of a false claim. Code
  that selected an adapter by `bidi` was being misled.

## 4. Not decided here

- One status type shared by `liveSignal`, `createLiveSource` and `streamFeed`
  (Gate zero R-01 covers all three; this ADR sets the vocabulary on the path where
  the failure was measured).
- Cursor-based replay (`Last-Event-ID`, `resourceVersion`) for this path, which would
  replace the blanket revalidation with a precise one when the server supports it.
- A ticket-based WebSocket authentication (R-05) — since added as the `ticket`
  option of `wsAdapter`; see the CHANGELOG.
