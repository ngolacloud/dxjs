# Mapeamento do legado — módulo `canvas`

**Pacote:** `@dxjs/canvas@1.5.0` · `packages/canvas` · 5 ficheiros, 449 linhas · 4 ficheiros de teste, 18 testes · depende só de `@dxjs/core`.
**Sem ADR próprio.** Referência de desenho: `DESIGN.md` §13 (F5). 🟢 `index.ts:2`

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createGraph` | `model.ts:61` | o grafo reactivo |
| `screenToWorld` / `worldToScreen` | `geometry.ts:23` / `:27` | transformações de coordenadas |
| `nodeBounds` | `geometry.ts:31` | rectângulo do nó |
| `hitTestNode` | `geometry.ts:40` | o nó de cima que contém o ponto |
| `hitTestPort` | `geometry.ts:59` | porta dentro do raio (mundo, omissão 8) |
| `portPosition` | `geometry.ts:50` | âncora da porta |
| `edgePath` | `geometry.ts:88` | curva cúbica entre portas |
| `boundingBox` | `geometry.ts:102` | caixa envolvente de todos os nós |
| `draw` | `render.ts:52` | desenho completo sob o viewport |
| `defaultTheme` | `render.ts:37` | cinco cores |
| `createController` | `interaction.ts:39` | controlador de ponteiro |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `edgeId` | `model.ts:53` | id derivado dos extremos (F54) |
| `portOf` | `model.ts:56` | procura a porta por `id` dentro do nó |
| `contains` | `geometry.ts:35` | ponto dentro de rectângulo, inclusive nos bordos |
| `clamp` | `interaction.ts:36` | limite do zoom (propaga `NaN`, F55) |
| `Mode` | `interaction.ts:34` | `idle` · `drag` · `pan` · `connect` |

## Cobertura de teste

| Ficheiro | Testes | O que fixa |
|---|---:|---|
| `test/model.test.ts` | 5 | adicionar/duplicar/mover/actualizar, validação do `connect`, cascata do `removeNode`, ida-e-volta do `toJSON`/`load`, reactividade |
| `test/geometry.test.ts` | 6 | transformações inversas, nó de cima, distribuição das portas, raio do hit-test, pegas da curva, caixa envolvente |
| `test/interaction.test.ts` | 5 | arrasto em mundo, ligação porta-a-porta, largar no vazio, deslocamento, ponto fixo do zoom |
| `test/render.test.ts` | 2 | ordem das operações com um contexto que grava; grafo vazio equilibra `save`/`restore` |

**O que nenhum teste cobre:** a reactividade do `pending()` (F48), o número de notificações por mutação (F49), a limpeza de arestas ao tirar uma porta (F50), a validação do `load` (F51), a profundidade da cópia do `toJSON` (F52) e o factor `NaN` no zoom (F55). O teste «toJSON / load round-trips» passa precisamente porque a cópia rasa é suficiente para comparar valores.

## Onde mexer, se for preciso mexer

| Mudança pretendida | Ficheiro e âncora | Cuidado |
|---|---|---|
| Tornar a pré-visualização reactiva | `interaction.ts:48-53` | F48; passar `mode`/`from`/`cursor` a signals muda a assinatura de `pending()` de «leitura simples» para «leitura rastreada» — é o que o renderizador espera, mas quem chame `pending()` fora de um efeito passa a criar dependências |
| Agrupar as escritas | `model.ts:81-84`, `:103-106` | F49; basta `batch` do `@dxjs/core`, que o pacote já importa |
| Limpar arestas ao tirar portas | `model.ts:75-77` | F50; obriga a comparar as portas antigas com as novas dentro do `updateNode` |
| Validar o `load` | `model.ts:103-106` | F51; decidir se rejeita (lança), se filtra em silêncio ou se devolve um relatório |
| Serializar a sério | `model.ts:100-102` | F52; `structuredClone` ou cópia explícita de `ports` e `data` |
| Raio de hit-test em ecrã | `geometry.ts:63`, `interaction.ts:46` | hoje é coerente com o raio desenhado (ambos em mundo); mudar um obriga a mudar o outro |

## Dependentes

Nenhum pacote importa `@dxjs/canvas` directamente no código; o `dependencies.md` regista-lhe fan-in 1 pela declaração do `@dxjs/shell`. 🟢 `dependencies.md`
