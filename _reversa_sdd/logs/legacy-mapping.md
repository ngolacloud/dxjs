# Mapeamento do legado — módulo `logs`

**Pacote:** `@dxjs/logs@1.5.0` · `packages/logs` · **1 ficheiro**, 119 linhas · 1 ficheiro de teste (4 testes).
**Depende de:** `@dxjs/core`, `@dxjs/dom`, `@dxjs/ui` (`virtualList`). **É usado por:** nenhum pacote; o `examples/cloud-shell` (`src/app.ts:10`) usa-o.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createLogViewer` | `index.ts:53` | o visualizador inteiro: ingestão, filtros e vista |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `RANK` | `index.ts:14` | a ordem dos níveis — e o filtro silencioso (F137) |
| `append` | `index.ts:66` | três cópias e uma ordenação (F136) |
| `sources` (computed) | `index.ts:75` | as fontes do anel, não as vistas (F138) |
| `lines` (computed) | `index.ts:81` | o filtro composto (F140) |
| `view` | `index.ts:93` | delega tudo no `virtualList` |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/logs.test.ts` | fusão de fontes por `ts` e fontes distintas · os três filtros reactivos · o anel (com 10 linhas) · **a virtualização**: 5000 linhas em menos de 60 nós do DOM |

**Fora de teste:** F136 a F141, `order: "arrival"`, `clear()` e `setSources(null)` depois de um conjunto. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Ingestão linear | `index.ts:66-73` | F136; é o achado principal. Um anel **verdadeiro** (array de tamanho fixo com índice de escrita) tira as três cópias; a fusão temporal pode passar a inserção ordenada (a cauda está quase sempre ordenada, logo é O(1) amortizado) em vez de reordenação completa. O `raw.set(buffer.slice())` existe para dar um valor novo ao sinal — um contador-ficha como o do `@dxjs/k8s` dispensa a cópia |
| Não perder linhas de nível desconhecido | `index.ts:14`, `:87` | F137; `RANK[l.level] ?? RANK.error` trata o desconhecido como grave (a escolha segura num visualizador de registos), ou alarga-se o tipo. Deixar cair em silêncio é a única opção que não se defende |
| `sources` fiel ao nome | `index.ts:75-79` | F138; um `Set` acumulado no `append` resolve, mas então a lista cresce para sempre — tem de haver uma decisão sobre quando esquecer (ou um `clear()` que também a limpe) |
| Chave estável | `index.ts:16-21`, `:98` | F139; precisa de um campo novo no `LogLine` (um `id`, ou um contador de ingestão), o que muda o tipo público |
| Tirar o ramo morto | `index.ts:88` | F140; uma expressão |
| Seguir o fim | `index.ts:93-104` | F141; o `virtualList` só lê o `scrollTop`; seguir obriga a escrever nele a partir daqui, e a **parar** de seguir quando o utilizador rola para trás |

## Dependentes

**Nenhum pacote** — é uma das 16 folhas. 🟢 medido. Com o `@dxjs/k8s` e o `@dxjs/terminal`, forma o trio que existe para o `examples/cloud-shell`: três pacotes publicados a partir de um exemplo, e os três com o mesmo padrão — a parte vistosa provada por teste, a parte da ingestão por medir.
