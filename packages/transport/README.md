# @dxjs/transport

How a dxjs application talks to a backend. One port (`call`, `serverStream`), and an
adapter for each protocol: REST, SSE, Connect, WebSocket, in memory. See
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) and the
[guide](https://ngolacloud.github.io/dxjs/).

```ts
import { composeTransport, createRpcClient, restAdapter, sseAdapter } from "@dxjs/transport";

const auth = () => session.token();
const api = createRpcClient(composeTransport(restAdapter({ auth }), sseAdapter({ auth, reconnect: true })));
```

## When the server says no

Every failure has the same fields, on a call and on a stream
([ADR 0017](../../docs/adr/0017-one-failure-model.md),
[ADR 0029](../../docs/adr/0029-a-refusal-is-not-an-outage.md)):

| Field | |
| --- | --- |
| `kind` | `unauthenticated`, `forbidden`, `not-found`, `network`, `server`… |
| `retryable` | the same request may work later |
| `status`, `body` | what the server answered, when it did |
| `problem` | the body, when it is `application/problem+json` |

A stream with `reconnect` waits out an outage: the network, a 5xx, a 408, a 429 (and it
honours `Retry-After`). A refusal ends it, because asking again gets the same answer:

```ts
let cursor: string | undefined;
for (;;) {
  try {
    for await (const e of api.live(watch, {}, { lastEventId: cursor, onEventId: (id) => (cursor = id) })) apply(e);
    break;
  } catch (e) {
    const { status, problem } = e as TransportFailure;
    if (status === 401) await renewSession();
    else if (status === 410) { await readEverything(); cursor = undefined; }
    else { show(problem?.title); break; }
  }
}
```

## The answer behind the value

A call resolves to its body. `onResponse` gives the status and the headers, before that:

```ts
let operation: string | null = null;
await api.call(createVm, spec, { onResponse: (r) => { if (r.status === 202) operation = r.headers.get("location"); } });
```

It is called for a successful answer only; a refusal has them in the error.

## A live source that says why it stopped

`createLiveSource` uses the browser's `EventSource`, which hides the status: it cannot
tell a lost session from a server that is down. `createFetchLiveSource` has the same API
over `fetch`:

```ts
import { createFetchLiveSource } from "@dxjs/transport/live-source";

const live = createFetchLiveSource("/events", {
  auth,
  // Resolve to open again, reject to stop. The same refusal twice in a row stops it.
  onRefused: async (e) => {
    if (e.status === 401) return void (await renewSession());
    if (e.status === 410) return await readEverything(), { lastEventId: undefined };
    throw e;
  },
});
live.error(); // why it stopped, or undefined
```

## Bytes both ways

```ts
import { openChannel } from "@dxjs/transport/channel";

const channel = await openChannel("/vms/vm-1/console", { ticket: () => getTicket("vm-1") });
channel.send(new Uint8Array([3]));
for await (const frame of channel) screen.write(frame); // Uint8Array, or string for a text frame
```

A `ticket` goes in the first frame, `{"type":"ticket","ticket":"…"}`, not in the URL,
where logs would keep it. The server must do nothing before it accepts it, and must check
`Origin` at the upgrade. `ticketIn: "url"` puts it in the query instead. There is no
reconnection: a ticket is good once. See
[ADR 0030](../../docs/adr/0030-two-way-channel.md).
