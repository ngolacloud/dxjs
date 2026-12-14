# `streamFeed` — o buffer reactivo

🟢 `feed.ts:60-193`

## `fold` — as duas formas de dobrar um lote

```mermaid
flowchart TD
    A["fold(current, incoming)"] --> B{"o.key definido?"}
    B -- "não" --> C["return current.concat(incoming)"]
    C --> C2["ordem de chegada · sem limite se não houver window (F36)"]
    B -- "sim" --> D["next = current.slice()"]
    D --> E["indexByKey construído sobre current — O(n) por flush"]
    E --> F["para cada item do lote, POR ORDEM DE CHEGADA"]
    F --> G{"indexByKey tem a chave?"}
    G -- "sim" --> H["next[at] = item (last-write-wins)"]
    G -- "não" --> I["next.push(item) e regista o índice"]
    H --> F
    I --> F
    F --> J{"o.order?"}
    J -- "sim" --> K["next.sort(order) — estável"]
    J -- "não" --> L["mantém a ordem de inserção"]
```

## `flush` — tudo numa transacção

```mermaid
flowchart TD
    A["flush()"] --> B{"stopped OU paused.peek() OU pending vazio?"}
    B -- "sim" --> C["return — nada acontece"]
    B -- "não" --> D["incoming = pending · pending = [] (troca antes de escrever)"]
    D --> E["untrack(() => batch(() => {"]
    E --> F["next = fold(items.peek(), incoming)"]
    F --> G{"window definida e next.length > window?"}
    G -- "sim" --> H["evicted = next.length - window"]
    H --> I["next.splice(0, evicted) — corta pela FRENTE"]
    I --> J["dropped.set(dropped.peek() + evicted)"]
    G -- "não" --> K["segue"]
    J --> L["items.set(next) — referência nova"]
    K --> L
    L --> M["lastBatch.set(incoming)"]
    M --> N["}))"]
```

Trocar `pending` por um array novo **antes** de escrever evita perder o que chegar durante o próprio flush. 🟢 `feed.ts:103-104`

## `pause` · `resume` · `clear` · `stop`

```mermaid
flowchart TD
    A["pause()"] --> B["paused.set(true) — o push continua a encher o pendente,<br/>com contrapressão aplicada"]
    C["resume()"] --> D["paused.set(false)"]
    D --> E["flush() imediato — reflecte o acumulado"]
    F["clear()"] --> G["pending = []"]
    G --> H["untrack(() => items.set([]))"]
    H --> I["dropped PRESERVADO (documentado) · lastBatch TAMBÉM (F41)"]
    J["stop()"] --> K{"já parado?"}
    K -- "sim" --> L["return — idempotente"]
    K -- "não" --> M["stopped = true · scheduler.cancel() · unsub()"]
```

## A reconciliação do `unsub` (A47)

```mermaid
sequenceDiagram
    participant F as streamFeed
    participant S as fonte síncrona
    F->>F: let unsub = () => {} (placeholder, antes do subscribe)
    F->>S: subscribe(push, ctl)
    S->>F: ctl.done() AINDA DENTRO do subscribe
    F->>F: flush() + stop() → chama o PLACEHOLDER
    S-->>F: subscribe devolve o unsub real
    F->>F: unsub = real (órfão: o stop já passou)
    F->>F: if (stopped) unsub() ← liberta-o agora
```

Sem esta reconciliação, uma fonte que termina sincronamente deixava o recurso real por libertar. Tem teste próprio: «synchronous terminal during subscribe() still releases the source's unsubscribe». 🟢 `feed.ts:170-181`, `test/feed.test.ts:224`
