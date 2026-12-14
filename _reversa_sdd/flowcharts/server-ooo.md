# `oooChunks` — streaming fora de ordem

🟢 `render.ts:341-495`

## Fase 1 — o shell, com buracos

```mermaid
flowchart TD
    A["renderTemplateCollecting(view, o, boundaries)"] --> B["percorre strings e valores, como renderToString"]
    B --> C{"encontrou um Suspense?"}
    C -- "sim" --> D["id = próximo inteiro"]
    D --> E["boundaries.push({id, load})"]
    E --> F["emite &lt;dxs-slot data-dxs=id&gt;fallback&lt;/dxs-slot&gt;"]
    C -- "não" --> G["segue as mesmas regras do SSR síncrono"]
    F --> H["shell completo"]
    G --> H
    H --> I["yield do shell INTEIRO de uma vez<br/>o browser pinta já alguma coisa"]
```

## Fase 2 — a piscina de concorrência

```mermaid
flowchart TD
    A["waiting = fila de fronteiras · pool = Set de promessas"] --> B["fill()"]
    B --> C{"pool.size &lt; concurrency (8) e waiting não vazio?"}
    C -- "sim" --> D["b = waiting.shift()"]
    D --> E["ref = loadBounded(b.load, o)<br/>.then(v → {id, ok: true, v})<br/>.catch(e → {id, ok: false, e})<br/>.then(s → ({...s, ref}))"]
    E --> F["pool.add(ref)"]
    F --> C
    C -- "não" --> G{"pool vazia e waiting vazia?"}
    G -- "sim" --> H["fim do stream"]
    G -- "não" --> I["s = await Promise.race(pool)"]
    I --> J["pool.delete(s.ref) — remove-se a si própria"]
    J --> K{"s.ok?"}
    K -- "sim" --> L["renderCollecting(s.v, o, waiting)"]
    L --> M["Suspense ANINHADO descoberto aqui<br/>volta para waiting (R67)"]
    M --> N["yield &lt;template data-dxs-content=id&gt;…&lt;/template&gt;"]
    K -- "não" --> O["não emite NADA<br/>o slot fica com o fallback do shell (R68)"]
    N --> B
    O --> B
```

O `ref` auto-referenciado (`let ref!: Promise<Settled>`, atribuído antes de o corpo assíncrono correr) existe só para a promessa se poder remover da piscina quando ganha a corrida. 🟢 `render.ts:445-455`

## Fase 3 — a troca, no cliente

🟢 `stream-client.ts:13-66`

```mermaid
flowchart TD
    A["installStreamClient(root?)"] --> B{"resolveRoot deu document?"}
    B -- "não" --> C["devolve () =&gt; {}"]
    B -- "sim" --> D["swapStreamSlots(scope)<br/>passagem inicial: apanha o que já chegou"]
    D --> E{"há MutationObserver?"}
    E -- "não" --> F["devolve () =&gt; {} — fica só com a passagem inicial,<br/>nada do que chegar depois é trocado"]
    E -- "sim" --> G["observer sobre scope.documentElement, {childList, subtree}"]
    G --> H{"nó adicionado: TEMPLATE com data-dxs-content?"}
    H -- "sim" --> I["swapStreamTemplate(tpl, scope)"]
    H -- "não" --> G
    I --> J["id = tpl.getAttribute('data-dxs-content')"]
    J --> K{"achou dxs-slot[data-dxs=id]?"}
    K -- "sim" --> L["slot.replaceChildren(tpl.content.cloneNode(true))"]
    K -- "não" --> M["nada é trocado"]
    L --> N["tpl.remove() — INCONDICIONAL"]
    M --> N
    N --> O["devolve !!slot — e o observer ignora o valor (F20)"]
```

Nem `eval`, nem script inline, nem `innerHTML` com dados: só `querySelector` e `replaceChildren`. O ficheiro é empacotado pelo consumidor e carregado com `script-src 'self'`. 🟢 `stream-client.ts:1-11`
