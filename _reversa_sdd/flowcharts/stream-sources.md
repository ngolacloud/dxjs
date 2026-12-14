# Os adaptadores de fonte

🟢 `sources.ts:33-186`

## `fromAsyncIterable`

```mermaid
flowchart TD
    A["subscribe(sink, ctl)"] --> B["ac = new AbortController() ← NUNCA é ligado a nada (F34)"]
    B --> C["stopped = false"]
    C --> D["laço assíncrono: while (!stopped)"]
    D --> E["const {value, done} = await iterator.next()"]
    E --> F{"stopped mudou enquanto esperava?"}
    F -- "sim" --> G["break — descarta este resultado"]
    F -- "não" --> H{"done?"}
    H -- "sim" --> I["ctl.done() e return"]
    H -- "não" --> J["sink(value)"]
    J --> D
    D -. "excepção" .-> K{"stopped?"}
    K -- "não" --> L["ctl.error(e)"]
    K -- "sim" --> M["silêncio — já tinha sido libertado"]
    G --> N["finally: se stopped e houver iterator.return,<br/>await iterator.return() em best-effort"]
    I --> N
```

O laço **só pára depois de o `next()` em curso resolver**: o aborto não é propagado ao iterador (F34).

## `fromWebSocket`

```mermaid
flowchart TD
    A["subscribe"] --> B{"há WebSocket (injectado ou global)?"}
    B -- "não" --> C["throw: dxjs: no WebSocket available"]
    B -- "sim" --> D["ws = new WS(url, protocols)"]
    D --> E["onopen: se o.open existir, ws.send(JSON.stringify(o.open))<br/>dentro de try — o socket pode já estar a fechar"]
    D --> F["onmessage: se não fechado, sink(parse(String(ev.data)))"]
    D --> G["onerror: ctl.error(new Error('dxjs: WebSocket error'))"]
    D --> H["onclose: closed = true e ctl.done() — um close é terminal"]
    A --> I["unsubscribe: se não fechado, closed = true e ws.close()"]
```

Usa handlers de propriedade, não `addEventListener` (F40).

## `fromEventSource`

```mermaid
flowchart TD
    A["subscribe"] --> B["es = new ES(url)"]
    B --> C["addEventListener(o.event ?? 'message', onMessage)"]
    B --> D["addEventListener('error', onError)"]
    D --> E{"onError: es.readyState"}
    E -- "0 CONNECTING" --> F["IGNORA — está a reconectar;<br/>um blip não pode matar um feed feito para ingerir ATRAVÉS de reconexões"]
    E -- "1 OPEN" --> F
    E -- "2 CLOSED" --> G["ctl.error(new Error('dxjs: EventSource error'))"]
    A --> H["unsubscribe: remove os dois listeners e es.close()"]
```

🟢 `sources.ts:165-173` — com teste dedicado: «a transient error (readyState CONNECTING) does NOT terminate the feed».

## `fromEventTarget`

```mermaid
flowchart LR
    A["addEventListener(event, handler)"] --> B["handler = ev => sink(map(ev))"]
    B --> C["unsubscribe: removeEventListener"]
    C -. "o ctl recebido NUNCA é usado (F39)" .-> D["o feed nunca termina por si"]
```
