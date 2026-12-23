// @dxjs/transport/rest — a small typed REST client over fetch.
//
// Cancellation is first-class: pass a signal (resource() wires one to the
// component owner so a request is aborted on unmount, and stale responses can
// never overwrite newer state). Errors are typed and RFC-9457-aware.
//
// Resilience is opt-in via { timeout, retries, backoff } (see ./retry): a
// per-attempt timeout aborts a hung request, and transient failures (network
// errors, 5xx, 429, 408) are retried with exponential backoff. A 4xx (other
// than 429/408) is a client error and never retried.
//
// Retry is ALSO gated by idempotency. A failed attempt may have reached the
// server and taken effect before the response was lost, so replaying a
// non-idempotent method (POST, PATCH) risks a double write. Only idempotent
// methods (GET, HEAD, PUT, DELETE, OPTIONS) retry by default; a POST/PATCH
// retries only on explicit opt-in — `{ idempotent: true }` or an
// `Idempotency-Key` header that lets the server dedupe the replay.

import { type ResilienceOptions, attemptSignal, backoffDelay } from "./retry.ts";
import {
  type TransportFailure,
  type ProblemDetails,
  kindFromStatus,
  isTransient,
  problemOf,
  correlation,
  parseRetryAfter,
  tagFailure,
} from "./errors.ts";

/** A non-2xx response. Carries the base failure fields (ADR 0017): `kind`,
 *  `retryable`, `requestId`, `traceId`, `retryAfterMs`, plus the parsed RFC 9457
 *  `problem` when the body is one. */
export interface HttpError extends TransportFailure {
  status: number;
  body: unknown;
  problem?: ProblemDetails;
}

export interface ClientOptions extends ResilienceOptions {
  baseUrl?: string;
  /** Bearer token provider; sent only in the Authorization header. */
  auth?: () => string | null | undefined;
  /** Extra headers computed per request. */
  headers?: () => Record<string, string>;
  /** Injectable for tests / non-global environments. */
  fetch?: typeof fetch;
}

export interface RequestOptions extends ResilienceOptions {
  signal?: AbortSignal;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  fetch?: typeof fetch;
  /** Force whether this request may be retried, overriding the method default.
   *  Set `true` to let a POST/PATCH retry (it is safe to replay — e.g. it carries
   *  an Idempotency-Key); set `false` to forbid retrying an otherwise-idempotent
   *  method. Unset → decided by the HTTP method. */
  idempotent?: boolean;
  /** A bearer for this request, attached only while the URL stays on the trusted
   *  origin, like `options.auth` (H4). Adapters pass `ctx.auth` here (F15). An
   *  `authorization` in `headers` is the caller's own choice and is sent as is. */
  auth?: string;
}

export interface Client {
  request<T>(method: string, path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  get<T>(path: string, opts?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  delete<T>(path: string, opts?: RequestOptions): Promise<T>;
}

function httpError(status: number, body: unknown, res?: Response, canRetry = false): HttpError {
  const title =
    body && typeof body === "object" && "title" in body
      ? String((body as { title: unknown }).title)
      : `HTTP ${status}`;
  const err = new Error(title) as HttpError;
  err.name = "HttpError";
  err.status = status;
  err.body = body;
  const kind = kindFromStatus(status);
  return tagFailure(err, kind, canRetry && isTransient(kind), {
    problem: problemOf(body, res?.headers?.get("content-type")),
    retryAfterMs: parseRetryAfter(res?.headers?.get("retry-after")),
    ...correlation(res?.headers, body),
  } as Partial<HttpError>);
}

function buildUrl(base: string, path: string, query?: RequestOptions["query"]): string {
  let url = path.startsWith("http://") || path.startsWith("https://") ? path : base + path;
  if (query) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(query)) if (v !== undefined) qs.set(k, String(v));
    const s = qs.toString();
    if (s) url += (url.includes("?") ? "&" : "?") + s;
  }
  return url;
}

/** Whether the final request URL stays on the origin of trust (`baseUrl`). A
 *  relative URL is always on the app origin; an absolute URL is trusted only when
 *  its origin equals the configured baseUrl's origin. With no baseUrl there is no
 *  trusted origin, so an absolute URL is treated as untrusted. Guards the bearer
 *  from leaking to an attacker host via an absolute `path` (H4). */
export function isTrustedOrigin(base: string, url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return true; // relative → app origin
  try {
    const target = new URL(url);
    if (!/^https?:\/\//i.test(base)) return false; // absolute URL, no trusted base
    return target.origin === new URL(base).origin;
  } catch {
    return false;
  }
}

/** A transient HTTP status worth retrying: server errors, rate-limit, timeout. */
function retriableStatus(status: number): boolean {
  return status >= 500 || status === 429 || status === 408;
}

/** HTTP methods safe to replay: a repeat has the same effect as one call. */
function idempotentMethod(method: string): boolean {
  const m = method.toUpperCase();
  return m === "GET" || m === "HEAD" || m === "PUT" || m === "DELETE" || m === "OPTIONS";
}

/** Case-insensitive presence check over an already-merged header map. */
function hasHeader(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase();
  for (const k in headers) if (k.toLowerCase() === lower) return true;
  return false;
}


/** Create a REST client. */
export function createClient(options: ClientOptions = {}): Client {
  const base = options.baseUrl ?? "";

  async function request<T>(method: string, path: string, body?: unknown, opts: RequestOptions = {}): Promise<T> {
    const f = opts.fetch ?? options.fetch ?? fetch;
    const timeout = opts.timeout ?? options.timeout ?? 0;
    const retries = opts.retries ?? options.retries ?? 0;
    const backoff = opts.backoff ?? options.backoff ?? 0;
    const jitter = opts.jitter ?? options.jitter ?? false;
    const maxRetryAfter = opts.maxRetryAfter ?? options.maxRetryAfter ?? 30_000;

    const url = buildUrl(base, path, opts.query);

    const headers: Record<string, string> = { "content-type": "application/json" };
    const token = opts.auth ?? options.auth?.();
    // Attach the bearer ONLY when the final URL stays on the trusted origin — an
    // absolute cross-origin path must never carry the user's credential (H4).
    if (token && isTrustedOrigin(base, url)) headers["authorization"] = "Bearer " + token;
    if (options.headers) Object.assign(headers, options.headers());
    if (opts.headers) Object.assign(headers, opts.headers);

    const baseInit: RequestInit = { method, headers };
    if (body !== undefined) baseInit.body = JSON.stringify(body);

    // Replaying a lost non-idempotent write risks a double effect: cap its retry
    // budget at zero unless the caller opts in (explicit flag or Idempotency-Key).
    const canRetry = opts.idempotent ?? (idempotentMethod(method) || hasHeader(headers, "idempotency-key"));
    const maxRetries = canRetry ? retries : 0;

    for (let attempt = 0; ; attempt++) {
      // The caller's abort is final; a per-attempt timeout is retriable.
      const sig = attemptSignal(opts.signal, timeout);
      const init = sig ? { ...baseInit, signal: sig } : baseInit;
      // Only fetch() and the body read are inside this try: whatever they throw is
      // the network, the per-attempt timeout or the caller's abort, and is tagged
      // here, where that is known. A bug anywhere else is NOT caught and tagged as
      // a connection problem (F90).
      let res: Response;
      let text: string;
      try {
        res = await f(url, init);
        text = await res.text();
      } catch (e) {
        // The caller cancelled: never retry, never swallow.
        if (opts.signal?.aborted) throw tagFailure(e, "aborted", false);
        // Retry while budget remains (zero for a non-idempotent method without
        // opt-in — see maxRetries).
        if (attempt < maxRetries) {
          await backoffDelay(backoff, attempt + 1, opts.signal, jitter);
          continue;
        }
        const timedOut = (e as { name?: unknown } | null)?.name === "TimeoutError";
        throw tagFailure(e, timedOut ? "timeout" : "network", canRetry);
      }
      let data: unknown = null;
      if (text) {
        try {
          data = JSON.parse(text);
        } catch {
          data = text;
        }
      }
      if (res.ok) return data as T;
      const err = httpError(res.status, data, res, canRetry);
      // The server's Retry-After is a floor on the wait; one longer than the
      // caller will sit through ends the retries, and the error carries it.
      const after = err.retryAfterMs ?? 0;
      if (attempt < maxRetries && retriableStatus(res.status) && after <= maxRetryAfter) {
        await backoffDelay(backoff, attempt + 1, opts.signal, jitter, after);
        continue;
      }
      throw err;
    }
  }

  return {
    request,
    get: (p, o) => request("GET", p, undefined, o),
    post: (p, b, o) => request("POST", p, b, o),
    put: (p, b, o) => request("PUT", p, b, o),
    patch: (p, b, o) => request("PATCH", p, b, o),
    delete: (p, o) => request("DELETE", p, undefined, o),
  };
}
