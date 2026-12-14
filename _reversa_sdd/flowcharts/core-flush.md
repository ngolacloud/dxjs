# Fluxograma — `flush()`

> `packages/core/src/graph.ts:286` · o escalonador. Sem `setTimeout`, sem microtarefas: é síncrono.

```mermaid
flowchart TD
    A["flush()"] --> B{"já a drenar, ou dentro de batch?"}
    B -- "sim" --> C["devolve já — reentrância protegida"]
    B -- "não" --> D["flushing = true · firstError = ø"]
    D --> E["i = 0"]
    E --> F{"i < queue.length?"}
    F -- "não" --> K
    F -- "sim" --> G{"i > 1 000 000?"}
    G -- "sim" --> H["lança: dxjs: potential infinite update loop"]
    G -- "não" --> I["node = queue[i] · node.queued = false"]
    I --> J{"node.disposed?"}
    J -- "sim" --> E2["salta"]
    J -- "não" --> L["try: updateIfNecessary(node)"]
    L -- "lançou" --> M["guarda só o PRIMEIRO erro<br/>e CONTINUA a drenar"]
    L -- "correu" --> E2
    M --> E2
    E2 --> N["i++"]
    N --> F
    K["finally: queue.length = 0 · flushing = false"] --> O{"houve erro?"}
    O -- "sim" --> P["re-lança o primeiro — depois da fila drenada"]
    O -- "não" --> Q["fim"]
```

## Porque é que a fila é drenada até ao fim

Está escrito no comentário e é a razão de ser do isolamento por efeito: se um efeito que rebenta abortasse o `flush`, os efeitos atrás dele ficariam para sempre com `queued = true` e estado `DIRTY`. A partir daí, **todo** `markStale`/`enqueue` futuro sobre eles seria uma não-operação — a aplicação congelava em silêncio, sem erro visível. 🟢 `graph.ts:288-294`

| Propriedade | Valor |
|---|---|
| Ordem | FIFO pela ordem de `enqueue` |
| Reentrância | bloqueada por `flushing` |
| Sob `batch` | não corre; o `batch` chama `flush` no `finally` ao sair do nível 0 |
| Erros | o primeiro é relançado **depois** da drenagem; os restantes são engolidos |
| Nós dispostos | saltados, mas já tinham `queued = false` |
