// @dxjs/transport/ws — WebSocket adapter for the Transport port (ADR 0001).
//
// A server-streaming adapter: it opens a WebSocket, sends the request as JSON on
// open so the server can scope the subscription, then yields each incoming
// message as parsed JSON (falling back to the raw string). It is stream-only —
// compose it with restAdapter for unary. CSP-safe: no eval, no innerHTML, plain
// WebSocket events bridged to an async generator.
//
// It does NOT advertise `bidi`: the port has no bidirectional operation, and an
// adapter must not claim a capability nobody can call (ADR 0018). Messages wait in
// a bounded queue; a consumer that falls further behind than `maxQueue` gets an
// `overflow` error instead of unbounded memory or silently dropped messages. A
// close the server did not mean as an end (any code but 1000/1005) is an error.

import {
  type Transport,
  type MethodDescriptor,
  type CallCtx,
  type AuthToken,
  transportError,
  resolveAuth,
  parseJson,
  STREAM_ONLY,
  lacks,
} from "./port.ts";
import type { FailureKind } from "./errors.ts";
import { withQuery } from "./rest.ts";

export interface WsAdapterOptions {
  /** ws:// or wss:// base URL. */
  url: string;
  /** Sub-protocols to request on the handshake. */
  protocols?: string | string[];
  /** Injectable WebSocket constructor for tests (defaults to the global). */
  WebSocket?: typeof WebSocket;
  /** Credential for the subscription. Browsers cannot set an `Authorization`
   *  header on a WebSocket handshake, so the adapter sends an authentication
   *  frame `{ type: "authorization", authorization: "Bearer <token>" }` as the
   *  FIRST message on open, before the request frame. The server MUST authenticate
   *  that frame and emit nothing until it validates — a configured credential is
   *  always transmitted, never silently dropped (M9). */
  auth?: AuthToken;
  /** A short-lived, single-use ticket for this connection, fetched over a channel
   *  that is already authenticated (typically `POST /ws-ticket` through the REST
   *  client, which carries the session). It is asked for on EVERY connection, put
   *  in the handshake URL as `?<ticketParam>=…`, and lets the server refuse at the
   *  upgrade, before any frame. The long-lived token then never travels on the
   *  socket nor in a URL. A rejection fails the stream with the ticket channel's
   *  own error (a 401 stays `unauthorized`). Not combinable with `auth`. (R-05) */
  ticket?: (ctx: { signal?: AbortSignal }) => Promise<string>;
  /** Where the ticket goes. `"url"` (default) lets the server refuse at the upgrade,
   *  but a URL ends up in access logs and proxies. `"message"` keeps it out of the
   *  URL: the FIRST frame is `{ type: "ticket", ticket }`, and the server must send
   *  nothing until it accepts it. (#97, ADR 0030) */
  ticketIn?: "url" | "message";
  /** Query parameter that carries the ticket. Default "ticket". */
  ticketParam?: string;
  /** Messages buffered for a consumer that has not read them yet. Past this the
   *  stream fails with an `overflow` TransportError — never a silent drop.
   *  Default 1000. */
  maxQueue?: number;
}

/** A close code that is not an ordinary end, as a failure kind. */
export function closeKind(code: number): FailureKind {
  if (code === 1008) return "forbidden"; // policy violation (e.g. auth rejected)
  if (code === 1011) return "server";
  if (code === 1001 || code === 1012 || code === 1013) return "unavailable";
  return "network"; // 1006 abnormal closure and the rest
}

/** An adapter whose `serverStream` opens a WebSocket, sends the request as JSON on
 *  open, then yields each incoming message parsed as JSON (raw string on parse
 *  failure). The stream ends when the socket closes, throws on a socket error, and
 *  closes the socket + ends when `ctx.signal` aborts. */
export function wsAdapter(options: WsAdapterOptions): Transport {
  if (options.ticket && options.auth) {
    // Sending the long-lived token on the socket would undo what the ticket is for.
    throw transportError("invalid_argument", "wsAdapter: configure either `ticket` or `auth`, not both", "validation");
  }
  return {
    caps: STREAM_ONLY,
    unary: lacks("wsAdapter is stream-only; compose with restAdapter for unary"),
    async *serverStream<Req, Res>(_m: MethodDescriptor<Req, Res>, req: Req, ctx: CallCtx = {}): AsyncIterable<Res> {
      const WS = options.WebSocket ?? WebSocket;
      let url = options.url;
      let ticket: string | undefined;
      if (options.ticket) {
        try {
          ticket = await options.ticket({ signal: ctx.signal });
        } catch (err) {
          if (ctx.signal?.aborted) return; // the caller left: a clean end, as below
          throw err;
        }
        if (ctx.signal?.aborted) return;
        if (typeof ticket !== "string" || !ticket) {
          throw transportError("unauthenticated", "wsAdapter: the ticket request returned no ticket", "unauthorized");
        }
        if (options.ticketIn !== "message") {
          url = withQuery(url, { [options.ticketParam ?? "ticket"]: ticket });
          ticket = undefined;
        }
      }
      const ws = new WS(url, options.protocols);
      const maxQueue = options.maxQueue ?? 1000;

      // Bridge the event-based socket to the generator: a FIFO queue of messages
      // plus a single pending resolver that the event handlers wake.
      const queue: unknown[] = [];
      let resolve: (() => void) | undefined;
      let closed = false;
      let error: unknown;

      const shut = (): void => {
        try {
          ws.close();
        } catch {
          /* already closing/closed */
        }
      };
      // The stream is over: what is queued is still delivered, then `why` is thrown.
      const end = (why?: unknown): void => {
        error ??= why;
        closed = true;
        resolve?.();
      };

      ws.onopen = (): void => {
        // Authenticate FIRST (before the request): a configured credential must be
        // transmitted, not ignored (M9). The server validates this frame before
        // honouring the subscription request that follows.
        if (ticket) ws.send(JSON.stringify({ type: "ticket", ticket }));
        const token = resolveAuth(options.auth);
        if (token) ws.send(JSON.stringify({ type: "authorization", authorization: "Bearer " + token }));
        // Send the request so the server can scope the subscription.
        ws.send(JSON.stringify(req));
      };
      ws.onmessage = (ev: MessageEvent): void => {
        const data = (ev as { data: string }).data;
        const parsed = parseJson(data, data); // a non-JSON frame: the raw payload
        if (closed) return;
        if (queue.length >= maxQueue) {
          end(transportError("overflow", `WebSocket consumer fell ${maxQueue} messages behind`, "overflow"));
          shut();
        } else {
          queue.push(parsed);
          resolve?.();
        }
      };
      ws.onclose = (ev?: { code?: number; reason?: string }): void => {
        const code = ev?.code;
        // 1000 is a normal end and 1005 carries no status at all; our own abort is
        // not the server's doing. Anything else ended the stream under the reader.
        const bad = !ctx.signal?.aborted && typeof code === "number" && code !== 1000 && code !== 1005;
        end(bad ? transportError("stream", `WebSocket closed: ${code}${ev?.reason ? " " + ev.reason : ""}`, closeKind(code)) : undefined);
      };
      ws.onerror = (): void => end(transportError("stream", "WebSocket error", "network"));

      const onAbort = (): void => {
        end();
        shut();
      };
      if (ctx.signal) {
        if (ctx.signal.aborted) onAbort();
        else ctx.signal.addEventListener("abort", onAbort, { once: true });
      }

      try {
        while (!closed || queue.length) {
          if (queue.length) {
            yield queue.shift() as Res;
          } else {
            await new Promise<void>((r) => {
              resolve = r;
            });
          }
        }
        if (error) throw error;
      } finally {
        ctx.signal?.removeEventListener("abort", onAbort);
        shut();
      }
    },
  };
}
