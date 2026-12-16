// @dxjs/seiva/error — map any transport failure into a structured SeivaError so the
// robustness of a mature Seiva backend reaches the user intact: precise, recoverable
// errors. Handles the REST HttpError, the Connect ConnectError and a Seiva/RFC-9457
// error envelope. `seivaErrors()` is an interceptor that applies this at the port
// boundary, so EVERY call over the transport yields a uniform SeivaError.

import { type Interceptor, type Transport, type FailureKind, isTransportFailure, kindFromGrpc, kindFromConnect } from "@dxjs/transport";

export type SeivaErrorKind =
  | "validation"
  | "unauthorized"
  | "forbidden"
  | "conflict"
  | "not-found"
  | "rate-limit"
  | "server"
  | "network"
  | "unknown";

export interface SeivaError extends Error {
  name: "SeivaError";
  kind: SeivaErrorKind;
  /** HTTP status, when the failure came over HTTP. */
  status?: number;
  /** Stable error code from the envelope (code / type). */
  code?: string;
  /** Field-level validation errors, ready for @dxjs/forms. */
  fields?: Record<string, string>;
  /** W3C trace id for support correlation. */
  traceId?: string;
  /** The server's id for this request — not the trace (ADR 0017). */
  requestId?: string;
  /** Server-requested wait before retrying (Retry-After), in ms. */
  retryAfterMs?: number;
  /** Safe to retry (server/rate-limit/transient network). */
  retryable: boolean;
  /** The original thrown value. */
  cause?: unknown;
}

type Bag = Record<string, unknown>;
const isObj = (v: unknown): v is Bag => typeof v === "object" && v !== null;
const str = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);

function kindFromStatus(status: number): SeivaErrorKind {
  if (status === 400 || status === 422) return "validation";
  if (status === 401) return "unauthorized";
  if (status === 403) return "forbidden";
  if (status === 404) return "not-found";
  if (status === 409 || status === 412) return "conflict";
  if (status === 429) return "rate-limit";
  if (status >= 500) return "server";
  return "unknown";
}

// The transport's protocol-neutral kind → the Seiva vocabulary (ADR 0017).
const FROM_FAILURE: Partial<Record<FailureKind, SeivaErrorKind>> = {
  validation: "validation",
  unauthorized: "unauthorized",
  forbidden: "forbidden",
  "not-found": "not-found",
  conflict: "conflict",
  precondition: "conflict",
  "rate-limit": "rate-limit",
  timeout: "server",
  unavailable: "server",
  server: "server",
  network: "network",
  aborted: "network",
};
const seivaKind = (k: FailureKind): SeivaErrorKind => FROM_FAILURE[k] ?? "unknown";

// What engines say when fetch() itself fails. A TypeError with any other message
// is a bug in the caller's code, not a connection problem a retry would fix (F90).
const FETCH_FAILED = /^(Failed to fetch|fetch failed|NetworkError when attempting to fetch resource\.?|Load failed)$/;

/** Pull field errors from the common envelope shapes:
 *  { fields: {f: msg} } · { errors: {f: msg|[msg]} } (RFC-9457) · [{field,message}]. */
function extractFields(body: unknown): Record<string, string> | undefined {
  if (!isObj(body)) return undefined;
  const src = (isObj(body.fields) && body.fields) || (isObj(body.errors) && body.errors) || undefined;
  if (src) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(src)) {
      const msg = Array.isArray(v) ? str(v[0]) : str(v);
      if (msg) out[k] = msg;
    }
    return Object.keys(out).length ? out : undefined;
  }
  if (Array.isArray(body.invalid)) {
    const out: Record<string, string> = {};
    for (const e of body.invalid) {
      if (isObj(e) && str(e.field)) out[str(e.field)!] = str(e.message) ?? "invalid";
    }
    return Object.keys(out).length ? out : undefined;
  }
  return undefined;
}

function message(body: unknown, fallback: string): string {
  if (isObj(body)) return str(body.detail) ?? str(body.message) ?? str(body.title) ?? fallback;
  return str(body) ?? fallback;
}

function make(partial: Omit<SeivaError, keyof Error | "name"> & { message: string; cause?: unknown }): SeivaError {
  const err = new Error(partial.message) as SeivaError;
  err.name = "SeivaError";
  err.kind = partial.kind;
  err.status = partial.status;
  err.code = partial.code;
  err.fields = partial.fields;
  err.traceId = partial.traceId;
  err.requestId = partial.requestId;
  err.retryAfterMs = partial.retryAfterMs;
  err.retryable = partial.retryable;
  err.cause = partial.cause;
  return err;
}

/** Normalize any thrown value into a SeivaError. */
export function toSeivaError(e: unknown): SeivaError {
  if (isObj(e) && e.name === "SeivaError") return e as unknown as SeivaError;

  // An error the transport tagged where it happened (ADR 0017): its kind and its
  // retryable are authoritative — the latter already knows whether the call was
  // safe to replay, which nothing out here can.
  const tagged = isTransportFailure(e) ? e : undefined;
  const ids = tagged ? { traceId: tagged.traceId, requestId: tagged.requestId, retryAfterMs: tagged.retryAfterMs } : {};

  // REST HttpError: { name:"HttpError", status, body }
  if (isObj(e) && e.name === "HttpError" && typeof e.status === "number") {
    const status = e.status;
    const kind = tagged ? seivaKind(tagged.kind) : kindFromStatus(status);
    const body = e.body;
    return make({
      message: message(body, `HTTP ${status}`),
      kind,
      status,
      code: isObj(body) ? str(body.code) ?? str(body.type) : undefined,
      fields: extractFields(body),
      ...ids,
      traceId: ids.traceId ?? (isObj(body) ? str(body.trace_id) ?? str(body.traceId) : undefined),
      retryable: tagged ? tagged.retryable : kind === "server" || kind === "rate-limit",
      cause: e,
    });
  }

  // Connect (code is a string) and gRPC (code is the numeric status the
  // @dxjs/edge channel reports; a string is accepted too) (F89).
  if (isObj(e) && (e.name === "ConnectError" || e.name === "GrpcError")) {
    const raw = e.code;
    const code = typeof raw === "number" ? String(raw) : str(raw) ?? "";
    const kind = tagged
      ? seivaKind(tagged.kind)
      : seivaKind(typeof raw === "number" ? kindFromGrpc(raw) : kindFromConnect(code));
    return make({
      message: str(e.message) ?? `rpc ${code}`,
      kind,
      code,
      ...ids,
      retryable: tagged ? tagged.retryable : kind === "server" || kind === "rate-limit",
      cause: e,
    });
  }

  // Tagged by the transport where it happened: network, timeout, abort.
  if (tagged) {
    return make({ message: tagged.message || "network error", kind: seivaKind(tagged.kind), ...ids, retryable: tagged.retryable, cause: e });
  }

  // Untagged: an abort is the caller's; a TypeError is the network ONLY when it
  // carries what engines say when fetch() fails — anything else is a defect (F90).
  if (isObj(e) && (e.name === "AbortError" || (e.name === "TypeError" && FETCH_FAILED.test(str(e.message) ?? "")))) {
    return make({
      message: str(e.message) ?? "network error",
      kind: "network",
      retryable: e.name === "TypeError",
      cause: e,
    });
  }

  return make({ message: isObj(e) && str(e.message) ? str(e.message)! : "unknown error", kind: "unknown", retryable: false, cause: e });
}

/** An interceptor that converts every thrown error over the transport into a
 *  SeivaError — uniform, structured errors regardless of adapter/protocol. */
export function seivaErrors(): Interceptor {
  return (next: Transport): Transport => ({
    caps: next.caps,
    async unary(m, req, ctx) {
      try {
        return await next.unary(m, req, ctx);
      } catch (e) {
        throw toSeivaError(e);
      }
    },
    async *serverStream(m, req, ctx) {
      try {
        yield* next.serverStream(m, req, ctx);
      } catch (e) {
        throw toSeivaError(e);
      }
    },
  });
}
