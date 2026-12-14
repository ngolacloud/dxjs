# `createController` — o controlador de ponteiro

🟢 `interaction.ts:39-107`

## A máquina de estados

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> connect: pointerDown numa porta OUT
    idle --> drag: pointerDown num nó
    idle --> pan: pointerDown no vazio
    drag --> drag: pointerMove → graph.moveNode(w.x − offset.x, w.y − offset.y)
    pan --> pan: pointerMove → viewport.set(x + Δpx, y + Δpy, mesmo zoom)
    connect --> connect: pointerMove → cursor = screenToWorld(...)
    connect --> idle: pointerUp numa porta IN → graph.connect
    connect --> idle: pointerUp noutro sítio → desiste
    drag --> idle: pointerUp
    pan --> idle: pointerUp
```

O `pointerUp` repõe sempre `mode = "idle"`, `nodeId = null` e `from = null`, qualquer que tenha sido o modo. 🟢 `interaction.ts:94-96`

## Porque é que o `offset` é em mundo e o `last` em ecrã

```mermaid
flowchart TD
    A["arrastar um nó"] --> B["offset = ponto em mundo − canto do nó"]
    B --> C["moveNode(w − offset): o nó segue o cursor<br/>SEM saltar para debaixo dele"]
    D["deslocar a tela"] --> E["last = pixéis de ECRÃ"]
    E --> F["viewport.x += px − last.x"]
    F --> G["um pixel de rato é um pixel de tela,<br/>seja qual for o zoom"]
```

🟢 `interaction.ts:70`, `:74`, `:79`, `:82`

## `zoomAt` — o ponto sob o cursor fica quieto

```mermaid
flowchart TD
    A["zoomAt(px, py, factor)"] --> B["w = screenToWorld(v, px, py)"]
    B --> C["zoom = clamp(v.zoom × factor, minZoom 0.2, maxZoom 4)"]
    C --> D["x = px − w.x × zoom · y = py − w.y × zoom"]
    D --> E["worldToScreen(novo viewport, w) === (px, py)"]
    C -.-> F["⚠ factor NaN propaga: Math.min(4, NaN) é NaN (F55)"]
```

## A pré-visualização que não chega ao ecrã (F48)

```mermaid
flowchart TD
    A["pointerMove em modo connect"] --> B["cursor = screenToWorld(...)"]
    B --> C["cursor é uma VARIÁVEL de closure"]
    C --> D["nenhum signal foi escrito"]
    D --> E["nenhum efeito é notificado"]
    E --> F["o effect() à volta do draw não volta a correr"]
    F --> G["o fio arrastado nunca aparece,<br/>embora pending() já devolva o cursor novo"]
```

**Medido:** dois `pointerMove` durante uma ligação → **0 redesenhos**, com `pending()` a devolver `{from: {node: 'a', port: 'o'}, cursor: {x: 180, y: 50}}`. 🟢
