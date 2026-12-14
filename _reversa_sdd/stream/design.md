# `stream` — Design Técnico

> **Unit:** módulo `stream` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Assinatura | Observação |
|---|---|---|
| `streamFeed` | `({ source, key?, order?, window?, backpressure?, schedule? })` | Devolve `{items, lastBatch, dropped, pause, resume, clear, stop}` |
| `fromAsyncIterable` · `fromEventTarget` · `fromWebSocket` · `fromEventSource` | adaptadores | Todos com flag `closed` |
| `kafkaFeed` | `(source, opts?)` | Coalesce por `key ?? partition:offset`, ordena por offset |

### Visão geral do caminho 🟢

```mermaid
flowchart LR
  A["fonte: SSE · WebSocket · AsyncIterable · ponte Kafka"] --> B["push(item)"]
  B --> C{contrapressão?}
  C -- cheio --> D["descarta e conta"]
  C -- cabe --> E["pending.push"]
  E --> F["scheduler.request() — idempotente"]
  F --> G["um flush por tique"]
  G --> H["fold: anexar ou upsert por chave"]
  H --> I["janela em anel: corta pela frente"]
  I --> J["untrack + batch: items · lastBatch · dropped"]
  J --> K["o UI lê items() — nova referência, logo notifica"]
```

## Fluxo Principal

### A43 · Três cadências (`schedule.ts:21-88`) 🟢

| Modo | Mecanismo | Dedupe | Nota |
|---|---|---|---|
| `"microtask"` | `queueMicrotask` + flag `scheduled` | `request()` não faz nada enquanto houver flush pendente | Menor latência; o `cancel()` baixa a **flag**, por isso um microtask já na fila torna-se **no-op** |
| `"raf"` | `requestAnimationFrame` | o handle pendente | **Sem relógio de frames degrada para microtask**, para o caminho continuar exercitável fora do DOM |
| `number` | `setTimeout` reiniciado a cada pedido | — | *Debounce* de cauda: uma rajada contínua colapsa num disparo quando acalma |

O detalhe fino: **o microtask não se pode cancelar**, por isso o cancelamento é feito
pela flag, não pela fila (`:24-29`).

### A44 · `fold` — anexar ou *upsert* (`feed.ts:75-99`) 🟢

```mermaid
flowchart TD
  A["fold(current, incoming)"] --> B{"há key?"}
  B -- não --> C["current.concat(incoming) — ordem de chegada"]
  B -- sim --> D["next = current.slice()"]
  D --> E["indexByKey: Map chave → índice, sobre current"]
  E --> F["para cada item de incoming, por ORDEM DE CHEGADA"]
  F --> G{"a chave já existe?"}
  G -- sim --> H["next[at] = item — last-write-wins"]
  G -- não --> I["indexByKey.set(k, next.length) · next.push(item)"]
  H --> F
  I --> F
  F --> J{"há order?"}
  J -- sim --> K["next.sort(order) — estável"]
  J -- não --> L["ordem de inserção"]
```

Processar o lote **por ordem de chegada** é o que faz vinte empurrões à mesma chave
colapsarem no último valor — e é também o que torna uma **reentrega *at-least-once*
inofensiva**.

### A45 · O flush inteiro dentro de `untrack` + `batch` (`feed.ts:101-118`) 🟢

```mermaid
flowchart TD
  A["flush()"] --> B{"stopped · paused · pending vazio?"}
  B -- sim --> C["não faz nada"]
  B -- não --> D["incoming = pending · pending = []"]
  D --> E["untrack(() => batch(() => …))"]
  E --> F["next = fold(items.peek(), incoming)"]
  F --> G{"window e next.length > window?"}
  G -- sim --> H["evicted = next.length - window; next.splice(0, evicted); dropped += evicted"]
  G -- não --> I[segue]
  H --> J["items.set(next) — referência SEMPRE nova"]
  I --> J
  J --> K["lastBatch.set(incoming) — exactamente o que foi dobrado"]
```

As três escritas vão num só `batch`, por isso **nunca existe um estado intermédio
meio-aplicado**; e o `untrack` garante que ler `items.peek()` não cria dependências
espúrias se o flush correr dentro de um efeito.

### A46 · Contrapressão — sobre o buffer pendente (`feed.ts:122-137`) 🟢

```mermaid
flowchart TD
  A["push(item)"] --> B{stopped?}
  B -- sim --> C["no-op — nada escreve depois do teardown"]
  B -- não --> D{"bp e pending.length ≥ bp.max?"}
  D -- não --> E["pending.push · scheduler.request()"]
  D -- sim --> F{política}
  F -- "drop-newest" --> G["dropped += 1 e REJEITA o que chegou"]
  F -- "drop-oldest / bounded" --> H["overflow = length - max + 1; pending.splice(0, overflow); dropped += overflow"]
  H --> E
```

### A47 · Reconciliação do `unsub` quando a fonte termina sincronamente (`feed.ts:170-181`) 🟢

O caso-limite que o módulo trata com cuidado explícito, **com teste próprio**
(`test/feed.test.ts:224`):

```mermaid
flowchart TD
  A["let unsub = () => {} — declarado ANTES do subscribe<br/>(senão uma fonte síncrona apanhava a zona morta temporal)"] --> B["unsub = source.subscribe(push, ctl)"]
  B --> C{"a fonte chamou ctl.done/error DENTRO do subscribe?"}
  C -- sim --> D["stopped já é true: o stop() correu contra o PLACEHOLDER<br/>e o unsub real acabou de ser atribuído, órfão"]
  D --> E["if (stopped) unsub() — liberta-o agora"]
  C -- não --> F["onCleanup(stop) — teardown atado ao dono"]
```

### A48 · Adaptadores (`sources.ts:33-186`) 🟢

| Adaptador | Arranque | Fim | Libertação |
|---|---|---|---|
| `fromAsyncIterable` | laço `while (!stopped)` | `done` → `ctl.done()`; excepção → `ctl.error(e)` | `stopped = true`, e no `finally` chama `iterator.return()` |
| `fromEventTarget` | `addEventListener` | **nunca** (F39) | `removeEventListener` |
| `fromWebSocket` | `new WS(url, protocols)` + frame de abertura opcional | `onclose` → `ctl.done()`; `onerror` → `ctl.error` | `ws.close()` |
| `fromEventSource` | `new ES(url)` + dois listeners | **só** `readyState === 2` → `ctl.error` | remove listeners e `es.close()` |

A regra do SSE é a mais subtil: o `EventSource` dispara `error` **enquanto reconecta**
(`readyState` 0), e matar o feed nessa altura contrariava o propósito — **ingerir
através das reconexões**.

## Dependências

**`@dxjs/core`** apenas: signals, `untrack`, `batch`, `onCleanup`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Cadência em vez de mensagem | `feed.ts:1-14` | 🟢 |
| Cancelamento do microtask pela flag | `schedule.ts:24-29` | 🟢 |
| `"raf"` degrada para microtask fora do DOM | `schedule.ts` | 🟢 |
| Lote processado por ordem de chegada (torna *at-least-once* inofensivo) | `feed.ts:77-95` | 🟢 |
| Contrapressão no pendente, janela no visível | `feed.ts:33, 122` | 🟢 |
| `error` e `done` com o **mesmo** efeito | `feed.ts:157-168` | 🟢 |
| `unsub` declarado antes do `subscribe` | `feed.ts:170-181` | 🟢 |
| SSE só termina em `CLOSED` | `sources.ts:165-173` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `pending` | feed | Esvaziado a cada flush; limitado pela contrapressão |
| `items` | signal | Referência **sempre nova** a cada flush |
| `lastBatch` | signal | Exactamente o lote dobrado — 🟡 **não reposto pelo `clear()`** (F41) |
| `dropped` | signal | Soma contrapressão **e** evicções; **não** reposto pelo `clear()` (R100) |
| `stopped` / `paused` | feed | `stop()` idempotente; `resume()` faz flush imediato |
| `closed` | cada adaptador | Impede empurrões tardios |

## Observabilidade

`dropped` e `lastBatch` são a superfície de observação — pensados para *toasts* e
contadores de UI. 🟡 Não há registo nem métrica própria.

## Riscos e Lacunas

- 🔴 **F34 — O `AbortController` do `fromAsyncIterable` não está ligado a nada.** É criado e abortado no unsubscribe, mas `ac.signal` **nunca é lido** — nem passado ao iterador, nem a um `fetch`. Quem pára o laço é a flag `stopped`. **O comentário promete o contrário:** «Unsubscribe aborts an internal AbortController AND trips a flag». Código morto com documentação que induz em erro: um leitor conclui que um `AsyncIterable` que respeita sinais é interrompido de imediato, quando o laço só pára depois de o `next()` em curso resolver. (`sources.ts:36, 65`)
- 🟡 **F35 — Uma chave de Kafka igual a *string* vazia coalesce todos esses registos num só.** `key: (r) => r.key ?? \`${r.partition}:${r.offset}\`` usa `??`, que só cai para o alternativo com `null`/`undefined`: um `key: ""` é mantido e **todos** os registos de chave vazia partilham a chave de coalescência. Last-write-wins sobre chave vazia **colapsa registos distintos numa linha só**. Nenhum teste cobre o caso. (`kafka.ts:51`)
- 🟡 **F36 — Sem `window`, o array visível não tem limite nenhum.** Sem chave é `concat` para sempre; com chave, cada flush reconstrói um `Map` sobre o array inteiro — O(n) por flush. A contrapressão não ajuda: só olha para o pendente. **É a omissão**: `streamFeed({source})` ingere sem tecto.
- 🟡 **F37 — `bounded` é um alias de `drop-oldest`.** A união oferece três políticas; o código trata duas, e o próprio teste o assume. Uma API que promete três comportamentos e entrega dois faz escolher **por superstição**.
- 🟡 **F38 — `defaultParse` devolve a string crua tipada como `T`** quando o `JSON.parse` falha. Um frame malformado entra no feed como item válido e **só rebenta mais tarde, longe da origem**.
- 🟡 **F39 — `fromEventTarget` recebe `ctl` e nunca o usa.** Um feed sobre eventos **nunca termina**. Coerente com a natureza de um `EventTarget`, mas a assinatura promete um controlador que este adaptador ignora.
- 🟡 **F40 — `fromWebSocket` usa handlers de propriedade** (`ws.onopen = …`), **pisando** qualquer handler que o chamador tenha posto no socket que ele próprio passou. Os outros usam `addEventListener`.
- 🟡 **F41 — `clear()` não repõe `lastBatch`.** Depois de limpar, `items()` é `[]` mas `lastBatch()` **descreve conteúdo que já não existe** — e o `lastBatch` existe precisamente para *toasts*. O `dropped` tem a exclusão documentada; este não.
