# ADR 0025 — One connection state for every live primitive

> **Status:** PROPOSED. It was built on 2026-12-16 under the owner's delegated
> command and awaits the owner's review. The change is additive and can be
> withdrawn before a release.
> **Date:** 2026-12-16
> **Upstream context:** evolution matrix R-01 ("um tipo de estado, testado nos 3").
> ADR 0018 gave `liveInvalidation` its `LiveStatus`. R-03 (cursor and replay) needs
> a shared state to report `stale`.

---

## 1. Context

dxjs has four live primitives, and only one of them said where it was:

| Primitive | What it exposed before |
|---|---|
| `liveInvalidation` (seiva) | `status: LiveStatus` (ADR 0018) |
| `liveSignal` (transport, over any adapter: stream, SSE, WebSocket, or polling) | `error()` only |
| `createLiveSource` (SSE, shared connection) | nothing |
| `streamFeed` (stream) | nothing; "no error surface by contract" |

A screen could not show "reconnecting…" over a feed, nor tell a feed that ended
from one that died. Each app that wanted a connection indicator had to rebuild
it from timers and guesses.

## 2. Decision

1. **One type, defined in `@dxjs/core`:** `LiveStatus = "connecting" |
   "connected" | "reconnecting" | "failed" | "closed"`.
   - It is the exact union `liveInvalidation` already used.
   - It lives in core because `@dxjs/stream` and `@dxjs/transport` share no other
     dependency.
   - It is type-only, so it has no runtime cost.
   - transport, stream and seiva re-export it.
2. **The same meaning everywhere:**
   - `connecting`: until the source is heard from.
   - `connected`: from the first item, or from the moment the source says it
     opened.
   - `reconnecting`: while a retry is pending. That is the browser's own
     EventSource retry, the backoff of `createLiveSource`, or the next poll after
     a failed one.
   - `failed`: it errored, or it ran out of attempts.
   - `closed`: it ended cleanly, or it was stopped.
3. **What each primitive does:**
   - `liveSignal().status`. A new request goes straight to `connecting`, never
     through `closed`.
   - `createLiveSource().status` describes the shared connection. It is `closed`
     while no topic needs it.
   - `streamFeed().status`. `StreamController` gains an optional
     `status?(s: LiveStatus)`, so a source can report `connected` when it opens
     and `reconnecting` when it retries. `fromWebSocket` and `fromEventSource`
     do. A source that does not is `connected` from its first item. A report
     arriving after the feed stopped is ignored, and so is a late error, so a
     stopped feed stays `closed`.

### Rejected options

- **A richer state with `stale` now.** R-03 decides when data is stale, because
  that needs cursors and gap detection. Adding the word before the mechanism
  would promise something nothing sets.
- **A separate type per package.** It would compile through structural typing,
  but it would drift. A single definition is what R-01 asks for.

## 3. Consequences

- **Additive:**
  - `LiveSignal`, `LiveSource` and `StreamFeed` each gain `status`.
  - `StreamController.status` is optional, so existing sources and controllers
    still type-check.
  - seiva's `LiveStatus` is now a re-export of the identical union.
- **Sizes, measured:**
  - `@dxjs/transport` grows from 5816 to 5932 B gzip.
  - `@dxjs/stream` grows from 1590 to 1709 B.
  - `@dxjs/core` does not change, and `@dxjs/seiva` shrinks by 1 B.
  - Together with ADR 0024 (#52), transport measures 6066 B of its 6144 B
    budget (98.7 %). The next addition to transport needs either a budget
    decision or a cut.
