# ADR 0030 — A two-way binary channel beside the port, with the ticket off the URL

> **Status:** PROPOSED (built; waits for the owner's decision)
> **Date:** 2026-12-27
> **Upstream context:** issue #97. [ADR 0018](0018-honest-stream-capabilities-and-lifecycle.md)
> said a two-way operation would come with its own ADR.

---

## 1. Context

A serial console needs raw bytes both ways on one socket. `wsAdapter` is a
subscription: one request, then JSON events. Its single-use `ticket` travels in the
URL, and URLs end up in access logs and proxies.

## 2. Decision

1. **A primitive, not a port operation.** `openChannel(url, options)` in
   `@dxjs/transport/channel`. No other protocol of the port has a two-way call today,
   so `Transport` gains nothing and `caps.bidi` stays `false`: ADR 0018 holds.
2. **Raw frames.** `send(Uint8Array | string)`; an async iterable of `Uint8Array` (binary
   frames) or `string` (text frames). Nothing is parsed. What a text frame means, such
   as a resize, is between the application and its server.
3. **The promise resolves when the channel is open**, so `send` needs no queue of its
   own. `bufferedAmount` lets a large paste wait.
4. **The ticket is the first frame by default**: the text
   `{"type":"ticket","ticket":"…"}`. The server must do nothing before it accepts it, and
   should close with 1008 when it does not. `ticketIn: "url"` keeps the old way, which
   lets the server refuse at the upgrade.
5. **`wsAdapter` gets the same `ticketIn`**, with `"url"` as its default: changing it
   would break every server that reads the query today.
6. **Bounded and loud**, as in ADR 0018: 1000 frames and 8 MiB unread, then `overflow`.
   Close codes have the same kinds. `closed` gives the code and the reason.
7. **No reconnection.** The ticket is spent, and the state on the other side is not
   known. The application opens another channel, with another ticket.

## 3. Consequences

- The server has to check `Origin` at the upgrade: a WebSocket is not subject to CORS,
  and with `ticketIn: "message"` the connection exists before the ticket is checked. It
  should also close a connection that sends no ticket in a few seconds.
- `packages/transport` has no new dependency; the tests run against a small RFC 6455
  server over `node:http`.
