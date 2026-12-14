# Fluxogramas — módulo `transport`

> Arqueólogo, nível `detalhado`. Por função: [`transport-request.md`](transport-request.md) · [`transport-sse.md`](transport-sse.md) · [`transport-resource.md`](transport-resource.md)

## A porta e os seus adaptadores

```mermaid
flowchart TD
    APP["app · resource · @dxjs/query · forms"] --> PORT["Transport<br/>unary · serverStream · caps"]
    PORT --> R["restAdapter → createClient → fetch"]
    PORT --> C["connectAdapter → createConnectClient (gRPC-web)"]
    PORT --> S["sseAdapter → fetch streaming (text/event-stream)"]
    PORT --> W["wsAdapter → WebSocket"]
    PORT --> M["inMemoryAdapter → mapa de handlers"]
    PORT --> E["embeddedAdapter → invoke do hospedeiro (Seiva)"]
    PORT -. "interceptores: auth · retry · tracing" .-> PORT
    R -. "composeTransport(REST, SSE)" .-> S
```

A aplicação lê `caps` para negociar; **nunca** lê `wire`. Quem lê `wire` é o adaptador. 🟢 `port.ts:15-17`, `:51-61`

## Escolha de verbo e caminho no `restAdapter`

```mermaid
flowchart TD
    A["unary(m, req, ctx)"] --> B["http = m.wire?.http ?? {}"]
    B --> C{"http.method?"}
    C -- "sim" --> D["verbo = http.method"]
    C -- "não" --> E{"m.idempotent?"}
    E -- "sim" --> F["verbo = GET"]
    E -- "não" --> G["verbo = POST"]
    D --> H{"http.path é função?"}
    F --> H
    G --> H
    H -- "sim" --> I["path = http.path(req) — parâmetros de caminho"]
    H -- "não" --> J["path = http.path ?? /{service}/{method}"]
    I --> K["cabeçalhos: ctx.meta + authorization + traceparent + idempotency-key"]
    J --> K
    K --> L{"verbo envia corpo?<br/>(≠ GET, HEAD, DELETE)"}
    L -- "sim" --> M["body = req"]
    L -- "não" --> N{"http.query e req é objecto?"}
    N -- "sim" --> O["query = req"]
    N -- "não" --> P["sem corpo nem query"]
```

🟢 `adapters.ts:38-56`

## Negociação de capacidade do `liveSignal`

```mermaid
flowchart LR
    A["liveSignal"] --> B{"caps.serverStream"}
    B -- "true<br/>(SSE · WS · embedded · gRPC-stream)" --> C["for await (… of serverStream)"]
    B -- "false<br/>(REST · Connect)" --> D["setInterval(unary, pollMs = 2000)"]
    C --> E["value.set dentro de untrack"]
    D --> E
```
