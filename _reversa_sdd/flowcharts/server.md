# Fluxogramas — módulo `server`

> Arqueólogo, nível `detalhado`. Por função: [`server-renderToString.md`](server-renderToString.md) · [`server-streamChild.md`](server-streamChild.md) · [`server-ooo.md`](server-ooo.md) · [`server-hydrate.md`](server-hydrate.md)

## As três estratégias de renderização

```mermaid
flowchart TD
    V["view: TemplateResult de @dxjs/dom"] --> D{"que entrada?"}
    D -- "renderToString" --> S1["string de uma vez<br/>Suspense mostra o fallback"]
    D -- "renderToStringAsync / Chunks / Stream" --> S2["ordem do documento<br/>cada Suspense é aguardado"]
    D -- "renderToChunksOOO / StreamOOO" --> S3["shell primeiro, buracos depois<br/>ordem de chegada"]
    S1 --> H{"hydratable?"}
    S2 --> H
    S3 --> H
    H -- "não" --> X["HTML final, nada a ligar no cliente"]
    H -- "sim" --> Y["HTML com marcadores<br/>comentários dx:i e atributos data-dxh-i"]
    Y --> Z["hydrate(view, host) no cliente<br/>liga a reactividade aos nós existentes"]
    S3 --> W["installStreamClient()<br/>troca os slots à medida que os templates chegam"]
```

## O ciclo completo do fora de ordem

```mermaid
sequenceDiagram
    participant A as App (servidor)
    participant N as Rede
    participant B as Browser
    A->>N: shell com &lt;dxs-slot data-dxs=1&gt;a carregar…&lt;/dxs-slot&gt;
    N->>B: pinta já o shell
    B->>B: installStreamClient() troca o que ja chegou e arma o MutationObserver (documentElement)
    Note over A: fronteira 1 resolve (piscina de 8)
    A->>N: &lt;template data-dxs-content=1&gt;…&lt;/template&gt;
    N->>B: o observer vê o template
    B->>B: replaceChildren do slot 1 e remove o template
    Note over A: fronteira 2 expira aos 30 s
    A--xN: nada é emitido
    Note over B: o slot 2 fica com o fallback — degradação, não truncagem
```

## Onde cada guarda de segurança aparece

```mermaid
flowchart LR
    subgraph SSR["render.ts"]
        R1["rawtext: interpolação RECUSADA"]
        R2["@event e ref: cortados antes de desembrulhar"]
        R3[".innerHTML etc: cortados por inteiro"]
        R4["on* sem @: cortado"]
        R5["href/src: sanitizeUrl + escape"]
    end
    subgraph HYD["hydrate.ts"]
        H2["@event e ref: ligados agora"]
        H3[".innerHTML etc: cortados (mesma guarda)"]
        H4["on* sem @: cortado"]
        H5["href/src: sanitizeUrl + escape"]
    end
    R1 -. "nunca tem par no cliente" .-> HYD
    R2 --> H2
    R3 --> H3
    R4 --> H4
    R5 --> H5
```

As guardas M1, M2 e H1 existem **dos dois lados** e com a mesma decisão, para que o HTML do servidor e o DOM depois da hidratação não divirjam. 🟢 `render.ts:140-162`, `hydrate.ts:82-106`
