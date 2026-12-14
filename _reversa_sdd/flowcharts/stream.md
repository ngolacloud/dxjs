# Fluxogramas — módulo `stream`

> Arqueólogo, nível `detalhado`. Por função: [`stream-feed.md`](stream-feed.md) · [`stream-sources.md`](stream-sources.md)

## O caminho de uma mensagem

```mermaid
flowchart TD
    A["produtor: tópico Kafka · SSE · WebSocket · AsyncIterable"] --> B["adaptador (StreamSource)"]
    B --> C["sink = push(item)"]
    C --> D{"stopped?"}
    D -- "sim" --> E["no-op"]
    D -- "não" --> F{"contrapressão cheia?"}
    F -- "drop-newest" --> G["dropped++ e rejeita"]
    F -- "drop-oldest/bounded" --> H["evicta pela frente e conta"]
    F -- "cabe" --> I["pending.push"]
    H --> I
    I --> J["scheduler.request()"]
    J --> K["UM flush por tique de cadência"]
    K --> L["fold → janela → untrack+batch"]
    L --> M["items · lastBatch · dropped"]
    M --> N["o UI relê items() uma vez, não mil"]
```

## As três camadas

```mermaid
flowchart LR
    subgraph S["sources.ts"]
        S1["fromAsyncIterable"]
        S2["fromEventTarget"]
        S3["fromWebSocket"]
        S4["fromEventSource"]
    end
    subgraph C["schedule.ts"]
        C1["microtask"]
        C2["raf → microtask fora do DOM"]
        C3["debounce de cauda"]
    end
    subgraph F["feed.ts"]
        F1["pending"]
        F2["fold"]
        F3["window"]
        F4["signals: items · lastBatch · dropped · paused"]
    end
    S1 --> F1
    S2 --> F1
    S3 --> F1
    S4 --> F1
    F1 --> C
    C --> F2 --> F3 --> F4
    K["kafka.ts: kafkaSource · kafkaFeed"] -. "pré-configura key e order" .-> F
```

## Ciclo de vida

```mermaid
stateDiagram-v2
    [*] --> Activo: streamFeed() subscreve já
    Activo --> Pausado: pause()
    Pausado --> Activo: resume() (flush imediato)
    Activo --> Parado: stop() · ctl.done() · ctl.error() · dispose do dono
    Pausado --> Parado: stop()
    Parado --> Parado: push() é no-op · stop() é idempotente
    Parado --> [*]
```

Um `error` e um `done` fazem exactamente o mesmo: dobram o que chegou e terminam. O feed **não tem superfície de erro** por contrato. 🟢 `feed.ts:157-168`
