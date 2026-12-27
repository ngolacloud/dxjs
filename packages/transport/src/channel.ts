// @dxjs/transport/channel — one WebSocket, raw frames both ways (#97, ADR 0030).
//
// For an interactive session: a serial console, a shell. `wsAdapter` is a
// subscription (one request, then JSON events) and stays that way. This is a
// primitive beside the port, not an adapter: the port has no two-way operation and
// `caps.bidi` stays false (ADR 0018).
//
//   const ch = await openChannel("wss://host/console", { ticket, signal });
//   ch.send(new Uint8Array([0x03]));          // Ctrl+C, as it happens
//   for await (const frame of ch) term.write(frame);   // Uint8Array | string
//
// It does not reconnect: a single-use ticket is spent, and what the other side was
// doing is not known. Open another one.

import { transportError } from "./port.ts";
import { tagFailure } from "./errors.ts";
import { withQuery } from "./rest.ts";
import { closeKind } from "./ws.ts";

export interface ChannelOptions {
  /** Sub-protocols to request on the handshake. */
  protocols?: string | string[];
  /** A short-lived, single-use ticket, fetched over a channel that is already
   *  authenticated (`POST /ws-ticket`). Asked for once per channel. */
  ticket?: (ctx: { signal?: AbortSignal }) => Promise<string>;
  /** Where the ticket goes. `"message"` (default): the FIRST frame is the text
   *  `{"type":"ticket","ticket":"…"}`, and the server must neither send nor act on
   *  anything until it accepts it. `"url"`: `?ticket=…`, which lets the server
   *  refuse at the upgrade but leaves the ticket in access logs and proxies. */
  ticketIn?: "message" | "url";
  /** Query parameter for `ticketIn: "url"`. Default "ticket". */
  ticketParam?: string;
  /** Frames kept for a reader that has not taken them. Default 1000. */
  maxQueue?: number;
  /** Bytes kept for that reader (a text frame counts its characters). Default 8 MiB.
   *  Past either limit the channel closes and reading throws `overflow`: nothing is
   *  dropped in silence. */
  maxQueueBytes?: number;
  /** Closes the channel when it aborts, also while it is opening. */
  signal?: AbortSignal;
  /** Injectable WebSocket constructor (defaults to the global). */
  WebSocket?: typeof WebSocket;
}

/** How a channel ended. `code` is the WebSocket close code (1005: none given). */
export interface ChannelClose {
  code: number;
  reason: string;
}

/** An open channel. Iterate it to read: binary frames arrive as `Uint8Array`, text
 *  frames as `string`, neither parsed. One reader at a time. Reading ends when either
 *  side closes normally, and throws when the connection breaks or is refused. */
export interface Channel extends AsyncIterable<Uint8Array | string> {
  /** Send one frame: bytes as binary, a string as text. Throws once closed. */
  send(data: Uint8Array | string): void;
  /** Bytes accepted by `send` and not on the wire yet: hold a paste while it grows. */
  readonly bufferedAmount: number;
  /** Close it. A browser takes 1000 or 3000–4999, and a reason up to 123 bytes. */
  close(code?: number, reason?: string): void;
  /** Resolves (never rejects) with the code and the reason once it is closed. */
  readonly closed: Promise<ChannelClose>;
}

/** Open a two-way channel. Resolves once it is open and the ticket is sent. Rejects
 *  when the ticket or the connection fails, or `signal` aborts. */
export async function openChannel(url: string, options: ChannelOptions = {}): Promise<Channel> {
  const { signal, maxQueue = 1000, maxQueueBytes = 8 * 1024 * 1024 } = options;
  const aborted = (): Error => tagFailure(new DOMException("The channel was aborted", "AbortError"), "aborted", false);
  if (signal?.aborted) throw aborted();

  let ticket: string | undefined;
  if (options.ticket) {
    try {
      ticket = await options.ticket({ signal });
    } catch (e) {
      throw signal?.aborted ? aborted() : e;
    }
    if (signal?.aborted) throw aborted();
    if (typeof ticket !== "string" || !ticket) {
      throw transportError("unauthenticated", "openChannel: the ticket request returned no ticket", "unauthorized");
    }
    if (options.ticketIn === "url") {
      url = withQuery(url, { [options.ticketParam ?? "ticket"]: ticket });
      ticket = undefined;
    }
  }

  const ws = new (options.WebSocket ?? WebSocket)(url, options.protocols);
  ws.binaryType = "arraybuffer";

  const queue: Array<Uint8Array | string> = [];
  let bytes = 0;
  let over = false; // no frame will be added
  let failure: unknown;
  let wake: (() => void) | undefined;
  let settle!: (c: ChannelClose) => void;
  const closed = new Promise<ChannelClose>((r) => (settle = r));

  // Reading is over: what is queued is still delivered, then `why` is thrown.
  const end = (why?: unknown): void => {
    if (!over) failure = why;
    over = true;
    wake?.();
  };
  const close = (code = 1000, reason = ""): void => {
    ws.close(code, reason); // throws on a code the browser refuses, before anything changes
    end();
  };

  ws.onmessage = (ev: MessageEvent<ArrayBuffer | string>): void => {
    if (over) return;
    const frame = typeof ev.data === "string" ? ev.data : new Uint8Array(ev.data);
    if (queue.length >= maxQueue || bytes + frame.length > maxQueueBytes) {
      end(transportError("overflow", `channel reader fell behind (${queue.length} frames, ${bytes} bytes)`, "overflow"));
      ws.close();
      return;
    }
    queue.push(frame);
    bytes += frame.length;
    wake?.();
  };

  await new Promise<void>((resolve, reject) => {
    const onAbort = (): void => {
      reject(aborted());
      end();
      ws.close();
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    ws.onopen = () => {
      if (ticket) ws.send(JSON.stringify({ type: "ticket", ticket }));
      resolve();
    };
    // `error` says nothing; the `close` that always follows has the code.
    ws.onclose = (ev) => {
      signal?.removeEventListener("abort", onAbort);
      const ok = ev.code === 1000 || ev.code === 1005;
      const why = transportError("stream", `WebSocket closed: ${ev.code}${ev.reason ? " " + ev.reason : ""}`, ok ? "unavailable" : closeKind(ev.code));
      reject(why); // closed before it opened, even normally, is not a channel
      end(ok ? undefined : why);
      settle({ code: ev.code, reason: ev.reason });
    };
  });

  return {
    closed,
    close,
    get bufferedAmount() {
      return ws.bufferedAmount;
    },
    send(data) {
      if (over || ws.readyState !== 1) throw transportError("closed", "the channel is closed", "unavailable");
      ws.send(data as Uint8Array<ArrayBuffer> | string);
    },
    async *[Symbol.asyncIterator]() {
      for (;;) {
        const frame = queue.shift();
        if (frame !== undefined) {
          bytes -= frame.length;
          yield frame;
        } else if (over) {
          if (failure) throw failure;
          return;
        } else await new Promise<void>((r) => (wake = r));
      }
    },
  };
}
