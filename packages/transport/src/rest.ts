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
import { parseJson, type ResponseInfo } from "./port.ts";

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
  /** Called with the status and headers of a 2xx answer, before the call resolves. */
  onResponse?: (res: ResponseInfo) => void;
}

export interface Client {
  request<T>(method: string, path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  get<T>(path: string, opts?: RequestOptions): Promise<T>;
  post<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  put<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  patch<T>(path: string, body?: unknown, opts?: RequestOptions): Promise<T>;
  delete<T>(path: string, opts?: RequestOptions): Promise<T>;
}

/** Put on `err` what an HTTP answer that said no carries — the one form every
 *  adapter over HTTP uses, for a call and for a stream (ADR 0029). */
export function fromResponse<E extends Error>(err: E, res: Response, text: string, canRetry: boolean): E & HttpError {
  const kind = kindFromStatus(res.status);
  const body = parseJson(text, text, null);
  return tagFailure(err as E & HttpError, kind, canRetry && isTransient(kind), {
    status: res.status,
    body,
    problem: problemOf(body, res.headers?.get("content-type")),
    retryAfterMs: parseRetryAfter(res.headers?.get("retry-after")),
    ...correlation(res.headers, body),
  });
}

function httpError(res: Response, text: string, canRetry: boolean): HttpError {
  const err = fromResponse(new Error(`HTTP ${res.status}`), res, text, canRetry);
  err.name = "HttpError";
  const body = err.body;
  if (body && typeof body === "object" && "title" in body) err.message = String(body.title);
  return err;
}

/** Add `query` to `url`. An `undefined` value is left out; a null one too, unless
 *  `nulls` (what the REST client has always sent). */
export function withQuery(url: string, query: object | undefined, nulls?: boolean): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v != null || (nulls && v === null)) qs.set(k, String(v));
  const s = qs.toString();
  return s ? url + (url.includes("?") ? "&" : "?") + s : url;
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

/** HTTP methods safe to replay: a repeat has the same effect as one call. */
const IDEMPOTENT = /^(get|head|put|delete|options)$/i;


/** Create a REST client. */
export function createClient(options: ClientOptions = {}): Client {
  const base = options.baseUrl ?? "";

  async function request<T>(method: string, path: string, body?: unknown, opts: RequestOptions = {}): Promise<T> {
    const f = opts.fetch ?? options.fetch ?? fetch;
    const pick = <K extends keyof ResilienceOptions>(k: K, unset: NonNullable<ResilienceOptions[K]>) =>
      opts[k] ?? options[k] ?? unset;
    const timeout = pick("timeout", 0);
    const retries = pick("retries", 0);
    const backoff = pick("backoff", 0);
    const jitter = pick("jitter", false);
    const maxRetryAfter = pick("maxRetryAfter", 30_000);

    const url = withQuery(/^https?:\/\//.test(path) ? path : base + path, opts.query, true);

    const headers: Record<string, string> = { "content-type": "application/json" };
    const token = opts.auth ?? options.auth?.();
    // Attach the bearer ONLY when the final URL stays on the trusted origin — an
    // absolute cross-origin path must never carry the user's credential (H4).
    if (token && isTrustedOrigin(base, url)) headers["authorization"] = "Bearer " + token;
    if (options.headers) Object.assign(headers, options.headers());
    if (opts.headers) Object.assign(headers, opts.headers);

    const baseInit: RequestInit = { method, headers, body: JSON.stringify(body) }; // undefined stays undefined

    // Replaying a lost non-idempotent write risks a double effect: cap its retry
    // budget at zero unless the caller opts in (explicit flag or Idempotency-Key).
    const canRetry = opts.idempotent ?? (IDEMPOTENT.test(method) || Object.keys(headers).some((k) => /^idempotency-key$/i.test(k)));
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
      if (res.ok) {
        opts.onResponse?.({ status: res.status, headers: res.headers });
        return parseJson(text, text, null) as T;
      }
      const err = httpError(res, text, canRetry);
      // The server's Retry-After is a floor on the wait; one longer than the
      // caller will sit through ends the retries, and the error carries it.
      const after = err.retryAfterMs ?? 0;
      if (attempt < maxRetries && isTransient(err.kind) && after <= maxRetryAfter) {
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
