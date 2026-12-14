# `logs` — Design Técnico

> **Unit:** módulo `logs` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createLogStore({maxLines?, order?})` | `{append, lines, sources, clear, setLevel, setSources, setQuery, view}` |
| `LogLine` | `{ts, level, source, message}` — 🟡 **sem campo de identidade** |

```mermaid
flowchart TD
  A["append(linha ou lote)"] --> B{"lote vazio?"}
  B -- sim --> C[return]
  B -- não --> D["buffer = buffer.concat(incoming) — CÓPIA 1"]
  D --> E{"order === 'time'?"}
  E -- sim --> F["buffer.sort((a,b) =&gt; a.ts - b.ts) — ordenação COMPLETA"]
  E -- não --> G["mantém a ordem de chegada"]
  F --> H{"buffer.length &gt; maxLines?"}
  G --> H
  H -- sim --> I["buffer = buffer.slice(-maxLines) — CÓPIA 2"]
  H -- não --> J[" "]
  I --> K["raw.set(buffer.slice()) — CÓPIA 3"]
  J --> K
  K --> L["computed sources: Set dos l.source, ordenado"]
  K --> M["computed lines: filtra por nível, fontes activas e texto"]
  M --> N["virtualList(rows: lines, key: índice, render: 3 spans)"]
```

## Fluxo Principal

### A104 · Ingestão com fusão temporal e anel (`index.ts:66-73`) 🟢

Cada `append` concatena, reordena **todo** o *buffer* por `ts` (no modo por omissão), corta
pelo tecto e publica uma cópia. É o que dá a fusão de várias fontes em ordem cronológica **sem
que as fontes precisem de coordenação**.

### A105 · Filtro composto (`index.ts:81-91`) 🟢

Três condições numa só passagem: `RANK[level] >= RANK[minLevel]`, pertença ao conjunto de
fontes activas e inclusão da consulta em minúsculas. A ordem dos testes é **a mais barata
primeiro**.

### A106 · Virtualização delegada (`index.ts:93-104`) 🟢

O `view()` **não tem lógica de janela nenhuma**: entrega ao `virtualList` do `@dxjs/ui` as
linhas, a altura da linha e a altura da janela. A linha são três `<span>` com classes e texto
escapado.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Lote vazio | Sai sem tocar no *buffer* |
| `order: "arrival"` | Não ordena — 🔴 **mas continua quadrático pelas cópias** (F136) |
| Fontes `[]` ou `null` | Significa «todas» (R271) |
| `clear()` | Esvazia as linhas, mantém os filtros (R276) |
| Nível fora dos quatro | 🔴 **a linha desaparece** (F137) |

## Dependências

`@dxjs/core` (sinal, `computed`), `@dxjs/dom` (`html`) e `@dxjs/ui` (`virtualList`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Virtualização delegada, sem lógica de janela própria | `index.ts:93-104` | 🟢 |
| Fusão temporal no arquivo, não nas fontes | `index.ts:70` | 🟢 |
| Filtro de nível «a partir de» | `index.ts:87` | 🟢 |
| Lista de fontes vazia = todas | `index.ts:43-44` | 🟢 |
| Anel com tecto em vez de crescimento infinito | `index.ts:71` | 🟢 |
| Aspecto só por classes, texto escapado | `index.ts:99-103` | 🟢 |

## Estado Interno

| Campo | Evolução |
|---|---|
| `buffer` | Concatenado, ordenado e cortado a **cada** `append` — 3 cópias (F136) |
| `raw` | Sinal com a cópia publicada |
| `minLevel` / `activeSources` / `query` | Sinais dos filtros; `clear()` não lhes toca |

## Observabilidade

Nenhuma própria — e as linhas descartadas pelo nível desconhecido **não deixam rasto**, ao
contrário do que o `@dxjs/k8s` faz com os eventos malformados (auditoria L7). 🟡

## Riscos e Lacunas

- 🔴 **F136 — A ingestão é quadrática: três cópias do *buffer* e uma ordenação completa por
  cada `append`.** **Medido** (uma linha de cada vez, com leitura do `lines()`, tecto de
  10 000): 1000 linhas ⇒ 27 ms (`time`) / 16 ms (`arrival`); 2000 ⇒ 93 / 52; 4000 ⇒ 397 / 129;
  **8000 ⇒ 1757 / 499 ms**. Oito vezes mais linhas custam **65 vezes** mais tempo no modo por
  omissão — e **mesmo o modo `arrival`, que não ordena, é quadrático** por causa das cópias.
  O cabeçalho promete «tens of thousands of lines», e a virtualização **cumpre** a sua parte
  (o 4.º teste prova 5000 linhas com menos de 60 nós). O que não aguenta é **chegar lá**: 8000
  linhas a entrarem uma a uma — um `kubectl logs -f` de dois minutos — custam 1,8 segundos de
  CPU só a arrumar o *buffer*. **O teste do anel usa 10 linhas, por isso nada disto aparece.**
- 🔴 **F137 — Uma linha com um nível desconhecido desaparece em silêncio.** `RANK[l.level]` é
  `undefined` para um nível fora dos quatro, e `undefined >= min` é `false`. **Medido:** de
  quatro linhas com níveis `info`, `fatal`, `trace` e `error`, o `lines()` devolve **duas** —
  `fatal` e `trace` somem. `fatal`, `critical`, `trace` e `verbose` são níveis correntes de
  syslog, do Python, do Go e do Java — e o visualizador anuncia-se como multi-fonte. **A linha
  mais importante que o sistema pode emitir (`fatal`) é precisamente a que não aparece**, e não
  há guarda de forma nenhuma a avisar, ao contrário do que o `@dxjs/k8s` faz com os eventos
  malformados (auditoria L7).
- 🟡 **F138 — `sources()` diz «seen so far» e devolve «as fontes das linhas que ainda estão no
  anel».** **Medido:** com `maxLines: 5`, duas linhas de `api` seguidas de sete de `db` deixam
  `sources()` em `["db"]` — a `api` desapareceu. A lista de fontes é o que alimenta os filtros
  da UI: uma fonte silenciosa há muito tempo deixa de ser filtrável, e um filtro já
  seleccionado passa a apontar para um nome que a lista já não oferece, sem que nada o desfaça.
  **O comentário promete a semântica certa; o código tem a outra.**
- 🟡 **F139 — A chave da lista virtual é o índice, porque o `LogLine` não tem identidade.**
  `key: (_row, index) => index`, enquanto o irmão `@dxjs/k8s` usa o `uid` e o `dataTable` pede
  um `rowKey`. Com o anel a rodar, cada linha que sai desloca todas as outras: a reconciliação
  por chave deixa de poder preservar o que quer que seja. Numa lista virtual o custo é pequeno
  (as linhas já são recicladas), mas **a causa é uma lacuna do tipo** — nenhum campo de
  `LogLine` é único, nem sequer o par `ts`+`source`.
- 🟡 **F140 — Ramo morto no filtro:** `active.size === 0` nunca pode ser verdade, porque o
  `setSources` já converte a lista vazia em `null`. Inofensivo, mas é a pista de que a condição
  foi escrita para um contrato diferente do que o *setter* acabou por impor.
- 🟡 **F141 — Não há seguimento automático.** Nem o `@dxjs/logs` nem o caminho que ele usa do
  `virtualList` escrevem em `scrollTop`: o `virtualList` só **lê** o `scrollTop` do *viewport*
  para calcular a janela. É o mesmo buraco do **F120 do `@dxjs/terminal`**, e no mesmo exemplo
  (`cloud-shell`): o visualizador recebe linhas novas e o utilizador continua a olhar para as
  antigas. Num visualizador de registos ao vivo, seguir o fim é o comportamento esperado por
  omissão.
