// @dxjs/transport/errors — one failure model for every adapter (ADR 0017).
//
// Each protocol keeps its own error (`HttpError`, `ConnectError`, `GrpcError`,
// `TransportError`) with the fields it always had; each now also carries the same
// base fields, so code above the port reads one shape whatever the wire was:
//
//   kind        what went wrong, protocol-neutral ("forbidden", "rate-limit", …)
//   retryable   the failure is transient AND replaying this call is known to be
//               safe. A layer that cannot know whether the call was idempotent (a
//               bare Connect client, a gRPC channel) says `false`; the adapter,
//               which sees the descriptor, refines it.
//   requestId   the server's id for THIS request (x-request-id, request_id)
//   traceId     the distributed trace it belongs to — never the same field
//   retryAfterMs the server's Retry-After, parsed
//   status      the HTTP status, when an HTTP response said no — on a stream too
//   body, problem  that response's body, and the same body as an RFC 9457 problem
//               (ADR 0029)
//
// Errors are tagged where they happen, by the code that knows what happened: a
// rejected `fetch()` is the network; a `TypeError` thrown anywhere else is a bug,
// and must not be reported as a connection problem that a retry would fix.

export type FailureKind =
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "not-found"
  | "conflict"
  | "precondition"
  | "rate-limit"
  | "timeout"
  | "unavailable"
  | "server"
  | "network"
  | "aborted"
  | "protocol"
  | "overflow"
  | "unknown";

/** An RFC 9457 problem document (unknown members are extensions). */
export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  [extension: string]: unknown;
}

/** The fields every dxjs transport failure carries, whatever its protocol. */
export interface TransportFailure extends Error {
  kind: FailureKind;
  retryable: boolean;
  requestId?: string;
  traceId?: string;
  retryAfterMs?: number;
  /** The HTTP status, when the failure is an HTTP answer. A call and a stream
   *  carry it alike, so `e.status === 410` reads the same for both (ADR 0029). */
  status?: number;
  /** The body of that answer: parsed JSON, else the text. */
  body?: unknown;
  /** The body, when it is an RFC 9457 problem. */
  problem?: ProblemDetails;
}

/** Kinds that a later attempt may not hit again. Says nothing about whether
 *  replaying is SAFE — that is what `retryable` adds. */
export function isTransient(kind: FailureKind): boolean {
  return kind === "network" || kind === "timeout" || kind === "unavailable" || kind === "server" || kind === "rate-limit";
}

/** Narrow any thrown value to a tagged transport failure. */
export function isTransportFailure(e: unknown): e is TransportFailure {
  return e instanceof Error && typeof (e as TransportFailure).kind === "string" && typeof (e as TransportFailure).retryable === "boolean";
}

/** HTTP status → kind. */
export function kindFromStatus(status: number): FailureKind {
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404 || status === 410) return "not-found";
  if (status === 409) return "conflict";
  if (status === 412 || status === 428) return "precondition";
  if (status === 429) return "rate-limit";
  if (status === 408 || status === 504) return "timeout";
  if (status === 502 || status === 503) return "unavailable";
  if (status >= 500) return "server";
  return status >= 400 ? "protocol" : "unknown";
}

// gRPC status codes 0–16, by number. Connect uses the same codes, spelled.
const GRPC: readonly FailureKind[] = [
  "unknown", // 0 OK — not a failure; never produced for one
  "aborted", // 1 CANCELLED
  "unknown", // 2 UNKNOWN
  "validation", // 3 INVALID_ARGUMENT
  "timeout", // 4 DEADLINE_EXCEEDED
  "not-found", // 5 NOT_FOUND
  "conflict", // 6 ALREADY_EXISTS
  "forbidden", // 7 PERMISSION_DENIED
  "rate-limit", // 8 RESOURCE_EXHAUSTED
  "precondition", // 9 FAILED_PRECONDITION
  "conflict", // 10 ABORTED
  "validation", // 11 OUT_OF_RANGE
  "protocol", // 12 UNIMPLEMENTED
  "server", // 13 INTERNAL
  "unavailable", // 14 UNAVAILABLE
  "server", // 15 DATA_LOSS
  "unauthorized", // 16 UNAUTHENTICATED
];
const CONNECT_NAMES = [
  "canceled", "unknown", "invalid_argument", "deadline_exceeded", "not_found", "already_exists",
  "permission_denied", "resource_exhausted", "failed_precondition", "aborted", "out_of_range",
  "unimplemented", "internal", "unavailable", "data_loss", "unauthenticated",
];

/** gRPC numeric status (as `@dxjs/edge` reports it) → kind. */
export function kindFromGrpc(code: number): FailureKind {
  return GRPC[code] ?? "unknown";
}

/** Connect status code ("permission_denied") → kind. */
export function kindFromConnect(code: string): FailureKind {
  const i = CONNECT_NAMES.indexOf(code);
  return i < 0 ? "unknown" : GRPC[i + 1]!;
}

/** Parse a Retry-After value — delay-seconds or an HTTP-date — into ms (≥ 0). */
export function parseRetryAfter(value: string | null | undefined, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const v = value.trim();
  if (/^\d+$/.test(v)) return Number(v) * 1000;
  const at = Date.parse(v);
  return Number.isNaN(at) ? undefined : Math.max(0, at - now);
}

type Bag = Record<string, unknown>;
const isObj = (v: unknown): v is Bag => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);

/** The body as an RFC 9457 problem, when it is one (by media type, or by shape). */
export function problemOf(body: unknown, contentType?: string | null): ProblemDetails | undefined {
  if (!isObj(body)) return undefined;
  const typed = !!contentType && /^application\/problem\+json\b/i.test(contentType);
  if (typed || ((str(body.type) || str(body.title)) && (typeof body.status === "number" || str(body.detail)))) {
    return body as ProblemDetails;
  }
  return undefined;
}

/** The request id and the trace id, from headers first, then the body. */
export function correlation(headers: Headers | undefined, body: unknown): { requestId?: string; traceId?: string } {
  const h = (n: string): string | undefined => str(headers?.get(n));
  const b = isObj(body) ? body : {};
  return {
    requestId: h("x-request-id") ?? h("request-id") ?? str(b.request_id) ?? str(b.requestId),
    traceId: h("traceresponse") ?? h("x-trace-id") ?? str(b.trace_id) ?? str(b.traceId),
  };
}

/** Tag a thrown value in place with the base failure fields; returns it.
 *  Tagging keeps the original object (a `TypeError` stays a `TypeError`), so
 *  code that checked `name` before still sees what it saw. */
export function tagFailure<E>(e: E, kind: FailureKind, retryable: boolean, extra?: Partial<TransportFailure>): E {
  if (typeof e === "object" && e !== null) {
    try {
      Object.assign(e, extra, { kind, retryable });
    } catch {
      /* a frozen value: leave it as it was thrown */
    }
  }
  return e;
}
