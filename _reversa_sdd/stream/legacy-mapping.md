# Mapeamento do legado — módulo `stream`

**Pacote:** `@dxjs/stream@1.5.0` · `packages/stream` · 5 ficheiros, 551 linhas · 3 ficheiros de teste, 24 testes · depende só de `@dxjs/core`.
**Sem ADR próprio.** O contrato de gateway para Kafka está no cabeçalho do `kafka.ts`.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `streamFeed` | `feed.ts:60` | o buffer reactivo; devolve um `Accessor<T[]>` com métodos |
| `makeScheduler` | `schedule.ts:21` | escalonador de cadência |
| `fromAsyncIterable` | `sources.ts:33` | laço de pull sobre qualquer `AsyncIterable` |
| `fromEventTarget` | `sources.ts:73` | ponte de eventos DOM/Node |
| `fromWebSocket` | `sources.ts:96` | socket, com construtor injectável |
| `fromEventSource` | `sources.ts:151` | SSE, com construtor injectável |
| `kafkaSource` | `kafka.ts:32` | embrulho de um `AsyncIterable<KafkaRecord>` |
| `kafkaFeed` | `kafka.ts:48` | feed com `key` e `order` pré-fixados |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `fold` | `feed.ts:75` | anexar (sem chave) ou upsert last-write-wins (com chave) |
| `flush` | `feed.ts:101` | a transacção `untrack` + `batch` |
| `push` | `feed.ts:123` | o sink, com a contrapressão |
| `ctl` | `feed.ts:159` | `error` e `done` com o mesmo corpo |
| `isStreamSource` | `feed.ts:55` | distingue a união pela presença de `subscribe` |
| `defaultParse` | `sources.ts:22` | `JSON.parse` com recurso à string crua |

## Cobertura de teste

| Ficheiro | Testes | O que fixa |
|---|---:|---|
| `test/feed.test.ts` | 14 | lote, referência nova por flush, coalescência, janela, as três políticas de contrapressão, pausa/resume/clear, `stop` idempotente, terminal síncrono no `subscribe`, dispose do dono, semente, *debounce* |
| `test/sources.test.ts` | 9 | os quatro adaptadores, incluindo o erro transitório de SSE e o parse por omissão |
| `test/kafka.test.ts` | 4 | coalescência por `partition:offset` e por chave, ordem por offset independente da chegada, drenagem até ao fim |

Dois achados não têm teste: a chave vazia do Kafka (F35) e a reposição do `lastBatch` no `clear()` (F41).

## Onde mexer, se for preciso mexer

| Mudança pretendida | Ficheiro e âncora | Cuidado |
|---|---|---|
| Propagar o aborto ao iterador | `sources.ts:36-66` | F34; ou se liga o `ac.signal` a algo, ou se tira o `AbortController` e corrige o comentário |
| Chave vazia do Kafka | `kafka.ts:51` | F35; `r.key ?? …` teria de passar a tratar `""` como ausência, e isso muda a semântica de quem já depende dela |
| Limitar o array visível por omissão | `feed.ts:68`, `:109` | F36; é mudança de contrato — hoje «sem `window`» significa «sem tecto» |
| Distinguir `bounded` de `drop-oldest` | `feed.ts:125-134` | F37; o teste actual fixa a equivalência, logo tem de ser decidido antes de mexer |
| Dar erro de parse em vez de string crua | `sources.ts:22-28` | F38; é o «house default» citado no comentário, usado pelos dois adaptadores de texto |

## Dependentes

**Nenhum pacote do monorepo importa o `@dxjs/stream`** — é uma das 16 folhas. 🟢 `dependencies.md:78`
