# `canvas` — Design Técnico

> **Unit:** módulo `canvas` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Assinatura | Observação |
|---|---|---|
| `createGraph` | `() => Graph` | `nodes` e `edges` como signals |
| `worldToScreen` / `screenToWorld` | `(v: Viewport, x, y)` | Inversas |
| `portPosition` | `(node, port)` | 🟡 procura por **identidade** |
| `hitTestNode` / `hitTestPort` | `(nodes, wx, wy, r?)` | De trás para a frente |
| `edgePath` | `(graph, edge)` | `null` se faltar um extremo |
| `draw` | `(ctx: Ctx2D, graph, view)` | Subconjunto declarado da API 2D |
| `createInteraction` | `(graph, viewport)` | `pointerDown/Move/Up`, `zoomAt`, `pending` |

```mermaid
flowchart LR
  A["model.ts<br/>signals: nodes · edges"] --> B["geometry.ts<br/>puro, sem DOM"]
  A --> C["render.ts<br/>draw(ctx, graph, view)"]
  B --> C
  A --> D["interaction.ts<br/>pointerDown/Move/Up · zoomAt"]
  B --> D
  D -- "graph.moveNode · graph.connect" --> A
  D -- "viewport.set" --> E["Signal&lt;Viewport&gt;"]
  E --> C
  C --> F["um efeito à volta do draw redesenha na mudança"]
```

As quatro camadas, e **nenhuma com DOM**: é o que torna o pacote testável sem browser. 🟢

## Fluxo Principal

### A55 · Âncora de uma porta (`geometry.ts:50-56`) 🟢

```mermaid
flowchart TD
  A["portPosition(node, port)"] --> B["same = ports do MESMO kind"]
  B --> C["index = same.indexOf(port) — por IDENTIDADE (F53)"]
  C --> D["y = node.y + ((index + 1) / (same.length + 1)) × node.height"]
  D --> E{kind}
  E -- in --> F["x = node.x — bordo esquerdo"]
  E -- out --> G["x = node.x + node.width — bordo direito"]
```

A fórmula `(i+1)/(n+1)` distribui as portas uniformemente **sem** nenhuma encostar ao
canto: com duas portas dão-se os terços, com três os quartos.

### A56 · Hit-test, de cima para baixo (`geometry.ts:40-73`) 🟢

```mermaid
flowchart TD
  A["hitTestNode / hitTestPort"] --> B["itera o array de TRÁS para a frente"]
  B --> C["porque os últimos nós desenham POR CIMA"]
  C --> D{"o ponto está dentro de nodeBounds?"}
  D -- sim --> E["devolve esse nó — o de cima ganha"]
  C --> F{"distância² ≤ raio²?"}
  F -- sim --> G["devolve {node, port}"]
  F -- não --> H["continua"]
```

A distância é comparada **ao quadrado**, sem raiz. O raio está em unidades de mundo
(omissão 8), igual ao desenhado (4): coerentes, mas **ambos encolhem com o zoom** (R127).

### A57 · A curva da aresta (`geometry.ts:86-99`) 🟢

```mermaid
flowchart LR
  A["a = portPosition(origem, porta out)"] --> C["dx = max(40, |b.x − a.x| × 0.5)"]
  B["b = portPosition(destino, porta in)"] --> C
  C --> D["pegas HORIZONTAIS:<br/>c1 = (a.x + dx, a.y) · c2 = (b.x − dx, b.y)"]
  D --> E["fluxo suave da esquerda para a direita,<br/>mesmo com os nós quase colados (o piso de 40)"]
```

### A58 · A máquina do ponteiro (`interaction.ts:55-107`) 🟢

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> connect: pointerDown sobre uma porta OUT
  idle --> drag: pointerDown sobre um nó
  idle --> pan: pointerDown no vazio
  drag --> drag: pointerMove → graph.moveNode(w − offset)
  pan --> pan: pointerMove → viewport.set(+delta de ECRÃ)
  connect --> connect: pointerMove → cursor = mundo (closure, NÃO signal — F48)
  connect --> idle: pointerUp sobre uma porta IN → graph.connect
  connect --> idle: pointerUp noutro sítio → desiste
  drag --> idle: pointerUp
  pan --> idle: pointerUp
```

A ordem do `pointerDown` — porta, depois nó, depois vazio — é o que permite agarrar uma
porta que está desenhada **em cima do próprio nó**. O `offset` do arrasto é guardado em
**mundo** (`w.x − n.x`), por isso o nó não salta para o cursor; o `last` do deslocamento é
guardado em **ecrã**, porque é um delta de pixéis independente do zoom
(`interaction.ts:70`, `:74`).

### A59 · Ampliar à volta de um ponto (`interaction.ts:98-103`) 🟢

```mermaid
flowchart TD
  A["zoomAt(px, py, factor)"] --> B["w = screenToWorld(v, px, py) — que ponto do mundo está sob o cursor"]
  B --> C["zoom = clamp(v.zoom × factor, 0.2, 4)"]
  C --> D["viewport.set({x: px − w.x × zoom, y: py − w.y × zoom, zoom})"]
  D --> E["resolve worldToScreen(w) === (px, py):<br/>o ponto sob o cursor não se mexe"]
```

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| `connect` inválido (auto-laço, porta ausente, direcção errada, duplicado) | `null`, sem lançar (R120) |
| `addNode` com id repetido | **lança** — a única que lança (R123) |
| Extremo da aresta desapareceu | `edgePath` ⇒ `null`; o desenho salta-a (R134) |
| `pointerUp` fora de uma porta `in` | Desiste da ligação, sem efeito (R132) |

## Dependências

**`@dxjs/core`** apenas (signals e efeitos). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Quatro camadas, nenhuma com DOM | `geometry.ts:1-2`, `render.ts:3` | 🟢 |
| `Ctx2D` como subconjunto declarado, para testar com um duplo | `render.ts:8-28` | 🟢 |
| Mutações inválidas devolvem `null`, não lançam | `model.ts:85-96` | 🟢 |
| Id da aresta derivado dos extremos | `model.ts:53-54` | 🟢 |
| Substituir o array em vez de mutar | `model.ts:73-106` | 🟢 |
| Offset em mundo, pan em ecrã | `interaction.ts:70`, `:82` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `nodes` / `edges` | `model.ts` | Signals; cada mutação substitui a referência |
| `mode` / `from` / `cursor` | `interaction.ts` | 🔴 **variáveis de closure, não signals** (F48) |
| `offset` | `interaction.ts` | Em **mundo** |
| `last` | `interaction.ts` | Em **ecrã** |
| `viewport` | fornecido | `zoom` em `[0.2, 4]` |

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F48 — A pré-visualização da ligação nunca é redesenhada.** O `mode`, o `from` e o
  `cursor` são variáveis de *closure*, não signals: durante um `connect`, o `pointerMove`
  só faz `cursor = screenToWorld(…)`, sem escrever signal nenhum. **Medido:** com um efeito
  a ler `nodes()`, `edges()` e `pending()`, dois `pointerMove` durante uma ligação deram
  **0 redesenhos**, embora o `pending()` já devolvesse o cursor novo. O tipo
  `PendingConnection` existe explicitamente «for a preview» e o `pending()` está na
  interface pública; um renderizador reactivo — o padrão que o próprio pacote recomenda,
  «wrapping `draw` in an effect redraws on change» — **nunca mostra o fio a ser arrastado**.
- 🔴 **F49 — `removeNode` e `load` escrevem dois signals sem `batch`.** **Medido:** um
  `removeNode` sobre um nó com uma aresta fez o efeito do renderizador correr **duas vezes**
  — a primeira com o nó já fora e a aresta ainda lá. O `@dxjs/stream` declara a disciplina
  da casa («ALL state writes happen inside ONE untrack+batch») e aqui não há um único
  `batch`. O estado intermédio é inofensivo para o desenho (o `edgePath` dá `null`), mas é
  um frame desperdiçado e um precedente que a casa já resolveu noutro sítio.
- 🟡 **F50 — `updateNode` que tira portas deixa arestas penduradas.** O `patch` inclui
  `ports` e, ao contrário do `removeNode`, não há limpeza. O sintoma é invisível até alguém
  serializar o grafo ou contar arestas.
- 🟡 **F51 — `load()` não valida nada:** aceita ids duplicados, arestas para nós
  inexistentes e direcção inválida — tudo o que o `addNode` e o `connect` recusam. É a porta
  de entrada da persistência, ou seja, exactamente onde chega estado não validado.
- 🟡 **F52 — `toJSON()` é uma cópia rasa.** `{...n}` **partilha o array `ports` e o `data`**
  com o grafo vivo: `toJSON().nodes[0].ports.push(...)` corrompe o modelo.
- 🟡 **F53 — `portPosition` procura por identidade.** `same.indexOf(port)` dá `-1` para uma
  porta equivalente mas não idêntica, e `(-1+1)/(n+1) = 0` põe a âncora **no bordo superior
  do nó**, em silêncio. É pública e recebe `(node, port)` soltos.
- 🟡 **F54 — O id da aresta pode colidir.** Nada é escapado: um nó `a:b` com porta `c`
  produz o mesmo id que um nó `a` com porta `b:c`, e a colisão faz o `connect` devolver
  `null` como se fosse duplicado.
- 🟡 **F55 — `zoomAt` não valida o factor.** `clamp(v.zoom * NaN, 0.2, 4)` propaga `NaN`
  (`Math.min(4, NaN)` é `NaN`) e o viewport fica inteiro a `NaN`: a partir daí nada se
  desenha e não há erro nenhum.

> **Hipótese refutada, para registo:** supus que os mutadores do `model.ts` — que leem
> `nodes()`/`edges()` em vez de `peek()`, ao contrário da disciplina do `@dxjs/stream` —
> provocassem um ciclo de auto-disparo quando chamados dentro de um efeito.
> **Medido: não provocam.** Um efeito que chama `addNode` correu **uma só vez**; o núcleo
> não reenfileira um efeito por causa da sua própria escrita. A ausência de `untrack`
> continua a ser divergência de estilo, não defeito. 🟢
