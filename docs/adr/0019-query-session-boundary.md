# ADR 0019 — `clear()` is the query cache's session boundary

> **Status:** ACCEPTED (within the owner's mandate for the enterprise evolution, 2026-12-16)
> **Date:** 2026-12-16
> **Upstream context:** Gate zero items S-01 and Q-04; Reversa findings F98, F97;
> [ADR 0017](0017-one-failure-model.md) (`aborted` is a failure kind of its own).

---

## 1. Context

The obvious call on logout, or when switching tenant, is `client.clear()`. It did
`cache.clear()` and nothing else (F98). Measured:

- a mounted query kept its handle on the dropped entry. It went on showing the
  previous user's data, and neither `invalidate` nor `setData` reached it again;
- a request started under the previous identity kept running. When it answered,
  it wrote into the entry, so with a slow network the new user could see the
  previous user's data *after* logging in;
- a fetcher had no way to cancel its request. The documentation showed it taking
  a `signal` that was never passed.

## 2. Decision

`clear()` ends the session of the cache. Concretely:

1. **Abort.** Every fetcher receives `{ signal }` (`QueryContext`); `clear()`
   aborts the signal of every request in flight. A fetcher that ignores its
   argument stays valid — the change is additive for callers.
2. **Drop late answers.** Each request carries its own controller; an answer, a
   failure or a `finally` from a request that is no longer the entry's current
   one writes nothing. That includes the case where the old request settles
   while the new one is still in flight: it does not end the new one.
3. **Forget.** Every cached value, error and freshness timestamp is reset.
   Entries nobody observes are removed.
4. **Reload what is on screen.** An entry with live observers stays (so its handles
   keep working) and is refetched at once under the new session. Its handles read
   `data() === undefined` and `isLoading() === true` until the answer arrives.

## 3. Consequences

- **Behaviour change.** A mounted query that used to freeze on the old value now
  blanks and reloads. That is the point: the old value belonged to someone else.
- **A refetch on logout can fail** (401 with no session). That failure lands on
  the handle's `error()` (with a `@dxjs/transport` client, as an `unauthorized`
  failure, ADR 0017), which is the honest state of a query whose screen outlived
  its session. Apps usually unmount those screens on
  logout, and then nothing is refetched.
- Streams are not owned by the query client. A `liveInvalidation` (ADR 0018) or a
  transport stream must be disposed with the scope that created it. The query
  client does not reach into them.

## 4. Not decided here

- **F97, fetcher half.** When two observers mount the same key with different
  fetchers, the last one to mount loads it for everyone. Whether to warn, keep
  the first, or fold options into the key is an open question for the owner
  (`_reversa_sdd/questions.md`, E7). The other half of F97 (staleTime) was
  measured and does not reproduce: each mount sets its own staleTime before it
  checks freshness, and nothing else reads it.
- A session object that owns query, streams and transport together (one
  `endSession()` for all three). This ADR fixes the cache, where the leak was
  measured. The wider object waits for the BFF/OIDC adapters (S-02).
