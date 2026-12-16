# ADR 0022 — Query: one key names one resource

> **Status:** ACCEPTED — the owner's decision on question E7, 2026-12-16
> **Date:** 2026-12-16
> **Upstream context:** Reversa finding F97 and question E7; ADR 0019 (`clear()`).

---

## 1. Context

F97 measured that when two observers mount the same key with different fetchers
and different `staleTime`, the last one to mount replaces the fetcher used for
everyone. The question was whether to warn, keep the first, or fold the options
into the key.

The `staleTime` half does not reproduce. Each mount sets its own `staleTime`
before checking freshness, and nothing else reads it (measured while building
ADR 0019). What remains is the fetcher.

## 2. What the documentation of comparable libraries says

Read on 2026-12-16:

- **TanStack Query.** "If your query function depends on a variable, include it
  in your query key". Keys "should include any variables you use in your query
  function that change". The key must be "unique to the query's data". The query
  function receives its key in the `QueryFunctionContext`. `queryOptions` exists
  "to share these options" between places that use the same query. None of the
  pages says which fetcher wins when two observers disagree. The only combining
  rule documented is that the longest `gcTime` is used.
- **SWR.** A fetcher closing over a value that is not in the key is shown as
  **incorrect**: "SWR will still use the same key and return the wrong data".

So "same key, different fetcher" is a misuse of the key, not a cache policy to
arbitrate.

## 3. Decision

1. **The rule is documented:** one key names one resource, and every variable
   the fetcher uses belongs in the key.
2. **`queryOptions(key, fetcher, options)`** defines a query once. It returns a
   tuple that spreads into both `query(client, ...def)` and
   `client.prefetch(...def)`, so the key and the fetcher cannot drift apart.
3. **The fetcher receives its `key`** in its context, as in TanStack Query. The
   variables it needs come from the key, not from a closure.
4. **The behaviour does not change:** the latest fetcher is kept.
5. **Rejected options:**
   - *Warning when the fetchers differ.* Fetchers are inline closures and always
     differ by identity, so the warning would fire on correct code.
   - *Options in the key.* The key identifies data, not policy, and putting
     `staleTime` in it would split one resource into several cache entries.

## 4. Consequences

- Additive: a fetcher that ignores its context is still valid, and `QueryContext`
  only gains a field.
- `@dxjs/query` grows by about 30 B.
