// @dxjs/transport/event-stream — a `text/event-stream` read with fetch: frames,
// reconnection, resume, and the difference between an outage and a refusal (#90,
// ADR 0029). Shared by `sseAdapter` and `createFetchLiveSource`.
//
// An outage (the network, a 5xx, a 408, a 429) is waited out with `reconnect`. A
// refusal (any other status) is an answer: asking again cannot change it, so it ends
// the stream with an error that carries `status`, `body` and `problem`.

import { type CallCtx, transportError } from "./port.ts";
import { isTransient, kindFromStatus } from "./errors.ts";
import { fromResponse } from "./rest.ts";
import { backoffDelay } from "./retry.ts";

export interface EventStreamOptions {
  fetch?: typeof fetch;
  /** Reconnect when the stream ends/errors, resuming with Last-Event-ID. Default false. */
  reconnect?: boolean;
  /** Base reconnect delay (ms); grows per attempt (capped by `maxRetryMs`). A server
   *  `retry:` line is honoured but clamped to [`minRetryMs`, `maxRetryMs`]. Default 1000. */
  retryMs?: number;
  /** Floor for every reconnect wait (ms). Guarantees the client never hot-loops even
   *  if the server sends `retry:0`. Default 250. */
  minRetryMs?: number;
  /** Ceiling for every reconnect wait (ms), after backoff and any server `retry:`.
   *  Default 30000. */
  maxRetryMs?: number;
  /** Max bytes buffered while waiting for a frame boundary (`\n\n`). A server that
   *  streams without ever closing a frame would otherwise grow this unbounded (M7);
   *  exceeding it aborts the stream. Default 1 MiB. Set 0 to disable. */
  maxBufferBytes?: number;
}

/** One event of the stream that carries data. */
export interface StreamEvent {
  /** The `event:` name; "message" when the server gave none. */
  type: string;
  data: string;
}

/** What the caller of the stream follows besides its events. */
export interface EventStreamCtx extends Pick<CallCtx, "signal" | "lastEventId" | "onEventId"> {
  /** `true` when a connection opens, `false` when one is lost and will be retried. */
  onLink?: (up: boolean) => void;
}

/** Read `url` as an event stream. `headers` is asked for on every connection. Ends
 *  when the server ends it (without `reconnect`) or `ctx.signal` aborts. */
export async function* eventStream(
  url: string,
  headers: () => Record<string, string>,
  options: EventStreamOptions,
  ctx: EventStreamCtx,
): AsyncGenerator<StreamEvent, void> {
  const f = options.fetch ?? fetch;
  const minRetryMs = options.minRetryMs ?? 250;
  const maxRetryMs = Math.max(minRetryMs, options.maxRetryMs ?? 30000);
  const clampRetry = (ms: number): number => Math.min(Math.max(ms, minRetryMs), maxRetryMs);
  let retryMs = clampRetry(options.retryMs ?? 1000);
  const maxBufferBytes = options.maxBufferBytes ?? 1_048_576;
  const dec = new TextDecoder();
  let lastId = ctx.lastEventId;
  let attempt = 0;
  // No next connection: without `reconnect`, or once the server has said no to a
  // question that asking again cannot change.
  let final = !options.reconnect;

  for (;;) {
    if (ctx.signal?.aborted) return;
    let floor = 0; // the server's Retry-After
    try {
      const h: Record<string, string> = { accept: "text/event-stream", ...headers() };
      if (lastId !== undefined) h["last-event-id"] = lastId; // resume
      const res = await f(url, { headers: h, signal: ctx.signal });
      if (!res.ok || !res.body) {
        const err = transportError("stream", `SSE request failed (${res.status})`, "protocol");
        final ||= !isTransient(kindFromStatus(res.status));
        // The body of an answer nobody will see is not waited for. One that is cut
        // short still leaves the status.
        if (!final) res.body?.cancel().catch(() => {});
        if (!res.ok) fromResponse(err, res, final ? await res.text().catch(() => "") : "", true);
        floor = err.retryAfterMs ?? 0;
        throw err;
      }
      attempt = 0; // a good connection resets backoff
      ctx.onLink?.(true);
      const reader = res.body.getReader();
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf = (buf + dec.decode(value, { stream: true })).replace(/\r\n/g, "\n");
          let idx: number;
          while ((idx = buf.indexOf("\n\n")) >= 0) {
            const frame = buf.slice(0, idx);
            buf = buf.slice(idx + 2);
            let type = "message";
            let data: string | undefined;
            for (const line of frame.split("\n")) {
              const [, name, v = ""] = /^(\w+): ?(.*)/s.exec(line) ?? [];
              if (name === "data") data = data === undefined ? v : data + "\n" + v;
              else if (name === "id") {
                lastId = v;
                ctx.onEventId?.(v);
              } else if (name === "event") type = v || type;
              else if (name === "retry") {
                const r = parseInt(v, 10);
                // Honour the server hint but clamp it: a `retry:0` (or a huge value)
                // must not turn into a hot reconnect loop or an unbounded stall (M6).
                if (Number.isFinite(r)) retryMs = clampRetry(r);
              }
            }
            if (data !== undefined) yield { type, data };
          }
          // After draining every complete frame, what remains is an unterminated
          // frame. Bound it so a server that never closes a frame can't exhaust
          // client memory (M7).
          if (maxBufferBytes > 0 && buf.length > maxBufferBytes) {
            throw transportError("stream", `SSE frame exceeded ${maxBufferBytes} bytes without a boundary`);
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch (e) {
      if (ctx.signal?.aborted) return;
      if (final) throw e;
      // fall through to backoff + reconnect
    }
    if (final || ctx.signal?.aborted) return;
    ctx.onLink?.(false);
    // Exponential backoff, capped at maxRetryMs, with a floor and "full jitter"
    // (decorrelates reconnecting clients). minRetryMs guarantees a non-zero wait. An
    // abort ends the wait at once, without throwing to the consumer.
    const delay = minRetryMs + Math.random() * (clampRetry(retryMs * 2 ** attempt++) - minRetryMs);
    await backoffDelay(0, 1, ctx.signal, false, Math.max(delay, 0, Math.min(floor, maxRetryMs)));
  }
}
