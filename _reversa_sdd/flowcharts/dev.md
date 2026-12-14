# Fluxogramas — módulo `dev`

> Arqueólogo, nível `detalhado`. Por função: [`dev-transform.md`](dev-transform.md) · [`dev-hmr.md`](dev-hmr.md) · [`dev-guards.md`](dev-guards.md)

## O ciclo completo de uma edição

```mermaid
sequenceDiagram
    participant E as Editor
    participant W as watcher (node:fs)
    participant S as servidor
    participant B as browser
    B->>S: GET /@dx/hmr?since=7 (fica pendurado até 25 s)
    E->>W: gravação de counter.ts
    W->>S: onFsEvent → debounce 30 ms → recordChanges
    Note over S: versions[counter.ts] = 2 · epoch = 8<br/>changeLog += {8, /@fs…counter.ts, 2}
    S-->>B: 200 {epoch: 8, updates: [{path, version: 2}]}
    B->>B: isTrustedModuleUrl + isValidVersion
    B->>B: disposeCb(data) do registo
    B->>S: import("/@fs…counter.ts?v=2")
    S-->>B: módulo transpilado (dependências com ?v=1, intactas)
    B->>B: createHotContext reata ao MESMO data → o signal sobrevive
    B->>S: GET /@dx/hmr?since=8
```

## O que cada rota faz

```mermaid
flowchart TD
    A["pedido"] --> H{"Host na allowlist?"}
    H -- "não" --> X["403 (DNS rebinding)"]
    H -- "sim" --> R{"pathname"}
    R -- "/@fs/…" --> F["guardas de caminho → esbuild → banner do import.meta.hot"]
    R -- "/@app/…" --> G["guardas de caminho → readFile"]
    R -- "/ · /index.html" --> I["index gerado (htmlResponse do @dxjs/edge)"]
    R -- "/@dx/client.js" --> C["esbuild do client.ts, empacotado"]
    R -- "/@dx/hmr" --> P["long-poll"]
    F --> Z["resposta com DEV_CSP"]
    G --> Z
    I --> Z
    C --> Z
    P --> Z
```

Todas as respostas levam a CSP — o helper `headers()` não tem caminho que a omita. 🟢 `server.ts:86-90`

## Porque é que isto dispensa `eval`

```mermaid
flowchart LR
    A["HMR clássico"] --> B["WebSocket + eval/new Function<br/>exige connect-src ws: e unsafe-eval"]
    C["HMR do dxjs"] --> D["fetch de long-poll → connect-src 'self'"]
    C --> E["import() dinâmico de URL de mesma origem → script-src 'self'"]
    D --> F["a MESMA CSP estrita do produto"]
    E --> F
```

🟢 `client.ts:5-8`, `server.ts:15-17`
