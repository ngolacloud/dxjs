// @dxjs/transport/adapters — protocol adapters for the Transport port (ADR 0001).
//
// Each adapter wraps an existing client (or an in-process handler map) behind the
// same `Transport` interface, so the app code and resource/query/forms are
// identical regardless of protocol. Adapters are opt-in and tree-shakeable.

import { createClient, isTrustedOrigin, withQuery, type ClientOptions, type RequestOptions } from "./rest.ts";
import { createConnectClient, type ConnectOptions } from "./connect.ts";
import {
  type Transport,
  type TransportCaps,
  type MethodDescriptor,
  type CallCtx,
  type AuthToken,
  transportError,
  resolveAuth,
  parseJson,
  STREAM_ONLY,
  streamOnly,
} from "./port.ts";
import { isTransportFailure, isTransient } from "./errors.ts";
import { eventStream, type EventStreamOptions } from "./event-stream.ts";

/** The method's path: literal, computed from the request, or `/service/method`. */
function pathOf(m: MethodDescriptor, http: HttpWire, req: unknown): string {
  return typeof http.path === "function" ? http.path(req) : (http.path ?? `/${m.service}/${m.method}`);
}

/** What the method sends in the query string: what `http.query` picks, else the request. */
function queryOf(http: HttpWire, req: unknown): RequestOptions["query"] {
  const q = typeof http.query === "function" ? http.query(req) : req;
  return (typeof q === "object" && q ? q : undefined) as RequestOptions["query"];
}

const NO_STREAM: TransportCaps = { serverStream: false, bidi: false, binary: false, inProcess: false };

// --- REST adapter ----------------------------------------------------------
/** HTTP mapping hints carried on a descriptor's `wire.http`. */
export interface HttpWire {
  method?: string;
  /** Literal path, or a function of the request (for path params). */
  path?: string | ((req: unknown) => string);
  /** For GET/HEAD/DELETE: send the request object as the query string. A function
   *  picks what goes in the query, for any verb. */
  query?: boolean | ((req: unknown) => Record<string, unknown>);
  /** What goes in the body, for a verb that has one. Default: the whole request. */
  body?: (req: unknown) => unknown;
}

/** An adapter over the typed REST client. Reads `method.wire.http` to map a
 *  descriptor to an HTTP call; `ctx` carries signal/auth/trace/idempotency. */
export function restAdapter(options: ClientOptions = {}): Transport {
  const client = createClient(options);
  return {
    caps: NO_STREAM,
    unary<Req, Res>(m: MethodDescriptor<Req, Res>, req: Req, ctx: CallCtx = {}): Promise<Res> {
      const http = (m.wire?.http ?? {}) as HttpWire;
      const verb = (http.method ?? (m.idempotent ? "GET" : "POST")).toUpperCase();
      const path = pathOf(m, http, req);
      const headers: Record<string, string> = { ...(ctx.meta ?? {}) };
      if (ctx.traceId) headers["traceparent"] = ctx.traceId;
      if (ctx.idempotencyKey) headers["idempotency-key"] = ctx.idempotencyKey;
      const sendBody = !/^(GET|HEAD|DELETE)$/.test(verb);
      const ro: RequestOptions = { signal: ctx.signal, headers, idempotent: m.idempotent, timeout: ctx.timeoutMs, auth: resolveAuth(ctx.auth), onResponse: ctx.onResponse };
      if (typeof http.query === "function" || (http.query && !sendBody)) ro.query = queryOf(http, req);
      return client.request<Res>(verb, path, sendBody ? (http.body ? http.body(req) : req) : undefined, ro);
    },
    serverStream(): AsyncIterable<never> {
      throw transportError("unimplemented", "restAdapter has no serverStream; use SSE/WS for real-time");
    },
  };
}

// --- Connect (gRPC-web) adapter --------------------------------------------
/** An adapter over the Connect unary (JSON) client. */
export function connectAdapter(options: ConnectOptions = {}): Transport {
  const client = createConnectClient(options);
  return {
    caps: NO_STREAM,
    unary<Req, Res>(m: MethodDescriptor<Req, Res>, req: Req, ctx: CallCtx = {}): Promise<Res> {
      // The client cannot know whether the call is safe to replay; the descriptor
      // does. Refine `retryable` here (ADR 0017).
      return client.unary<Req, Res>(m.service, m.method, req, { signal: ctx.signal }).catch((e: unknown) => {
        if (isTransportFailure(e)) e.retryable = !!m.idempotent && isTransient(e.kind);
        throw e;
      });
    },
    serverStream(): AsyncIterable<never> {
      throw transportError("unimplemented", "connectAdapter is unary-only for now");
    },
  };
}

// --- In-memory / in-process adapter ----------------------------------------
/** A handler returns a value (unary) or an async iterable (serverStream). */
export type Handler<Req = unknown, Res = unknown> = (
  req: Req,
  ctx: CallCtx,
) => Res | Promise<Res> | AsyncIterable<Res>;

export interface InMemoryOptions {
  /** Keyed by `MethodDescriptor.id`. */
  handlers: Record<string, Handler>;
  caps?: Partial<TransportCaps>;
}

// --- SSE adapter (server-streaming over text/event-stream) -----------------
export interface SseAdapterOptions extends EventStreamOptions {
  baseUrl?: string;
  auth?: AuthToken;
}

/** An adapter whose `serverStream` reads a `text/event-stream` response and yields
 *  each event's JSON `data`. Stream-only (compose with restAdapter for unary); the
 *  native stream that lets `liveSignal` prefer SSE over polling. CSP-safe: plain
 *  fetch streaming, no eval, no EventSource needed (so custom headers/auth work).
 *  With `reconnect:true` it recovers from drops, 5xx, 408 and 429, resuming from the
 *  last `id:`. Any other refusal (401, 403, 404, 410…) ends the stream with an error
 *  that carries `status`, `body` and `problem` (ADR 0029). */
export function sseAdapter(options: SseAdapterOptions = {}): Transport {
  const base = options.baseUrl ?? "";
  return {
    caps: STREAM_ONLY,
    unary: streamOnly("sseAdapter"),
    async *serverStream<Req, Res>(m: MethodDescriptor<Req, Res>, req: Req, ctx: CallCtx = {}): AsyncIterable<Res> {
      const http = (m.wire?.http ?? {}) as HttpWire;
      const path = withQuery(pathOf(m, http, req), queryOf(http, req));
      const headers: Record<string, string> = { ...(ctx.meta ?? {}) };
      const token = resolveAuth(ctx.auth ?? options.auth);
      // Only on the trusted origin: an absolute path elsewhere gets no bearer (F15).
      if (token && isTrustedOrigin(base, base + path)) headers["authorization"] = "Bearer " + token;
      if (ctx.traceId) headers["traceparent"] = ctx.traceId;
      // A non-JSON event is yielded as the raw string.
      for await (const e of eventStream(base + path, () => headers, options, ctx)) yield parseJson(e.data, e.data) as Res;
    },
  };
}

/** Compose two transports: `unary` from one adapter, `serverStream` from another
 *  (e.g. REST for calls + SSE for live). */
export function composeTransport(unaryT: Transport, streamT: Transport): Transport {
  return {
    caps: { ...unaryT.caps, serverStream: streamT.caps.serverStream, bidi: streamT.caps.bidi },
    unary: (m, req, ctx) => unaryT.unary(m, req, ctx),
    serverStream: (m, req, ctx) => streamT.serverStream(m, req, ctx),
  };
}

// --- Embedded (in-process host-dispatch) adapter ---------------------------
export interface EmbeddedOptions {
  /** The host's dispatcher (e.g. Seiva's): routes EVERY call to the real handler,
   *  in-process or over a local socket — no network, no public surface. */
  invoke: (m: MethodDescriptor, req: unknown, ctx: CallCtx) => unknown | Promise<unknown> | AsyncIterable<unknown>;
  caps?: Partial<TransportCaps>;
}

/** The embedded adapter: when dxjs runs inside/next to the backend (SSR, co-located,
 *  served by the binary), it delegates every call to the host's `invoke` — fast (no
 *  HTTP round-trip) and secure (no network exposure). The same app runs over this or
 *  over restAdapter/connectAdapter; only the bootstrap swaps. */
export function embeddedAdapter(o: EmbeddedOptions): Transport {
  return {
    caps: { serverStream: true, bidi: false, binary: true, inProcess: true, ...o.caps },
    async unary<Req, Res>(m: MethodDescriptor<Req, Res>, req: Req, ctx: CallCtx = {}): Promise<Res> {
      return (await o.invoke(m, req, ctx)) as Res;
    },
    async *serverStream<Req, Res>(m: MethodDescriptor<Req, Res>, req: Req, ctx: CallCtx = {}): AsyncIterable<Res> {
      yield* (await o.invoke(m, req, ctx)) as AsyncIterable<Res>;
    },
  };
}

/** An in-process adapter: dispatches to a local handler map, no network. It is the
 *  test double for the port AND a simple embedded variant (the handler map instead
 *  of a host dispatcher). */
export function inMemoryAdapter(o: InMemoryOptions): Transport {
  return embeddedAdapter({
    caps: o.caps,
    invoke(m, req, ctx) {
      const h = o.handlers[m.id];
      if (!h) throw transportError("unimplemented", `no in-memory handler for "${m.id}"`);
      return h(req, ctx);
    },
  });
}
