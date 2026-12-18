// @dxjs/transport/live — a reactive live value over the Transport port, with
// capability negotiation (ADR 0001 §5). ONE API: if the transport advertises a
// native server stream (gRPC-stream, SSE, embedded) it consumes it; otherwise it
// degrades to polling the unary call. The signal is owner-tied — the stream is
// aborted / the poll cleared on unmount — and re-subscribes when a reactive `req`
// changes.

import { signal, effect, onCleanup, untrack, type Accessor, type LiveStatus } from "@dxjs/core";
import type { Transport, MethodDescriptor, CallCtx } from "./port.ts";

export interface LiveSignal<Res> extends Accessor<Res | undefined> {
  /** Last error, if the stream/poll failed. */
  error: Accessor<unknown>;
  /** Connection state (ADR 0025). A stream is `connected` from its first item and
   *  ends `closed` or `failed`; polling is `reconnecting` after a failed poll and
   *  `connected` after a good one. `stop()` makes it `closed`. */
  status: Accessor<LiveStatus>;
  /** Stop the subscription (also runs automatically on owner dispose). */
  stop(): void;
}

export interface LiveOptions<Res> {
  initial?: Res;
  /** Poll interval (ms) used only when the transport has no native stream. Default 2000. */
  pollMs?: number;
  ctx?: CallCtx;
}

/** Subscribe to a method as a reactive signal. Native `serverStream` when the
 *  transport supports it; otherwise poll `unary` every `pollMs`. Pass an accessor
 *  for `req` to re-subscribe when a dependency changes. */
export function liveSignal<Req, Res>(
  transport: Transport,
  m: MethodDescriptor<Req, Res>,
  req: Req | (() => Req),
  opts: LiveOptions<Res> = {},
): LiveSignal<Res> {
  const value = signal<Res | undefined>(opts.initial);
  const error = signal<unknown>(undefined);
  const status = signal<LiveStatus>("connecting");
  const set = (s: LiveStatus): void => {
    untrack(() => status.set(s));
  };
  const readReq = (): Req => (typeof req === "function" ? (req as () => Req)() : req);

  let controller: AbortController | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;
  let gen = 0;

  // Tear the current subscription down; `stop()` also reports `closed`, while a
  // restart goes straight to `connecting` (no `closed` flash between requests).
  const halt = (): void => {
    gen++;
    if (controller) {
      controller.abort();
      controller = null;
    }
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const stop = (): void => {
    halt();
    set("closed");
  };

  const start = (): void => {
    halt();
    const my = gen; // halt() just bumped gen; a later halt() invalidates this run
    set("connecting");
    controller = new AbortController();
    const r = readReq();

    if (transport.caps.serverStream) {
      const ctx: CallCtx = { ...opts.ctx, signal: controller.signal };
      void (async () => {
        try {
          for await (const v of transport.serverStream(m, r, ctx)) {
            if (my !== gen) return;
            set("connected");
            untrack(() => value.set(v));
          }
          if (my === gen) set("closed"); // the server ended the stream
        } catch (e) {
          if (my === gen && !controller?.signal.aborted) {
            untrack(() => error.set(e));
            set("failed");
          }
        }
      })();
    } else {
      const poll = async (): Promise<void> => {
        try {
          const v = await transport.unary(m, r, { ...opts.ctx });
          if (my === gen) {
            set("connected");
            untrack(() => value.set(v));
          }
        } catch (e) {
          if (my === gen) {
            untrack(() => error.set(e));
            set("reconnecting"); // the next poll is the retry
          }
        }
      };
      void poll();
      timer = setInterval(() => void poll(), opts.pollMs ?? 2000);
    }
  };

  // Re-subscribe when a signal read by `req` changes; start() runs untracked so the
  // subscription internals don't become dependencies.
  effect(() => {
    readReq();
    untrack(start);
  });
  onCleanup(stop);

  const acc = (() => value()) as LiveSignal<Res>;
  acc.error = () => error();
  acc.status = () => status();
  acc.stop = stop;
  return acc;
}
