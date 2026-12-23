# ADR 0027 — Router: async guards

> **Status:** ACCEPTED (owner, 2026-12-23). Built and merged before the decision.
> **Date:** 2026-12-16
> **Upstream context:** Gate zero item RT-02 ("async guards and resolvers; loaders
> after the guards"). Builds on ADR 0021 (guards before loaders) and RT-03
> (`ctx.signal`, PR #58).

---

## 1. Context

A `Guard` returned `boolean | string`. A check that needs the network, such as
"is the session still valid?" or "may this user open this project?", could not be
a guard. An app had to let the route land and check inside the page, which
flashes the protected screen, or keep its own copy of the answer.

## 2. What other routers document

Read on 2026-12-16 from the official documentation:

- **Vue Router, navigation guards:** "Guards may be resolved asynchronously, and
  the navigation is considered pending before all hooks have been resolved."
  Returning `false` means "cancel the current navigation". Throwing an `Error`
  "will also cancel the navigation and call any callback registered via
  `router.onError()`".
- **Vue Router, navigation failures:** `cancelled` means "A new navigation took
  place before the current navigation could finish". The page's example is
  "`router.push` was called while waiting inside of a navigation guard".
- **TanStack Router, authenticated routes:** the examples use
  `beforeLoad: async ({ location }) => {` with `await verifySession()`. The page
  also says: "A route guard is not a data authorization boundary."

## 3. Decision

1. `Guard` may return `boolean | string | Promise<boolean | string>`.
   Synchronous guards are unchanged and still land synchronously.
2. **The screen that was there stays** until every guard has answered.
   `router.pending()` is true meanwhile, so the app can show progress.
3. **Root to leaf, one at a time.** A child's guard is asked only after its
   parent's async guard said yes. The loaders still start only after the last
   guard said yes (ADR 0021).
4. **A newer navigation wins.** That includes `navigate`, back/forward and
   `dispose()`. A verdict of an older navigation arriving later changes nothing:
   no landing, no fallback, no error. The `ctx.signal` of the levels that never
   landed is aborted, so the check can stop its own request.
5. **A guard that rejects blocks the navigation (fail closed).** The rejection
   becomes `router.error()`. A guard is UX, so failing closed shows the fallback
   instead of the protected screen. The server still authorizes every request.
6. **The same rules hold for a blocked or redirected navigation as today.**
   `false` goes to the fallback. A path redirects, counted against the
   redirect-loop limit.

## 4. Consequences

- **Type change.** Code that *calls* a guard and reads the result as
  `boolean | string` no longer compiles, because the result may be a promise.
  The router is the only caller in this repository. Code that *writes* guards is
  unaffected. `Router` gains `pending`, which only matters to code that
  implements the interface itself.
- **The address bar changes first.** As with a synchronous guard today, the URL
  is the destination's while the guard thinks. Vue Router puts the URL back on a
  `false`. Here, a blocked navigation goes to the fallback, as before.
- **`navigate()` no longer means "landed" when a guard is async.** Read
  `pending()` or `current()`.
