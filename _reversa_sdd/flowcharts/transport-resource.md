# Fluxograma — `resource(fetcher, options)`

> `packages/transport/src/resource.ts:22` · valor assíncrono atado ao dono do componente.

```mermaid
flowchart TD
    A["resource(fetcher, options)"] --> B["data/loading/error = signals"]
    B --> C["canRetry = options.idempotent ?? true ← leitura por omissão (M8)"]
    C --> D["effect(() => run())"]
    D --> E["run(): my = ++gen"]
    E --> F{"havia controller?"}
    F -- "sim" --> G["controller.abort() — mata o pedido anterior"]
    F -- "não" --> H["segue"]
    G --> I["controller = new AbortController()"]
    H --> I
    I --> J["untrack: loading = true · error = undefined<br/>← senão o efeito dependia do próprio estado"]
    J --> K["attempt(0)"]
    K --> L["fetcher(attemptSignal(outer, timeout) ?? outer)"]
    L -- "resolveu" --> M{"my !== gen ou outer.aborted?"}
    M -- "sim" --> N["DESCARTA — resposta velha não escreve"]
    M -- "não" --> O["data.set(v) · loading = false"]
    L -- "rejeitou" --> P{"my !== gen ou outer.aborted?"}
    P -- "sim" --> N
    P -- "não" --> Q{"n < retries?"}
    Q -- "sim" --> R["backoffDelay(backoff, n+1)<br/>⚠ F17: sem sinal → o temporizador não é cancelado"]
    R --> S{"my === gen e não abortado?"}
    S -- "sim" --> T["attempt(n+1)"]
    S -- "não" --> N
    Q -- "não" --> U["error.set(e) · loading = false"]
    D --> V["onCleanup: gen++ e controller.abort()"]
```

## Como a reactividade entra

O `fetcher` é chamado **sincronamente** dentro do `effect`, por isso qualquer signal que ele leia nesse momento vira dependência: mudá-lo re-corre o `run`, que aborta o pedido anterior e começa outro. As escritas de estado estão dentro de `untrack` para que o recurso não dependa de si próprio. 🟢 `resource.ts:45-49`, `:75-78`

## Dois cancelamentos, propósitos diferentes

| Sinal | Origem | Efeito |
|---|---|---|
| `outer` (`controller.signal`) | `refetch()`, nova corrida do efeito, desmontagem | cancela **o recurso**: nenhuma tentativa seguinte |
| `attemptSignal(outer, timeout)` | tecto de tempo por tentativa | cancela **uma tentativa**; a repetição continua enquanto houver orçamento |

🟢 `resource.ts:50-53`
