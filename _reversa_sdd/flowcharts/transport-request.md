# Fluxograma — `request()` do cliente REST

> `packages/transport/src/rest.ts:121` · resiliência, idempotência e o portão H4 num só ciclo.

## Preparação (uma vez por chamada)

```mermaid
flowchart TD
    A["request(method, path, body, opts)"] --> B["f = opts.fetch ?? options.fetch ?? fetch"]
    B --> C["timeout/retries/backoff: opts → options → 0"]
    C --> D["url = buildUrl(base, path, opts.query)"]
    D --> E["headers = { content-type: application/json }"]
    E --> F{"options.auth() devolveu token?"}
    F -- "sim" --> G{"isTrustedOrigin(base, url)?"}
    G -- "sim" --> H["headers.authorization = Bearer … (H4)"]
    G -- "não" --> I["NÃO anexa"]
    F -- "não" --> I
    H --> J["Object.assign(headers, options.headers())"]
    I --> J
    J --> K["Object.assign(headers, opts.headers)<br/>⚠ F15: funde DEPOIS da verificação de origem"]
    K --> L["canRetry = opts.idempotent ?? (método idempotente OU Idempotency-Key)"]
    L --> M["maxRetries = canRetry ? retries : 0"]
```

## Ciclo de tentativas

```mermaid
flowchart TD
    A["attempt = 0"] --> B["sig = attemptSignal(opts.signal, timeout)"]
    B --> C["res = await f(url, init)"]
    C --> D["text = await res.text()"]
    D --> E{"text vazio?"}
    E -- "sim" --> F["data = null"]
    E -- "não" --> G["tenta JSON.parse; falhando, data = text"]
    F --> H{"res.ok?"}
    G --> H
    H -- "sim" --> I["devolve data"]
    H -- "não" --> J{"attempt < maxRetries<br/>e status é 5xx/429/408?"}
    J -- "sim" --> K["backoffDelay(backoff, attempt+1, opts.signal)<br/>← espera interrompível"]
    K --> L["attempt++ e repete"]
    J -- "não" --> M["lança httpError(status, data)"]
    C -- "lançou" --> N{"é HttpError?"}
    N -- "sim" --> O["re-lança tal como está"]
    N -- "não" --> P{"opts.signal.aborted?"}
    P -- "sim" --> Q["re-lança: o aborto do chamador é FINAL"]
    P -- "não" --> R{"attempt < maxRetries?"}
    R -- "sim" --> K
    R -- "não" --> S["re-lança o erro de rede/timeout"]
```

## Matriz de decisão da repetição

| Situação | Repete? | Porquê |
|---|:--:|---|
| `GET` com erro de rede | ✓ | método idempotente |
| `GET` com 404 | ✗ | 4xx não transitório |
| `GET` com 503 | ✓ | `retriableStatus` |
| `POST` com erro de rede | ✗ | reenvio arrisca escrita dupla |
| `POST` com `Idempotency-Key` | ✓ | o servidor sabe deduplicar |
| `POST` com `idempotent: true` | ✓ | opção explícita do chamador |
| `PUT` com `idempotent: false` | ✗ | o chamador proibiu |
| qualquer um, `opts.signal` abortado | ✗ | cancelamento é final |
| timeout da tentativa | ✓ (se houver orçamento) | cancela uma tentativa, não a chamada |

🟢 `rest.ts:97-106`, `:142-179`
