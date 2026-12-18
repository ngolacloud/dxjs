// S-03 (ADR 0024) — a 401 sends the user to sign in ONCE.
//
// When a session expires, every call in flight comes back 401 together: the
// screen's queries, a stream, a prefetch. Handling the 401 in each caller sends
// the user to the sign-in page as many times, and the sign-in page's own failed
// attempt sends them again. This interceptor calls `handler` on the FIRST
// unauthorized failure and then holds until a call started AFTER it succeeds —
// proof that a new session exists. A call already in flight under the old session
// that succeeds late (a public endpoint, say) proves nothing and does not re-arm it.
//
// Every caller still receives its own failure: the interceptor only decides who
// redirects, never what the caller sees.

import type { Interceptor } from "./port.ts";
import { isTransportFailure, type TransportFailure } from "./errors.ts";

/** Call `handler` once per lost session: on the first failure whose `kind` is
 *  `"unauthorized"` (a 401), then not again until a call started after that
 *  failure succeeds. Typically `handler` navigates to the sign-in route. */
export function onUnauthorized(handler: (failure: TransportFailure) => void): Interceptor {
  let latched = false;
  // Bumped when the latch closes: a call remembers the epoch it started in, and
  // only one started after the latch (same epoch) may open it again.
  let epoch = 0;
  const failed = (e: unknown): void => {
    if (latched || !isTransportFailure(e) || e.kind !== "unauthorized") return;
    latched = true;
    epoch++;
    handler(e);
  };
  const succeeded = (started: number): void => {
    if (latched && started === epoch) latched = false;
  };
  return (next) => ({
    caps: next.caps,
    async unary(m, req, ctx) {
      const started = epoch;
      try {
        const res = await next.unary(m, req, ctx);
        succeeded(started);
        return res;
      } catch (e) {
        failed(e);
        throw e;
      }
    },
    async *serverStream(m, req, ctx) {
      const started = epoch;
      try {
        for await (const item of next.serverStream(m, req, ctx)) {
          succeeded(started); // an item is the server accepting this session
          yield item;
        }
      } catch (e) {
        failed(e);
        throw e;
      }
    },
  });
}
