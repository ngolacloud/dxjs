# Fluxograma — SSE: os dois caminhos

> `createLiveSource` (`sse.ts`, por `EventSource`) e `sseAdapter` (`adapters.ts`, por `fetch`).

## `createLiveSource`: uma ligação, muitos tópicos

```mermaid
flowchart TD
    A["signal(topic, options)"] --> B["s = signal(initial) · topicLastId = ø"]
    B --> C["ensure(): es ||= connect()"]
    C --> D["addEventListener(topic, handler)<br/>bindings.push · topicCount++"]
    D --> E["evento chega"]
    E --> F{"me.lastEventId === topicLastId?"}
    F -- "sim" --> G["IGNORA — já foi dobrado (retoma inclusiva)"]
    F -- "não" --> H["delta = parse(me.data)"]
    H --> I{"há fold?"}
    I -- "sim" --> J["s.update(prev => fold(prev, delta)) — soma increments"]
    I -- "não" --> K["s.update(() => delta) — substitui"]
    J --> L["topicLastId = lastEventId = me.lastEventId"]
    K --> L
    H -- "lançou" --> M["engole o frame malformado"]
    D --> N["onCleanup: remove o listener, tira do bindings, topicCount--"]
    N --> O{"topicCount <= 0?"}
    O -- "sim" --> P["stopReconnect() + es.close()"]
```

## Reconexão: quem reconecta, a nativa ou nós

```mermaid
flowchart TD
    A["conn.onerror"] --> B{"readyState"}
    B -- "CONNECTING" --> C["não mexe: a EventSource nativa está a tentar<br/>e envia o Last-Event-ID sozinha"]
    B -- "CLOSED e es === conn" --> D["conn.close() · es = null"]
    D --> E["scheduleReconnect()"]
    E --> F{"topicCount > 0 e<br/>reconnectAttempts < maxAttempts (10)?"}
    F -- "não" --> G["desiste"]
    F -- "sim" --> H["delay = min(base * 2^n, cap 30 000 ms)"]
    H --> I["schedule(... delay) — cancelável"]
    I --> J["se ainda há tópicos e es === null: es = connect()"]
    J --> K["connect(): url + ?lastEventId=cursor"]
    K --> L["re-ata TODOS os bindings guardados"]
    L --> M["onopen → reconnectAttempts = 0"]
```

## `sseAdapter`: parser de frames sobre `fetch`

```mermaid
flowchart TD
    A["for(;;) — ciclo de ligação"] --> B{"ctx.signal abortado?"}
    B -- "sim" --> C["return"]
    B -- "não" --> D["headers + last-event-id se houver cursor"]
    D --> E["res = await fetch(base + path, {headers, signal})"]
    E --> F{"res.ok e res.body?"}
    F -- "não" --> G["lança transportError(stream)"]
    F -- "sim" --> H["attempt = 0 — ligação boa repõe o backoff"]
    H --> I["lê chunks · normaliza \\r\\n · parte em \\n\\n"]
    I --> J["por linha: data: acumula · id: cursor · retry: clampRetry"]
    J --> K{"frame tinha data:?"}
    K -- "sim" --> L["yield JSON.parse(data) ou a string crua"]
    K -- "não" --> I
    I --> M{"resto do buffer > 1 MiB?"}
    M -- "sim" --> N["lança: frame sem fronteira (M7)"]
    M -- "não" --> I
    G --> O{"reconnect ligado?"}
    N --> O
    O -- "não" --> P["propaga o erro ao consumidor"]
    O -- "sim" --> Q["ceil = min(retryMs * 2^attempt++, maxRetryMs)<br/>delay = minRetryMs + random() * (ceil - minRetryMs)"]
    Q --> R["sleep(delay, signal) — acorda já se abortar"]
    R --> A
```

## Diferença que o backend tem de conhecer (F16)

| | `createLiveSource` | `sseAdapter` |
|---|---|---|
| Transporte | `EventSource` | `fetch` em streaming |
| Retoma | `?lastEventId=` no URL | cabeçalho `last-event-id` |
| Cabeçalhos próprios | impossível | sim (auth, traceparent) |
| Multiplexação | por nome de evento/tópico | um stream por chamada |
| Dobra de deltas | `fold` por tópico | o consumidor decide |
