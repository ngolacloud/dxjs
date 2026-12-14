# Fluxogramas — módulo `seiva`

> Arqueólogo, nível `detalhado`.

## `toSeivaError` — a cadeia de reconhecimento

```mermaid
flowchart TD
    A["valor lançado"] --> B{"isObj && name === 'SeivaError'?"}
    B -- sim --> C["devolve TAL E QUAL — sem validar kind nem retryable (F94)"]
    B -- não --> D{"name === 'HttpError' && typeof status === 'number'?"}
    D -- sim --> E["kindFromStatus(status)"]
    E --> F["code = body.code ?? body.type<br/>fields = extractFields(body)<br/>traceId = body.trace_id ?? body.traceId<br/>retryable = kind é server ou rate-limit"]
    D -- não --> G{"name === 'ConnectError' || 'GrpcError'?"}
    G -- sim --> H["code = str(e.code) ?? String(e.code)"]
    H --> I["CONNECT_KIND[code] ?? 'unknown'"]
    I --> J["código NUMÉRICO do @dxjs/edge<br/>→ '7', '14' → nunca case → unknown (F89)"]
    G -- não --> K{"name === 'AbortError' || 'TypeError'?"}
    K -- sim --> L["kind 'network'<br/>retryable = (name === 'TypeError')"]
    L --> M["um bug de programação<br/>vira rede retentável (F90)"]
    K -- não --> N["kind 'unknown', retryable false"]
    F --> O["make(): new Error + 8 campos"]
    I --> O
    L --> O
    N --> O
```

## `extractFields` — três formas, uma precedência

```mermaid
flowchart TD
    A["body"] --> B{"isObj?"}
    B -- não --> Z["undefined"]
    B -- sim --> C["src = (isObj(body.fields) && body.fields)<br/>|| (isObj(body.errors) && body.errors)"]
    C --> D{"src?"}
    D -- sim --> E["por cada entrada: Array ? primeira : valor"]
    E --> F{"alguma mensagem?"}
    F -- sim --> G["Record<campo, mensagem>"]
    F -- não --> Z
    D -- não --> H{"Array.isArray(body.invalid)?"}
    H -- sim --> I["{field, message ?? 'invalid'}"]
    I --> G
    H -- não --> Z
    N["fields: {} é objecto → ganha → devolve undefined<br/>e errors NUNCA é lido (F93)"] -.-> C
```

## `liveInvalidation` — e onde o fio se parte

```mermaid
flowchart TD
    A["liveInvalidation(transport, método, client, toKeys, options)"] --> B["new AbortController()"]
    B --> C["ctx = {...options.ctx, signal}"]
    C --> D["void (async () => ...)() — promessa DESCARTADA"]
    D --> E["for await (event of transport.serverStream(método, req ?? {}, ctx))"]
    E --> F["por cada chave de toKeys(event): void client.invalidate(key)"]
    F --> E
    E -. "lança" .-> G["catch { } — engole abortada, terminada e REBENTADA"]
    G --> H["a invalidação viva acaba aqui:<br/>sem reabertura, sem onError, sem estado (F91)"]
    A --> I["onCleanup(stop)"]
    I --> J{"há CurrentScope?"}
    J -- sim --> K["aborta no dispose do owner"]
    J -- "não (fora de createRoot/mount)" --> L["no-op SILENCIOSO — a subscrição fica viva (F92)"]
    A --> M["devolve { stop }"]
```

## A prova do ADR 0001 (5.º teste)

```mermaid
flowchart LR
    A["a MESMA função createAccount"] --> B["openapiClient(doc, withInterceptors(adaptador, seivaErrors()))"]
    B --> C["restAdapter + fetch falso → HTTP 422"]
    B --> D["embeddedAdapter → lança o mesmo envelope em processo"]
    C --> E["SeivaError: kind validation, fields {name: 'is required'}"]
    D --> E
    E --> F["deepEqual(remote.fields, embedded.fields) ✓"]
```
