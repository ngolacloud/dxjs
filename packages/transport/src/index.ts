// @dxjs/transport — REST, reactive resources, multiplexed SSE, Connect (gRPC).
// See ../../../DESIGN.md (§7).

export { createClient } from "./rest.ts";
export type { Client, ClientOptions, RequestOptions, HttpError } from "./rest.ts";

export { resource } from "./resource.ts";
export type { Resource, ResourceOptions } from "./resource.ts";

export { createLiveSource } from "./sse.ts";
export type { LiveSource, LiveSourceConfig, TopicOptions } from "./sse.ts";

export { createConnectClient } from "./connect.ts";
export type { ConnectClient, ConnectOptions, ConnectCallOptions, ConnectError } from "./connect.ts";

// ADR 0001 — the protocol-neutral transport port + adapters.
export { method, withInterceptors, createRpcClient, fromMethod, transportError } from "./port.ts";
export type {
  Transport, MethodDescriptor, MethodKind, CallCtx, TransportCaps, AuthToken,
  Interceptor, RpcClient, TransportError, ResponseInfo,
} from "./port.ts";
export { restAdapter, connectAdapter, inMemoryAdapter, embeddedAdapter, sseAdapter, composeTransport } from "./adapters.ts";
export type { HttpWire, Handler, InMemoryOptions, EmbeddedOptions, SseAdapterOptions } from "./adapters.ts";
export { wsAdapter } from "./ws.ts";
// ADR 0024 — a 401 sends the user to sign in once (S-03).
export { onUnauthorized } from "./unauthorized.ts";
export type { WsAdapterOptions } from "./ws.ts";

export { liveSignal } from "./live.ts";
// ADR 0025 — the one connection state of every live primitive.
export type { LiveStatus } from "@dxjs/core";
export type { LiveSignal, LiveOptions } from "./live.ts";

// ADR 0017 — one failure model across every adapter.
export {
  isTransportFailure,
  isTransient,
  kindFromStatus,
  kindFromGrpc,
  kindFromConnect,
  parseRetryAfter,
  problemOf,
  correlation,
  tagFailure,
} from "./errors.ts";
export type { TransportFailure, FailureKind, ProblemDetails } from "./errors.ts";
export { retryDelayMs } from "./retry.ts";
