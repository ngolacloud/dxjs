# ADR 0024 — Transport: one sign-in redirect per lost session

> **Status:** PROPOSED. It was built on 2026-12-16 under the owner's delegated
> command and awaits the owner's review. The change is additive and can be
> withdrawn before a release.
> **Date:** 2026-12-16
> **Upstream context:** evolution matrix S-03 ("401 → um único redirect"). It
> builds on ADR 0017 (the `unauthorized` kind), ADR 0001 (interceptors) and
> ADR 0021 (guards before loaders).

---

## 1. Context

When a session expires, every call in flight fails with 401 at once: the
screen's queries, its streams, a prefetch. dxjs had no single place to react to
that. Each caller saw its own `unauthorized` failure, so an app that sent the
user to sign in from each caller did it once per call. On the sign-in page, a
wrong password is another 401 and sends the user to the same page again,
clearing the form.

ADR 0021 already removed half of the problem. A route guard that sees no session
redirects before any loader fetches, so a known-absent session costs no 401. What
remains is a session that the server ends while the screen is open.

## 2. Decision

1. **`onUnauthorized(handler)` is a transport interceptor.** It wraps the port,
   so it works the same over REST, Connect, SSE and WebSocket. It calls `handler`
   on the first failure whose `kind` is `"unauthorized"`. The handler typically
   calls `router.navigate("/login?next=…")`.
2. **It then holds (a latch).** Further 401s, including the sign-in page's own
   failures, do not call the handler.
3. **Only proof of a new session re-arms it.** That proof is a call started
   *after* the 401 that succeeds: a unary call that resolves, or a stream that
   yields an item. A call already in flight under the old session that succeeds
   late, such as a public endpoint, proves nothing and leaves the latch held. An
   epoch counter makes this rule exact.
4. **Every caller still gets its own failure.** The interceptor decides who
   redirects, never what a caller sees. A query still shows its error state, and
   a stream still ends `failed` (`liveInvalidation` treats `unauthorized` as fatal).
5. **Other failures never redirect.** A 403 is a visible state through
   `ctx.error()` (#47), not a sign-in. A network error is not a lost session.

### Rejected options

- **A `createClient({ onUnauthorized })` option on the REST client.** It would
  cover one adapter, while the port covers all of them, which is what ADR 0001
  says cross-cutting concerns are for.
- **De-duplicating only within a time window.** A window is either too short,
  missing a slow call, or too long, swallowing the next real expiry. A latch
  released by evidence has no tuning knob.
- **Releasing on any success.** A late success from before the 401 would re-arm
  it, and the next 401 of the same lost session would redirect a second time. A
  test measures this case.

## 3. Consequences

- **Additive:** one export, `onUnauthorized`. `@dxjs/transport` grows by 130 B
  gzip (measured: 5816 → 5946 B of a 6144 B budget, 97 %).
- **One latch per interceptor instance:** an app that builds two transports and
  wants one redirect shares the same interceptor value between them.
- **Not in scope:**
  - Refreshing the token silently. An app can do it in an interceptor placed
    inside this one, so this one only sees the 401s the refresh could not fix.
  - The `returnTo` encoding. The handler owns it.
