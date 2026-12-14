# Mapeamento do legado — módulo `charts`

**Pacote:** `@dxjs/charts@1.5.0` · `packages/charts` · 3 ficheiros de origem, 262 linhas · 1 ficheiro de teste (5 testes) · 1 folha de estilo.
**Depende de:** `@dxjs/core`, `@dxjs/dom`, `@dxjs/component` e **`chart.js@^4.6.1`** — a única dependência de execução de terceiros em todo o monorepo.
**ADR:** `docs/adr/0001-transport-port-and-adapters.md` (sinais e porta), DESIGN.md §1 (isenção dos orçamentos de tamanho).

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `mountChart` | `chart.ts:65` | imperativo, auto-suficiente; devolve disposer |
| `chart` | `chart.ts:93` | declarativo, **exige** contexto de `mount()` |
| `buildConfig` | `config.ts:72` | mapeador puro `ChartSpec` → `ChartConfiguration` |
| `DX_PALETTE` | `config.ts:52` | a paleta categórica validada (6 cores) |
| tipos | `config.ts:17,20,27,43` · `chart.ts:55` | `ChartKind`, `Series`, `ChartOptions`, `ChartSpec`, `MaybeSpec` |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `Chart.register(…)` | `chart.ts:38-52` | registo das 13 peças, no carregamento do módulo (F73) |
| `readSpec` | `chart.ts:57` | normaliza valor vs acessor |
| `seq` | `chart.ts:85` | contador de módulo dos ids `dxc<N>` (F78) |
| `isCartesian` | `config.ts:61` | separa `bar`/`line` de `pie`/`doughnut` |
| `pick` | `config.ts:64` | cor por índice, **com volta** (F74) |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/charts.test.ts` | barra multi-série (tipo, rótulos, 2 *datasets*, cores 0 e 1, `borderRadius`, legenda); série cartesiana única esconde a legenda (forma `line`); `doughnut` com um *dataset*, uma cor por fatia, intervalos brancos e sem `scales`; `stacked` nas duas escalas e `palette` respeitada; `chart()` devolve um `<canvas>` sem iniciar o Chart.js fora de contexto de `mount` |

**Fora de teste:** o laço reactivo do `mountChart` — construção, actualização e `destroy` —, ou seja, a única parte com estado; a volta da paleta (F74); o descarte de séries no circular (F75); o `onMount` com canvas encontrado; SSR e hidratação (F78); e qualquer coisa que precise de um canvas real. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Avisar quando a paleta dá a volta | `config.ts:64-66` | F74; a correcção honesta não é só avisar — é decidir entre dobrar em «Other» (como o próprio cabeçalho aconselha) e exigir uma paleta maior |
| Não perder séries no circular | `config.ts:104-113` | F75; ou se rejeita `series.length > 1`, ou se soma, ou se avisa. Escolher em silêncio é o que está lá hoje |
| Tirar o `#ffffff` fixo | `config.ts:110-111` | F76; a cor do intervalo tem de vir de um *token* da superfície (`--dx-surface`), e a paleta precisa de ser revalidada no tema escuro |
| Encontrar o canvas sem `document` | `chart.ts:96-102` | F77 e F78; o caminho sólido é o `ref` do `@dxjs/dom` (`dom.ts:219-222`) em vez de uma procura por atributo — elimina o contador de módulo, o *shadow DOM* e o problema de SSR de uma vez |
| Remendar `options` em vez de substituir | `chart.ts:76` | F79; só vale a pena se alguém precisar de escrever na instância |
| Estado vazio | `config.ts:106-109` | F80; é decisão de desenho (quem rende a mensagem: o kit ou quem o usa) |
| Honrar o `sideEffects: false` | `package.json`, `chart.ts:38-52` | F73; ou se declara `"sideEffects": ["./src/chart.ts", "./dist/index.js"]`, ou a registação passa para dentro do `mountChart` (idempotente, o Chart.js dedupe) |

## Dependentes

**Nenhum pacote** — é uma das 16 folhas: nenhum `@dxjs/*` o importa, o `@dxjs/ui` incluído (o `sparkline` do kit é SVG puro e o próprio texto manda usar este pacote «for full charts»). 🟢 medido.

**Fora de `packages/`, tem consumidores reais:** `examples/delonix-dx-console/src/dashboard.ts` (`import { chart }`), `e2e/csp/chart.app.ts` (a demonstração servida sob a CSP estrita) e as páginas das docs. É essa a razão de a dependência do `chart.js` não contaminar o orçamento de tamanho de nenhum pacote do núcleo: fica atrás de uma fronteira que só as aplicações atravessam. 🟢 medido
