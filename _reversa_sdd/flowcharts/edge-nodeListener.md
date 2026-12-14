# `nodeListener` — a ponte para `node:http`

🟢 `edge.ts:111-147`

```mermaid
flowchart TD
    A["listener(req, res)"] --> B["chunks = []"]
    B --> C["req.on('data') → chunks.push(chunk)"]
    C -.-> C2["⚠ sem tecto de tamanho (F45)"]
    A --> D["req.on('error') → 400 e end()"]
    A --> E["req.on('end')"]
    E --> F["body = chunks.length ? Buffer.concat(chunks) : Uint8Array(0)"]
    F --> G["try { request = toWebRequest(req, body) }"]
    G -- "lança" --> H["400 — rede de segurança para um URL que escape à guarda do Host (L10)"]
    G -- "ok" --> I["handler(request)"]
    I -- "resolve" --> J["res.statusCode = response.status"]
    J --> K["response.headers.forEach((v, k) => res.setHeader(k, v))"]
    K -.-> K2["⚠ setHeader SUBSTITUI: vários Set-Cookie colapsam num só (F44)"]
    K --> L["buffer = Buffer.from(await response.arrayBuffer())"]
    L -.-> L2["⚠ espera pelo ÚLTIMO byte: o streaming morre aqui (F42)"]
    L --> M["res.end(buffer)"]
    I -- "rejeita" --> N{"headersSent?"}
    N -- "não" --> O["statusCode = 500"]
    N -- "sim" --> P["só end()"]
```

## `toWebRequest`

```mermaid
flowchart TD
    A["toWebRequest(message, body)"] --> B["origin = originFromHeaders(message.headers)"]
    B --> C["url = origin + (message.url ?? '/')"]
    C --> D["copia TODOS os cabeçalhos"]
    D --> E{"valor é array?"}
    E -- "sim" --> F["headers.append por cada — preserva repetidos à ENTRADA"]
    E -- "não" --> G["headers.set"]
    F --> H{"método tem corpo e body.byteLength > 0?"}
    G --> H
    H -- "sim" --> I["init.body = body"]
    H -- "não" --> J["sem corpo — GET e HEAD nunca o levam"]
    I --> K["new Request(url, init)"]
    J --> K
```

Repare na assimetria: **à entrada** os cabeçalhos repetidos são preservados com `append`; **à saída** são colapsados com `setHeader` (F44). 🟢 `edge.ts:86-94` vs `:137`

## O que a medição mostrou

| Medição | Resultado |
|---|---|
| Primeiro byte de um corpo em stream (pedaços a 0 ms e a 400 ms) | **442 ms** |
| Fim da resposta | **443 ms** |
| Primeira leitura do cliente | trouxe **os dois pedaços juntos** |
| Resposta com `set-cookie: a=1` e `set-cookie: b=2` | o cliente recebeu **só `b=2`** |
