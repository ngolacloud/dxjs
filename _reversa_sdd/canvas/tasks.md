# `canvas` — Tarefas de Implementação

> **Unit:** módulo `canvas` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` (signals, efeitos, `batch`, `untrack`)
- [ ] Um `CanvasRenderingContext2D` **ou** qualquer objecto que satisfaça `Ctx2D`
- [ ] `DESIGN.md` §13 como referência de desenho

## Tarefas

- [ ] **T-01** — `createGraph` com `nodes`/`edges` como signals
  - Origem: `model.ts:60-70`
  - Pronto: toda a mutação substitui o array, nunca muta em sítio (R124)
  - Confiança: 🟢

- [ ] **T-02** — `addNode` / `updateNode`
  - Origem: `model.ts:72-77`
  - Pronto: id duplicado **lança** (R123) — a única operação que lança
  - Confiança: 🟡 — **F50:** decidir se `updateNode` que tira portas limpa as arestas

- [ ] **T-03** — `removeNode` com limpeza dos dois lados
  - Origem: `model.ts:81-84`
  - Pronto: nó e arestas incidentes saem (R122)
  - Confiança: 🔴 — **F49:** envolver as duas escritas em **um** `batch`

- [ ] **T-04** — `connect` com as quatro recusas
  - Origem: `model.ts:85-96`
  - Pronto: auto-laço, porta inexistente, direcção errada e duplicado ⇒ `null` (R120); id derivado dos extremos (R121)
  - Confiança: 🟡 — **F54:** escapar os componentes do id

- [ ] **T-05** — `toJSON` / `load`
  - Origem: `model.ts:100-106`
  - Pronto: ida e volta por JSON simples
  - Confiança: 🟡 — **F51** validar na entrada · **F52** cópia profunda de `ports`/`data` · **F49** `batch` no `load`

- [ ] **T-06** — `worldToScreen` / `screenToWorld` / `nodeBounds`
  - Origem: `geometry.ts:20-46`
  - Pronto: inversas uma da outra
  - Confiança: 🟢

- [ ] **T-07** — `portPosition` com `(i+1)/(n+1)`
  - Origem: `geometry.ts:50-56`
  - Pronto: `in` à esquerda, `out` à direita; nenhuma porta no canto (R125)
  - Confiança: 🟡 — **F53:** procurar por `id`, não por identidade; `-1` deve ser erro, não bordo superior

- [ ] **T-08** — `hitTestNode` / `hitTestPort`
  - Origem: `geometry.ts:39-73`
  - Pronto: de trás para a frente (R126); distância **ao quadrado**; raio em unidades de mundo (R127)
  - Confiança: 🟢

- [ ] **T-09** — `edgePath` com pegas horizontais
  - Origem: `geometry.ts:86-99`
  - Pronto: `dx = max(40, |Δx| × 0.5)` (R128); extremo ausente ⇒ `null` (R134)
  - Confiança: 🟢

- [ ] **T-10** — `draw` sobre `Ctx2D`
  - Origem: `render.ts:8-95`
  - Pronto: arestas → nós → portas → rótulo (R129); só o subconjunto declarado da API 2D (R130)
  - Confiança: 🟢

- [ ] **T-11** — `pointerDown/Move/Up` com três modos
  - Origem: `interaction.ts:55-107`
  - Pronto: ordem porta → nó → vazio (R131); ligar só `out` → `in` (R132); offset em mundo, pan em ecrã (R135)
  - Confiança: 🟢

- [ ] **T-12** — `pending()` reactivo
  - Origem: `interaction.ts:48-53`, `:84-86`, `:104-106`
  - Pronto: um efeito que lê `pending()` **redesenha** a cada `pointerMove` durante a ligação
  - Confiança: 🔴 — **corrige F48:** `mode`/`from`/`cursor` passam a signal

- [ ] **T-13** — `zoomAt` com ponto fixo
  - Origem: `interaction.ts:98-103`
  - Pronto: `worldToScreen(w) === (px, py)` depois do zoom; limite `[0.2, 4]` (R133)
  - Confiança: 🟡 — **F55:** rejeitar factor não finito antes do `clamp`

## Tarefas de Teste

- [ ] **TT-01** — Duas e três portas `out` ⇒ terços e quartos da altura (RF-06)
- [ ] **TT-02** — 🟡 `portPosition` com uma porta equivalente mas não idêntica ⇒ **erro**, não bordo superior (F53)
- [ ] **TT-03** — Dois nós sobrepostos ⇒ hit-test devolve o de cima (RF-07)
- [ ] **TT-04** — Hit-test de porta no limite exacto do raio (RF-07)
- [ ] **TT-05** — Os quatro `connect` inválidos ⇒ `null`, sem lançar (RF-03)
- [ ] **TT-06** — 🟡 Nó `a:b` porta `c` vs nó `a` porta `b:c` ⇒ **ids distintos** (F54)
- [ ] **TT-07** — `addNode` com id repetido ⇒ lança (R123)
- [ ] **TT-08** — Remover nó com aresta ⇒ a aresta sai (R122)
- [ ] **TT-09** — 🔴 Esse mesmo `removeNode` ⇒ o efeito corre **uma** vez (F49)
- [ ] **TT-10** — 🟡 `updateNode` que tira uma porta ⇒ sem arestas penduradas (F50)
- [ ] **TT-11** — 🟡 `load` com id duplicado, nó inexistente e direcção inválida ⇒ recusado (F51)
- [ ] **TT-12** — 🟡 `toJSON().nodes[0].ports.push(...)` ⇒ o grafo **não** muda (F52)
- [ ] **TT-13** — Extremo removido ⇒ `edgePath` dá `null` e o desenho salta-a (R134)
- [ ] **TT-14** — `draw` com um duplo de `Ctx2D` ⇒ ordem arestas → nós → portas → rótulo (R129)
- [ ] **TT-15** — Porta desenhada sobre o nó ⇒ `pointerDown` agarra a **porta** (R131)
- [ ] **TT-16** — Arrasto com o cursor fora do centro ⇒ o nó **não salta** para o cursor (R135)
- [ ] **TT-17** — Pan com zoom 0.5 e 2 ⇒ o mesmo delta de ecrã (R135)
- [ ] **TT-18** — `zoomAt` ⇒ o ponto sob o cursor fica fixo; limites 0.2 e 4 (R133)
- [ ] **TT-19** — 🟡 `zoomAt(x, y, NaN)` ⇒ o viewport **não** fica `NaN` (F55)
- [ ] **TT-20** — 🔴 Dois `pointerMove` durante uma ligação ⇒ **dois** redesenhos (F48)
- [ ] **TT-21** — Efeito que chama `addNode` ⇒ corre **uma** vez (regressão da hipótese refutada)

## Ordem Sugerida

1. **T-01 → T-02 → T-03 → T-04** — o modelo. **TT-05, TT-07, TT-08 antes; TT-09 com T-03.**
2. **T-06 → T-07 → T-08 → T-09** — a geometria pura, que não precisa de nada montado.
3. **T-10** — o desenho, com o duplo de `Ctx2D` (**TT-14**).
4. **T-11 → T-13** — o ponteiro e o zoom.
5. **T-12** — a pré-visualização reactiva. **TT-20 antes.**
6. **T-05** — serialização, por último: depende das decisões 🟡 de F51 e F52.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F48 — `pending()` não é reactivo** (medido: 0 redesenhos em 2 `pointerMove`). O tipo existe «for a preview» e está exportado; o padrão recomendado pelo próprio pacote nunca mostra o fio | Passar `mode`/`from`/`cursor` a signal, ou documentar que a pré-visualização é redesenhada à mão? |
| 🔴 2 | **F49 — duas escritas sem `batch`** (medido: efeito duas vezes, a primeira com estado meio aplicado). A casa já resolveu isto no `@dxjs/stream` | Alinhar com a disciplina `untrack+batch`? |
| 🟡 3 | **F50, F51, F52, F53, F54, F55** — integridade do modelo, validação na carga, cópia rasa, busca por identidade, colisão de id e `NaN` no zoom | Quais entram? Nenhuma é bloqueante |
