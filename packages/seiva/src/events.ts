// @dxjs/seiva/events — turn Seiva command-bus events (consumed over the port's
// serverStream) into @dxjs/query invalidation, so the UI stays consistent with the
// backend without polling. Owner-tied: the subscription aborts on dispose.
//
// A dead stream is not silence (F91, ADR 0018). The handle exposes `status` and
// `error`; a stream that fails or ends is reopened with exponential backoff; and
// because events sent while it was down are lost (there is no replay here), every
// reopening revalidates the keys this stream has governed — stale data is
// refetched, not trusted. A failure that a retry cannot fix (unauthorized,
// forbidden, not found, a malformed request) stops at `failed` instead of looping.

import { signal, onCleanup, type Accessor, type LiveStatus } from "@dxjs/core";
import { type Transport, type MethodDescriptor, type CallCtx, isTransportFailure, retryDelayMs } from "@dxjs/transport";
import { keyOf, type QueryClient, type QueryKey } from "@dxjs/query";

/** A minimal Seiva domain event shape. Extra fields are allowed. */
export interface SeivaEvent {
  type: string;
  resource?: string;
  id?: string | number;
  [k: string]: unknown;
}

// Where the subscription is: the one connection state of every live primitive
// (ADR 0025), defined in core. The port has no "opened" signal, so here
// `connected` means an event has arrived since the stream was (re)opened;
// `reconnecting` means the data may be stale until the reopening's revalidation lands.
export type { LiveStatus };

export interface LiveInvalidationHandle {
  stop(): void;
  /** Reactive status of the subscription. */
  status: Accessor<LiveStatus>;
  /** The last failure (cleared when an event arrives again). */
  error: Accessor<unknown>;
}

export interface LiveInvalidationOptions<Req> {
  /** Request sent to open the event stream (default {}). */
  req?: Req;
  ctx?: CallCtx;
  /** Reopen after a failure or an end; `false` to stay down. Defaults: unlimited
   *  attempts, 1 s base backoff doubling up to 30 s, with full jitter. */
  reconnect?: false | { retries?: number; backoff?: number; maxBackoff?: number };
  /** Also revalidate these keys on every reopening, besides the ones the stream
   *  has produced so far. */
  resyncKeys?: QueryKey[];
  /** Called on every failure, before deciding whether to reconnect. */
  onError?: (error: unknown) => void;
}

// Failures the same request will hit again: reconnecting would only loop.
const FATAL = new Set(["unauthorized", "forbidden", "not-found", "validation", "protocol", "precondition"]);

/** Subscribe to `eventsMethod` (a server stream of events) and invalidate the query
 *  keys that `toKeys` returns for each event. Returns a handle with `stop`,
 *  `status` and `error`; it also stops on owner dispose (outside an owner, only
 *  `stop()` does — F92). */
export function liveInvalidation<E = SeivaEvent, Req = unknown>(
  transport: Transport,
  eventsMethod: MethodDescriptor<Req, E>,
  client: QueryClient,
  toKeys: (event: E) => QueryKey[],
  options: LiveInvalidationOptions<Req> = {},
): LiveInvalidationHandle {
  const controller = new AbortController();
  const status = signal<LiveStatus>("connecting");
  const error = signal<unknown>(undefined);
  const governed = new Map<string, QueryKey>();
  for (const k of options.resyncKeys ?? []) governed.set(keyOf(k), k);
  const rc = options.reconnect === false ? null : { retries: Infinity, backoff: 1000, maxBackoff: 30_000, ...options.reconnect };

  const stop = (): void => {
    controller.abort();
    status.set("closed");
  };

  const sleep = (ms: number): Promise<void> =>
    new Promise((resolve) => {
      const t = setTimeout(resolve, ms);
      controller.signal.addEventListener("abort", () => (clearTimeout(t), resolve()), { once: true });
    });

  void (async () => {
    const ctx: CallCtx = { ...options.ctx, signal: controller.signal };
    for (let attempt = 0; ; ) {
      let failure: unknown;
      try {
        const it = transport.serverStream(eventsMethod, (options.req ?? {}) as Req, ctx)[Symbol.asyncIterator]();
        let next = it.next(); // opens the subscription
        // Reopening after a gap: events sent meanwhile are gone. With the new
        // subscription already requested, refetch what this stream governs.
        if (attempt > 0) for (const k of governed.values()) void client.invalidate(k);
        for (let r = await next; !r.done; r = await next) {
          if (status() !== "connected") {
            status.set("connected");
            error.set(undefined);
            attempt = 0;
          }
          for (const key of toKeys(r.value)) {
            governed.set(keyOf(key), key);
            void client.invalidate(key);
          }
          next = it.next();
        }
        failure = undefined; // the server ended the stream
      } catch (e) {
        failure = e;
      }
      if (controller.signal.aborted) return; // stop()/dispose: the caller's doing
      if (failure !== undefined) {
        error.set(failure);
        options.onError?.(failure);
      }
      const fatal = isTransportFailure(failure) && FATAL.has(failure.kind);
      if (!rc || fatal || attempt >= rc.retries) {
        // Down for good: a clean end we were told not to reopen is `closed`.
        status.set(!rc && failure === undefined ? "closed" : "failed");
        return;
      }
      attempt++;
      status.set("reconnecting");
      await sleep(Math.min(rc.maxBackoff, retryDelayMs(rc.backoff, attempt, true)));
      if (controller.signal.aborted) return;
    }
  })();

  onCleanup(stop);
  return { stop, status, error };
}
