# Fluxogramas — módulo `canvas`

> Arqueólogo, nível `detalhado`. Por função: [`canvas-interaction.md`](canvas-interaction.md)

## As quatro camadas

```mermaid
flowchart TD
    subgraph M["model.ts — estado"]
        M1["signal nodes: GraphNode[]"]
        M2["signal edges: Edge[]"]
    end
    subgraph G["geometry.ts — puro"]
        G1["screenToWorld / worldToScreen"]
        G2["hitTestNode / hitTestPort"]
        G3["portPosition"]
        G4["edgePath / boundingBox"]
    end
    subgraph R["render.ts — Canvas 2D"]
        R1["draw(ctx, graph, view, options)"]
    end
    subgraph I["interaction.ts — ponteiro"]
        I1["pointerDown/Move/Up"]
        I2["zoomAt"]
        I3["pending()"]
    end
    M --> G
    M --> R
    G --> R
    M --> I
    G --> I
    I -- "moveNode · connect" --> M
    I -- "viewport.set" --> V["Signal&lt;Viewport&gt;"]
    V --> R
    R --> E["um effect() à volta do draw redesenha na mudança"]
```

## Um clique, do pixel ao modelo

```mermaid
sequenceDiagram
    participant U as rato
    participant C as controller
    participant GE as geometry
    participant GR as graph
    U->>C: pointerDown(px, py)
    C->>GE: screenToWorld(viewport, px, py)
    GE-->>C: ponto em mundo
    C->>GE: hitTestPort(nodes, w, raio 8)
    alt acertou numa porta OUT
        C->>C: mode = connect · from = {node, port}
    else
        C->>GE: hitTestNode(nodes, w)
        alt acertou num nó
            C->>C: mode = drag · offset = w − n (em MUNDO)
        else
            C->>C: mode = pan · last = (px, py) em ECRÃ
        end
    end
    U->>C: pointerUp(px, py)
    alt mode === connect
        C->>GE: hitTestPort no ponto de largada
        C->>GR: connect(from, to) se a porta for IN
        GR-->>C: Edge ou null (auto-laço, direcção, duplicado)
    end
```

## O desenho, por camadas

```mermaid
flowchart TD
    A["draw(ctx, graph, view, options)"] --> B["w, h de ctx.canvas ?? options ?? 0"]
    B --> C["clearRect(0, 0, w, h)"]
    C --> D["save() · translate(view.x, view.y) · scale(zoom, zoom)"]
    D --> E["ARESTAS: strokeStyle = theme.edge · lineWidth 2"]
    E --> F["por aresta: edgePath → se null, salta (R134)"]
    F --> G["beginPath · moveTo · bezierCurveTo · stroke"]
    G --> H["NÓS: rect → fill (theme.node) → stroke (theme.nodeBorder, lineWidth 1)"]
    H --> I["RÓTULO: 13px system-ui em (x+8, y+16)"]
    I --> J["PORTAS: arc de raio 4 em cada portPosition"]
    J --> K["restore()"]
```

Tudo dentro do `save`/`restore`, logo o estado do contexto do chamador não é alterado. 🟢 `render.ts:58`, `:97`
