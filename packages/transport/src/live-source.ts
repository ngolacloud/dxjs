// @dxjs/transport/live-source — `createLiveSource` over fetch, for when the reason
// matters (#93, ADR 0029).
//
// A browser never tells the page the HTTP status of an EventSource, so a session
// that expired and a server that is down look the same. This source has the same
// API, but reads the stream with fetch, as `sseAdapter` does. So it knows a refusal
// from an outage, says why it stopped, and sends the bearer in a header.
//
//   outage (network, 5xx, 408, 429)  `reconnecting`, and it tries again without limit
//   refusal (401, 403, 404, 410 …)   `onRefused` may put it right; else `failed`
//
// An entry point of its own: an app that uses only the EventSource one does not pay
// for it.

import { signal, untrack, type Accessor } from "@dxjs/core";
import { createLiveSource, type LiveSource, type LiveSourceConfig } from "./sse.ts";
import { eventStream, type EventStreamOptions } from "./event-stream.ts";
import { isTrustedOrigin } from "./rest.ts";
import { isTransportFailure, type TransportFailure } from "./errors.ts";
import { resolveAuth, type AuthToken } from "./port.ts";

export interface FetchLiveSourceConfig extends Omit<EventStreamOptions, "reconnect"> {
  /** Bearer for the stream, read again for every connection, so a renewed session is
   *  used by the next one. Sent only when `url` is on the page's own origin or on
   *  `trustedOrigin`. */
  auth?: AuthToken;
  /** The origin, besides the page's, that may receive the bearer: "https://api.example". */
  trustedOrigin?: string;
  /** Extra headers, read again for every connection. */
  headers?: () => Record<string, string>;
  /** Asked when the server refuses the stream, with the refusal (`status`, `problem`)
   *  and the last cursor. Resolve to open again: with `{ lastEventId }` from another
   *  cursor, with `{ lastEventId: undefined }` from none — after a 410, once the full
   *  state was read again. Reject to stop: `error()` is then that rejection. Without
   *  it, a refusal stops the source. Renewing after a 401 belongs here too. A
   *  second refusal with the same status, before any connection opened, stops the
   *  source without asking again. */
  onRefused?: (
    failure: TransportFailure,
    ctx: { lastEventId: string | undefined; signal: AbortSignal },
  ) => Promise<{ lastEventId?: string } | void>;
}

export interface FetchLiveSource extends LiveSource {
  /** Why the source stopped (`status()` is `failed`). Undefined while it runs. */
  error: Accessor<unknown>;
}

/** Open (lazily) a multiplexed SSE source at `url`, over fetch. */
export function createFetchLiveSource(url: string, config: FetchLiveSourceConfig = {}): FetchLiveSource {
  const error = signal<unknown>(undefined);
  const setError = (e: unknown): void => {
    untrack(() => error.set(e));
  };
  // The cursor outlives a connection: a source that failed and is opened again by a
  // new topic resumes where it stopped.
  let lastEventId: string | undefined;

  // The slice of EventSource that createLiveSource uses. CLOSED (2) is reached only
  // when there is nothing more to try, and `maxReconnectAttempts: 0` makes the source
  // report it as `failed` at once.
  class FetchEventSource extends EventTarget {
    readyState = 0;
    onopen: (() => void) | null = null;
    onerror: (() => void) | null = null;
    #ctl = new AbortController();
    constructor() {
      super();
      setError(undefined);
      void this.#run();
    }
    close(): void {
      this.readyState = 2;
      this.#ctl.abort();
    }
    async #run(): Promise<void> {
      const { signal } = this.#ctl;
      // The status `onRefused` was last asked about. The same one again, with no
      // connection opened between, means its remedy did not work: stop, do not loop.
      let asked: number | undefined;
      const link = (up: boolean): void => {
        if (up) asked = undefined;
        this.readyState = up ? 1 : 0;
        (up ? this.onopen : this.onerror)?.();
      };
      const headers = (): Record<string, string> => {
        const token = resolveAuth(config.auth);
        const trusted = token && isTrustedOrigin(config.trustedOrigin ?? pageOrigin(), url);
        return { ...config.headers?.(), ...(trusted ? { authorization: "Bearer " + token } : undefined) };
      };
      for (;;) {
        try {
          const onEventId = (id: string): void => void (lastEventId = id);
          const events = eventStream(url, headers, { ...config, reconnect: true }, { signal, lastEventId, onEventId, onLink: link });
          for await (const e of events) {
            if (signal.aborted) return;
            this.dispatchEvent(new MessageEvent(e.type, { data: e.data, lastEventId: lastEventId ?? "" }));
          }
          return; // with `reconnect`, only an abort ends the stream
        } catch (e) {
          if (signal.aborted) return;
          let why = e;
          if (config.onRefused && isTransportFailure(e) && e.status !== undefined && e.status !== asked) {
            asked = e.status;
            link(false);
            try {
              const next = await config.onRefused(e, { lastEventId, signal });
              if (signal.aborted) return;
              if (next && "lastEventId" in next) lastEventId = next.lastEventId;
              continue;
            } catch (rejected) {
              why = rejected;
            }
            if (signal.aborted) return;
          }
          setError(why);
          this.readyState = 2;
          this.onerror?.();
          return;
        }
      }
    }
  }

  const source = createLiveSource(url, {
    EventSource: FetchEventSource as unknown as NonNullable<LiveSourceConfig["EventSource"]>,
    maxReconnectAttempts: 0,
  });
  return { ...source, error: () => error() };
}

const pageOrigin = (): string => (globalThis as { location?: { origin?: string } }).location?.origin ?? "";
