# ADR 0021 — Router: guards run before loaders

> **Status:** ACCEPTED — the owner's decision on question E10, 2026-12-16
> **Date:** 2026-12-16
> **Upstream context:** Reversa finding F12 and question E10; Gate zero item S-03.
> Builds on the router changes in PR #47 (redirect-loop limit, `ctx.error()`).

---

## 1. Context

The router built the matched chain and, **while building it**, ran every route's
`loader`. Only then did it ask the guards (F12). A route a guard blocked or
redirected had already sent its data request. That meant network noise, side
effects, and a 403 in the server log for a navigation that never happened. It also
made a client-side "401 → redirect once" rule impossible to state, because the
loader of a protected route had already been called.

## 2. What other routers document

Read on 2026-12-16 from each project's official documentation:

- **TanStack Router.** `beforeLoad` runs serially, parent before child, and then
  the loaders run in parallel. If `beforeLoad` throws, "none of its children will
  attempt to load". `beforeLoad` "is a great place to check if a user is
  authenticated".
- **React Router.** Middleware runs from parent to child before the loaders. If
  it throws before `next()`, "we haven't called any loaders yet". Matched
  loaders run in parallel.
- **Vue Router.** In the navigation resolution flow, `beforeEach` and
  `beforeEnter` come before `beforeRouteEnter` / `beforeResolve`, which is where
  data is fetched.
- **Angular.** The pages read do not state the order between guards and
  resolvers. Resolvers run sequentially from parent to child.

All of them say a client guard is not authorization. In TanStack Router's words:
"A route guard is not a data authorization boundary". The server authorizes, and
this ADR does not change that (the router's own header says so already).

## 3. Decision

1. A navigation evaluates the guards of the matched chain **root to leaf**. The
   first that returns `false` or a path wins, as before.
2. Only when **every** guard has let it through are the loaders started, all
   together, root first. A blocked or redirected route calls no loader. On a
   redirect, only the destination's loaders run.
3. A synchronous loader still sets `ctx.data()` before the page mounts.

## 4. Consequences

- **Behaviour change.** A guard can no longer read `ctx.data()`, because the
  loader has not run yet. No guard in this repository did. A guard that needs data
  should get it from where the app keeps session state, not from the route's own
  loader.
- **The "401 → one redirect" rule can now be written** on top of this. It is not
  part of this ADR.
- Loaders still re-run on every navigation of their level, as before.
