# Mapeamento do legado — módulo `server`

**Pacote:** `@dxjs/server@1.5.0` · `packages/server` · 4 ficheiros, 858 linhas · 9 ficheiros de teste · depende de `@dxjs/core` e `@dxjs/dom`.
**Sem ADR próprio.** As decisões estão em comentários de cabeçalho no `render.ts` e no `hydrate.ts`, e em três ficheiros de teste de auditoria.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `renderToString` | `render.ts:175` | SSR síncrono; Suspense mostra o *fallback* |
| `renderToStringAsync` | `render.ts:346` | aguarda cada fronteira, devolve a string completa |
| `renderToChunks` | `render.ts:341` | `AsyncGenerator<string>`, ordem do documento |
| `renderToStream` | `render.ts:354` | `ReadableStream<Uint8Array>`, pronto para *edge* |
| `renderToChunksOOO` | `render.ts:479` | shell primeiro, fronteiras por ordem de chegada |
| `renderToStreamOOO` | `render.ts:485` | o mesmo, como `ReadableStream` |
| `suspense` | `render.ts:87` | marcador de fronteira assíncrona |
| `errorBoundary` | `render.ts:101` | marcador de fronteira de erro |
| `planParts` | `render.ts:505` | plano de ligações derivado das strings estáticas |
| `hydrate` | `hydrate.ts:212` | hidratação de grão fino sobre o HTML do servidor |
| `hydrateReplace` | `hydrate.ts:247` | recurso de último caso: deita fora e re-renderiza |
| `swapStreamTemplate` | `stream-client.ts:22` | troca um `<template data-dxs-content>` pelo seu slot |
| `swapStreamSlots` | `stream-client.ts:35` | passagem inicial sobre o que já chegou |
| `installStreamClient` | `stream-client.ts:48` | arma o `MutationObserver`; devolve o `disconnect` |

## Internos relevantes (não exportados)

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `scanContexts` | `render.ts:27` | máquina de estados com três contextos, incluindo `rawtext` |
| `appendAttr` | `render.ts:132` | escrita de atributos por reescrita da cauda já emitida |
| `childToString` | `render.ts:108` | serialização de filhos no caminho síncrono |
| `loadBounded` | `render.ts:240` | limita cada `load()` por *timeout* e sinal de aborto |
| `streamChild` | `render.ts:273` | o caminho assíncrono, com a semântica `guarded` |
| `streamView` | `render.ts:317` | o laço que descarrega o buffer em posições de filho |
| `renderCollecting` | `render.ts:392` | serializa um valor recolhendo as fronteiras que encontrar |
| `renderTemplateCollecting` | `render.ts:417` | gera o shell com os `<dxs-slot>` e enfileira as fronteiras |
| `oooChunks` | `render.ts:433` | a piscina de concorrência do fora de ordem |
| `attachAttr` | `hydrate.ts:55` | religa um atributo a um nó que já existe |
| `attachChildRange` | `hydrate.ts:113` | a substituição gerida entre marcadores |
| `collectComments` | `hydrate.ts:48` | `TreeWalker` que recolhe os marcadores de filho |

## Testes de auditoria — o contrato de segurança escrito como teste

| Ficheiro | O que fixa |
|---|---|
| `test/security-l1-rawtext.audit.test.ts` | interpolação em `<script>`/`<style>` é **recusada** (R56) |
| `test/security-m1-m2-ssr-hydrate.audit.test.ts` | `on*` sem `@` e propriedades de HTML cru cortados **nos dois lados** (R57, R58) |
| `test/security-m11-ssr-streaming.audit.test.ts` | fronteira que falha degrada para o *fallback*; nunca pendura nem trunca (R63) |

Os restantes seis (`render`, `stream`, `ooo`, `hydrate`, `hydrate-list`, `hydrate-keyed-list`) cobrem o comportamento funcional.

## Onde mexer, se for preciso mexer

| Mudança pretendida | Ficheiro e âncora | Cuidado |
|---|---|---|
| Suportar interpolação parcial de atributo | `render.ts:130` (`ATTR_TAIL`) **e** `dom.ts:443-447` | é a raiz dos F21/F22; mexer num lado só aprofunda a divergência |
| Religar `ref` na hidratação | `hydrate.ts:56` (antes do teste do prefixo) | F23; o SSR já o corta de propósito, falta só o par do cliente |
| Não perder conteúdo quando o slot falta | `stream-client.ts:29-30` | F20; hoje o `tpl.remove()` é incondicional |
| Adoptar elementos no lugar, sem reconstruir | `render.ts:186` (templates aninhados sem marcadores) **e** `hydrate.ts:11-23` | é mudança de protocolo, não de implementação: obriga a emitir marcadores aninhados |
| Mudar o tecto de tempo ou a concorrência | `StreamOptions`, `render.ts:209-232` | são opções públicas com omissões documentadas (30 000 ms, 8) |

## Dependentes

**Nenhum pacote do monorepo importa o `@dxjs/server`** — é uma das 16 folhas. A única ocorrência do nome fora do próprio pacote está num **comentário** do `packages/edge/src/edge.ts:4`, que descreve o uso esperado («renders the HTML (e.g. with @dxjs/server) and passes it to `htmlResponse`»); o `package.json` do `edge` declara apenas `@dxjs/core` e `@dxjs/transport`. 🟢 medido · `dependencies.md:78`
