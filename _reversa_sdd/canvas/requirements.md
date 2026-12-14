# `canvas` — `@dxjs/canvas`

> **Unit:** módulo `canvas` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

Um editor de grafos de nós — nós com portas, arestas curvas, arrastar, ligar, deslocar e
ampliar — construído em **quatro camadas das quais nenhuma toca no DOM**. É essa divisão
que o torna testável sem browser: a geometria é pura, o modelo são signals, o renderizador
depende **só de um subconjunto declarado** da API Canvas 2D (`Ctx2D`), e o controlador de
ponteiro opera sobre coordenadas sintéticas. 🟢

`packages/canvas` · 5 ficheiros, 449 linhas · 4 ficheiros de teste · depende de
`@dxjs/core` · referência de desenho `DESIGN.md` §13 (F5) · **ninguém o importa
directamente** (fan-in 1 por via do `shell`). 🟢

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `geometry.ts` | 112 | geometria pura: transformações, hit-test, curva da aresta, caixa envolvente |
| `model.ts` | 108 | o grafo reactivo: nós, portas, arestas, serialização |
| `interaction.ts` | 108 | controlador de ponteiro: arrastar, ligar, deslocar, ampliar |
| `render.ts` | 98 | desenho em Canvas 2D |
| `index.ts` | 23 | superfície pública |

## Responsabilidades

- Manter o grafo como estado reactivo, com mutações que substituem arrays. 🟢
- Converter entre mundo e ecrã, e responder a «o que está debaixo deste ponto». 🟢
- Desenhar o grafo num contexto 2D, sem conhecer o elemento `<canvas>`. 🟢
- Traduzir eventos de ponteiro em arrasto, ligação ou deslocamento. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R120 | **Uma aresta liga sempre `out` → `in`.** Auto-laço, porta inexistente, direcção errada ou duplicado devolvem `null` — **nunca lançam** | 🟢 |
| R121 | **O id da aresta é derivado dos extremos** (`from.node:from.port->to.node:to.port`); é isso que torna o duplicado detectável | 🟢 |
| R122 | **Remover um nó remove as arestas que lhe tocam**, dos dois lados | 🟢 |
| R123 | **`addNode` recusa um id duplicado com excepção** — a única operação do modelo que lança | 🟢 |
| R124 | **Toda a mutação substitui o array** (referência nova), nunca muta em sítio: é o que faz a igualdade do signal notificar | 🟢 |
| R125 | **Portas `in` no bordo esquerdo, `out` no direito**, distribuídas por `(i+1)/(n+1)` da altura — nenhuma encosta ao canto | 🟢 |
| R126 | **O hit-test devolve o de cima:** itera de trás para a frente, porque os últimos elementos desenham por cima | 🟢 |
| R127 | **O raio do hit-test das portas está em unidades de mundo** (omissão 8), tal como o raio desenhado (4) — coerentes, mas ambos encolhem com o zoom | 🟢 |
| R128 | **A curva usa pegas horizontais** com `dx = max(40, \|Δx\| × 0.5)`: o piso garante curvatura mesmo com os nós colados | 🟢 |
| R129 | **A ordem de desenho é arestas, depois nós, portas e rótulo** — as arestas passam por baixo | 🟢 |
| R130 | **O renderizador depende só do subconjunto `Ctx2D` declarado**, o que o torna testável com um duplo que grava chamadas | 🟢 |
| R131 | **A ordem do `pointerDown` é porta → nó → vazio**, para uma porta desenhada sobre o nó continuar agarrável | 🟢 |
| R132 | **Só se começa a ligar a partir de uma porta `out` e só se fecha numa `in`**; largar noutro sítio desiste sem efeito | 🟢 |
| R133 | **O zoom é limitado a `[0.2, 4]`** e mantém fixo o ponto de ecrã sob o cursor | 🟢 |
| R134 | **`edgePath` devolve `null` se um extremo desapareceu**, e o desenho salta a aresta em vez de rebentar | 🟢 |
| R135 | **O deslocamento soma deltas de ecrã** (independentes do zoom); o arrasto guarda o desvio em **mundo** (para o nó não saltar para o cursor) | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createGraph()` com `nodes`/`edges` como signals | Must | Mutação substitui o array (R124) |
| RF-02 | `addNode` / `removeNode` / `updateNode` | Must | Id duplicado lança; remover limpa arestas dos dois lados |
| RF-03 | `connect` com validação completa | Must | Os 4 casos inválidos devolvem `null` (R120) |
| RF-04 | `toJSON` / `load` | Must | 🟡 cópia rasa (F52) e `load` sem validação (F51) |
| RF-05 | `worldToScreen` / `screenToWorld` | Must | Inversas uma da outra |
| RF-06 | `portPosition` com `(i+1)/(n+1)` | Must | 🟡 procura por **identidade** (F53) |
| RF-07 | `hitTestNode` / `hitTestPort` de trás para a frente | Must | O de cima ganha; distância comparada **ao quadrado** |
| RF-08 | `edgePath` com pegas horizontais e piso de 40 | Must | Extremo ausente ⇒ `null` (R134) |
| RF-09 | `draw(ctx, graph, view)` sobre `Ctx2D` | Must | Testável com um duplo que grava chamadas |
| RF-10 | `pointerDown/Move/Up` com três modos | Must | Ordem porta → nó → vazio (R131) |
| RF-11 | `zoomAt(px, py, factor)` com ponto fixo | Must | `worldToScreen(w) === (px, py)` depois do zoom |
| RF-12 | `pending()` para pré-visualização da ligação | Should | 🔴 **não é reactivo** (F48) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Testabilidade | Nenhuma camada toca no DOM | `geometry.ts:1-2`, `render.ts:3`, `interaction.ts:2-3` | 🟢 |
| Performance | Hit-test sem raiz quadrada | `geometry.ts:63` | 🟢 |
| Performance | 🔴 **`removeNode` e `load` escrevem dois signals sem `batch`** ⇒ frame desperdiçado | `model.ts:81-84`, `:103-106` (F49) | 🟢 |
| Robustez | Mutações inválidas devolvem `null` em vez de lançar | `model.ts:85-96` | 🟢 |
| Robustez | 🟡 **`zoomAt` não valida o factor:** `NaN` contamina o viewport | `interaction.ts:36`, `:101` (F55) | 🟢 |
| Integridade | 🟡 **`updateNode` que tira portas deixa arestas penduradas** | `model.ts:43`, `:75-77` (F50) | 🟢 |
| Integridade | 🟡 **`toJSON()` partilha `ports` e `data` com o grafo vivo** | `model.ts:100-102` (F52) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado duas portas "out" no mesmo nó
Quando se calcula a âncora de cada uma
Então ficam nos terços da altura, nenhuma no canto

Dado dois nós sobrepostos
Quando se faz hit-test no ponto comum
Então devolve o que está por cima (o último do array)

Dado uma tentativa de ligar "in" → "out"
Quando se chama connect
Então devolve null, sem lançar

Dado uma aresta que já existe
Quando se chama connect com os mesmos extremos
Então devolve null, pelo id derivado

Dado um nó com uma aresta
Quando se remove o nó
Então a aresta também sai
E 🔴 hoje o efeito do renderizador corre duas vezes (F49)

Dado um zoom de 1 e o cursor em (300, 200)
Quando se amplia por 1.2 nesse ponto
Então o ponto do mundo sob o cursor continua em (300, 200)

Dado uma ligação em curso
Quando o ponteiro se move
Então 🔴 hoje nenhum redesenho é disparado (F48)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Modelo, geometria, desenho (RF-01…RF-09) | **Must** | É o pacote |
| Ponteiro e zoom (RF-10, RF-11) | **Must** | Sem eles não há editor |
| `pending()` reactivo (RF-12) | **Should** | O tipo existe «for a preview» e está exportado |
| Validação no `load` | Should | É a porta de entrada da persistência |
| Elemento `<canvas>` ou React/DOM | **Won't** | Nenhuma camada toca no DOM, por desenho |
| Undo/redo, selecção múltipla, grelha | **Won't** | Não existem |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `model.ts` | `createGraph`, `addNode`, `removeNode`, `updateNode`, `connect`, `disconnect`, `toJSON`, `load` | 🟢 |
| `geometry.ts` | `worldToScreen`, `screenToWorld`, `nodeBounds`, `portPosition`, `hitTestNode`, `hitTestPort`, `edgePath` | 🟢 |
| `render.ts` | `draw`, tipo `Ctx2D` | 🟢 |
| `interaction.ts` | `pointerDown`, `pointerMove`, `pointerUp`, `zoomAt`, `pending` | 🟢 |
| `test/*` | 4 ficheiros | 🟢 |

## Referências

`code-analysis.md` cap. 10 (R120–R135, F48–F55, A55–A59) · `DESIGN.md` §13 ·
`state-machines.md` M2 · [ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) ·
`canvas/legacy-mapping.md`
