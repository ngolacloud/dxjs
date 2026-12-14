# `stream` — `@dxjs/stream`

> **Unit:** módulo `stream` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

Ingestão de dados em massa que a interface consome **sem um re-render por mensagem**.
A tese é uma frase: uma fonte que empurra mil mensagens por segundo **não pode escrever
mil vezes no signal**. O `streamFeed` põe o que chega num buffer pendente e deixa o
escalonador juntar a rajada num único *flush* por tique. 🟢

`packages/stream` · 5 ficheiros, 551 linhas · 3 ficheiros de teste, **24 testes** ·
depende só do `@dxjs/core` · folha. 🟢

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `feed.ts` | 194 | o buffer reactivo: lote, coalescência, janela, contrapressão |
| `sources.ts` | 186 | adaptadores: `AsyncIterable`, `EventTarget`, WebSocket, SSE |
| `schedule.ts` | 88 | escalonador de três cadências |
| `kafka.ts` | 58 | envelope Kafka e um feed pré-configurado |
| `index.ts` | 25 | superfície pública |

## Responsabilidades

- Coalescer rajadas num *flush* por cadência. 🟢
- Dobrar o lote por anexação ou por *upsert* por chave. 🟢
- Limitar o pendente (contrapressão) e o visível (janela). 🟢
- Adaptar quatro tipos de fonte, sempre com flag `closed`. 🟢
- Atar o teardown ao dono reactivo. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R87 | **Uma actualização de signal por cadência, não por mensagem** | 🟢 |
| R88 | **Cada flush escreve uma referência de array nova**, para a igualdade do signal notificar | 🟢 |
| R89 | **Todas as escritas num único `untrack`+`batch`:** nunca um estado meio-aplicado nem dependências espúrias | 🟢 |
| R90 | **A contrapressão limita o buffer pendente; só a `window` limita o array visível** | 🟢 |
| R91 | **`drop-newest` rejeita o que chega; `drop-oldest` e `bounded` evictam pela frente** (comportamento idêntico) | 🟢 |
| R92 | **`dropped` conta descartes de contrapressão E evicções da janela** | 🟢 |
| R93 | **Coalescência por chave é last-write-wins**, com o lote processado **por ordem de chegada** | 🟢 |
| R94 | **`order` usa `Array.prototype.sort`, que é estável** ⇒ itens de igual posto mantêm a ordem de inserção | 🟢 |
| R95 | **Um push depois de `stop()` é no-op**, e `stop()` é idempotente | 🟢 |
| R96 | **O feed não tem superfície de erro por contrato:** `error` e `done` fazem o mesmo — dobram o que chegou e terminam a ingestão | 🟢 |
| R97 | **Teardown determinista:** subscreve na criação, pára no dispose do dono | 🟢 |
| R98 | **Todo o adaptador guarda uma flag `closed`** para um callback tardio nunca empurrar depois do unsubscribe | 🟢 |
| R99 | **Em SSE só `readyState === 2` é terminal:** um erro transitório **não** mata o feed, para ingerir **através** das reconexões | 🟢 |
| R100 | **`clear()` esvazia o visível e o pendente mas NÃO repõe `dropped`** | 🟢 |
| R101 | **`resume()` faz flush imediato** do que se acumulou em pausa, e só depois volta à cadência | 🟢 |
| R102 | **O parse por omissão é `JSON.parse` com recurso à string crua** | 🟢 |
| R103 | **`kafkaFeed` coalesce por `key ?? partition:offset` e ordena por offset ascendente**; com várias partições a ordem é a da entrega do gateway, **não** global | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | Três cadências: `"microtask"`, `"raf"`, `number` | Must | Ver a tabela do `design.md` |
| RF-02 | `request()` é idempotente dentro de um tique | Must | Mil pushes ⇒ um flush |
| RF-03 | `"raf"` **degrada para microtask** sem relógio de frames | Must | O caminho continua exercitável fora do DOM |
| RF-04 | Cancelamento do microtask pela **flag**, não pela fila | Must | Um microtask já enfileirado torna-se no-op |
| RF-05 | `fold` sem chave: `concat`, por ordem de chegada | Must | — |
| RF-06 | `fold` com chave: `Map` de índice, *upsert*, last-write-wins | Must | Vinte empurrões à mesma chave colapsam no último |
| RF-07 | `order` aplicado depois do fold, com `sort` estável | Should | Igual posto mantém a inserção |
| RF-08 | Janela em anel: corta pela frente e soma a `dropped` | Must | `next.splice(0, evicted)` |
| RF-09 | Contrapressão com as três políticas declaradas | Must | 🟡 duas implementadas (F37) |
| RF-10 | Reconciliação do `unsub` quando a fonte termina **sincronamente** | Must | O `unsub` real não fica órfão |
| RF-11 | Quatro adaptadores com flag `closed` | Must | Nenhum empurra depois do unsubscribe |
| RF-12 | `pause()`/`resume()`/`clear()`/`stop()` | Should | `resume` faz flush imediato; `clear` não repõe `dropped` |
| RF-13 | `kafkaFeed` pré-configurado | Should | Coalesce por chave, ordena por offset |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Performance | Uma escrita de signal por cadência | `feed.ts:5-6` | 🟢 |
| Performance | Escritas em `batch` ⇒ um só *flush* do grafo | `feed.ts:105-117` | 🟢 |
| Memória | Contrapressão no pendente, janela no visível | `feed.ts:33, 122` | 🟢 |
| Memória | 🟡 **Sem `window`, o visível não tem tecto nenhum** | `feed.ts:76` (F36) | 🟢 |
| Correcção | `untrack` impede dependências espúrias se o flush correr num efeito | `feed.ts:105` | 🟢 |
| Robustez | Flag `closed` em todos os adaptadores | `sources.ts:6-8` | 🟢 |
| Disponibilidade | SSE ingere através das reconexões | `sources.ts:165-173` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado mil pushes dentro do mesmo tique
Quando o flush corre
Então items() é escrito UMA vez, com uma referência nova

Dado um feed com chave e vinte pushes à mesma chave num lote
Quando o flush corre
Então fica um só item, com o ÚLTIMO valor

Dado um feed com window: 100 e 150 itens dobrados
Quando o flush corre
Então ficam 100 itens e dropped aumentou 50

Dado backpressure drop-newest com o pendente cheio
Quando chega um item
Então o item é rejeitado e dropped aumenta

Dado backpressure drop-oldest com o pendente cheio
Quando chega um item
Então os mais antigos são evictados e o novo entra

Dado um EventSource em erro transitório (readyState 0)
Quando o adaptador recebe o evento
Então o feed NÃO termina

Dado uma fonte que chama ctl.done() dentro do próprio subscribe
Quando o subscribe devolve o unsub real
Então esse unsub é libertado de imediato

Dado um stop() já chamado
Quando chega um push
Então é no-op

Dado um clear()
Quando se lê o estado
Então items() é [] e dropped MANTÉM o valor
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Cadência e coalescência (RF-01…RF-06) | **Must** | É a razão de existir do pacote |
| `untrack`+`batch` no flush (R89) | **Must** | Sem isto há estado meio-aplicado visível |
| Janela e contrapressão (RF-08, RF-09) | **Must** | É o que impede o crescimento sem fim |
| Reconciliação do `unsub` síncrono (RF-10) | **Must** | Caso-limite com teste próprio |
| Adaptadores (RF-11) | Should | A aplicação pode escrever o seu |
| `kafkaFeed` (RF-13) | Could | Conveniência sobre o feed genérico |
| Escrita por mensagem | **Won't** | É exactamente o que o pacote recusa |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `feed.ts` | `streamFeed`, `fold`, `flush`, `push`, `pause`, `resume`, `clear`, `stop` | 🟢 |
| `sources.ts` | `fromAsyncIterable`, `fromEventTarget`, `fromWebSocket`, `fromEventSource`, `defaultParse` | 🟢 |
| `schedule.ts` | escalonador de três modos | 🟢 |
| `kafka.ts` | `kafkaFeed`, envelope | 🟢 |
| `test/*` | 3 ficheiros, 24 testes | 🟢 |

## Referências

`code-analysis.md` cap. 8 (R87–R103, F34–F41, A43–A48) ·
[ADR 0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) · `integrations.md`
