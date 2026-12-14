# `stream` — Tarefas de Implementação

> **Unit:** módulo `stream` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` com `signal`, `untrack`, `batch`, `onCleanup`
- [ ] Decidir F34 (o `AbortController` morto) antes de documentar o adaptador

## Tarefas

- [ ] **T-01** — Escalonador de três cadências
  - Origem: `schedule.ts:21-88`
  - Pronto: `"microtask"` com dedupe por **flag** (o microtask não se cancela); `"raf"` com **degradação para microtask** sem relógio de frames; `number` como *debounce* de cauda
  - Confiança: 🟢

- [ ] **T-02** — `push` com contrapressão
  - Origem: `feed.ts:122-137`
  - Pronto: no-op depois de `stop()`; `drop-newest` rejeita o que chega; `drop-oldest`/`bounded` evictam pela frente e somam a `dropped` (R91, R95)
  - Confiança: 🟢
  - 🟡 **Decidir F37:** três políticas declaradas, duas implementadas

- [ ] **T-03** — `fold` sem chave e com chave
  - Origem: `feed.ts:75-99`
  - Pronto: `concat` ou `Map` de índice com *upsert* last-write-wins, **por ordem de chegada** (R93)
  - Confiança: 🟢

- [ ] **T-04** — `order` aplicado depois do fold, com `sort` estável
  - Origem: `feed.ts:96-97`
  - Pronto: itens de igual posto mantêm a inserção (R94)
  - Confiança: 🟢

- [ ] **T-05** — `flush` dentro de `untrack` + `batch`, com janela em anel
  - Origem: `feed.ts:101-118`
  - Pronto: referência **sempre nova**; `splice(0, evicted)`; as três escritas num só `batch` (R88, R89, R92)
  - Confiança: 🟢

- [ ] **T-06** — `pause`, `resume`, `clear`, `stop`
  - Origem: `feed.ts:142-155`
  - Pronto: `resume` faz **flush imediato**; `clear` não repõe `dropped` (R100, R101); `stop` idempotente
  - Confiança: 🟢
  - 🟡 **Decidir F41:** o `clear()` repõe o `lastBatch` ou não?

- [ ] **T-07** — `error` e `done` com o mesmo efeito
  - Origem: `feed.ts:157-168`
  - Pronto: ambos dobram o que chegou e terminam a ingestão (R96)
  - Confiança: 🟢

- [ ] **T-08** — Reconciliação do `unsub` síncrono
  - Origem: `feed.ts:170-181`
  - Pronto: `let unsub = () => {}` **antes** do `subscribe`; se `stopped` já for `true`, libertar o `unsub` real de imediato
  - Confiança: 🟢
  - ⚠️ Sem isto, uma fonte que termina dentro do próprio `subscribe` deixa o `unsub` órfão

- [ ] **T-09** — `fromAsyncIterable`
  - Origem: `sources.ts:33-65`
  - Pronto: laço `while (!stopped)`; `iterator.return()` no `finally`
  - Confiança: 🔴 — **ou ligar o `ac.signal` ao iterador, ou corrigir o comentário** (F34)

- [ ] **T-10** — `fromEventTarget`
  - Origem: `sources.ts:73-81`
  - Pronto: `addEventListener`/`removeEventListener`
  - Confiança: 🟡 — **o `ctl` nunca é usado**: documentar que este feed não termina (F39)

- [ ] **T-11** — `fromWebSocket`
  - Origem: `sources.ts:105-125`
  - Pronto: frame de abertura opcional; `onclose` → `done`; `onerror` → `error`
  - Confiança: 🟡 — **passar a `addEventListener`** para não pisar handlers do chamador (F40)

- [ ] **T-12** — `fromEventSource`
  - Origem: `sources.ts:165-173`
  - Pronto: **só** `readyState === 2` é terminal — um erro transitório não mata o feed (R99)
  - Confiança: 🟢

- [ ] **T-13** — Flag `closed` em todos os adaptadores
  - Origem: `sources.ts:6-8`
  - Pronto: nenhum callback tardio empurra depois do unsubscribe (R98)
  - Confiança: 🟢

- [ ] **T-14** — `defaultParse`
  - Origem: `sources.ts:21-28`
  - Pronto: `JSON.parse` com recurso à *string* crua (R102)
  - Confiança: 🟡 — **decidir F38**: hoje devolve a crua tipada como `T`

- [ ] **T-15** — `kafkaFeed`
  - Origem: `kafka.ts:43-57`
  - Pronto: coalesce por `key ?? partition:offset`, ordena por offset ascendente; com várias partições a ordem é a do gateway (R103)
  - Confiança: 🟡 — **corrigir F35**: `key: ""` colapsa registos distintos

- [ ] **T-16** — Documentar o tecto do visível
  - Origem: `feed.ts:76`
  - Pronto: dizer, **onde se escolhem as opções**, que sem `window` não há limite (F36)
  - Confiança: 🟡

## Tarefas de Teste

- [ ] **TT-01** — Mil pushes no mesmo tique ⇒ **uma** escrita de `items()` (RF-02)
- [ ] **TT-02** — Vinte pushes à mesma chave num lote ⇒ um item com o último valor (RF-06)
- [ ] **TT-03** — `window: 100` com 150 dobrados ⇒ 100 itens e `dropped += 50` (RF-08)
- [ ] **TT-04** — `drop-newest` rejeita; `drop-oldest` evicta (RF-09)
- [ ] **TT-05** — `"raf"` fora do DOM degrada para microtask (RF-03)
- [ ] **TT-06** — Microtask já enfileirado após `cancel()` é no-op (RF-04)
- [ ] **TT-07** — Fonte que chama `done()` dentro do `subscribe` ⇒ `unsub` libertado (RF-10) — *o teste do caso-limite*
- [ ] **TT-08** — `EventSource` em `readyState 0` ⇒ feed **não** termina (R99)
- [ ] **TT-09** — Push depois de `stop()` é no-op; `stop()` duas vezes não lança (R95)
- [ ] **TT-10** — `clear()` ⇒ `items()` vazio e `dropped` **mantido** (R100)
- [ ] **TT-11** — `resume()` faz flush imediato do acumulado (R101)
- [ ] **TT-12** — 🟡 `key: ""` no Kafka: afirmar se colapsa (F35)
- [ ] **TT-13** — 🟡 `clear()` e `lastBatch()`: afirmar o comportamento (F41)
- [ ] **TT-14** — 🔴 `AsyncIterable` que respeita `AbortSignal`: afirmar se é interrompido de imediato (F34)
- [ ] **TT-15** — 🟡 `WebSocket` injectado com handlers do chamador: afirmar se são pisados (F40)

## Ordem Sugerida

1. **T-01** — o escalonador: tudo o resto depende da cadência. **TT-05 e TT-06 antes.**
2. **T-03 → T-04 → T-05** — o fold e o flush, que são o coração. **TT-01 e TT-02 antes de T-05.**
3. **T-02** — contrapressão, depois de haver flush para proteger.
4. **T-06 → T-07 → T-08** — ciclo de vida. **TT-07 antes de T-08.**
5. **T-13 → T-09 … T-12** — a flag primeiro, depois os quatro adaptadores.
6. **T-14, T-15, T-16** — parse, Kafka, documentação.

**Bloqueios:** T-09 depende da decisão F34. Nada mais bloqueia.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F34 — `AbortController` criado, abortado e nunca lido**, com um comentário que promete o contrário | Ligar o sinal ao iterador (e ao `fetch` do chamador), ou corrigir o comentário? |
| 🟡 2 | **F35 — `key: ""` do Kafka colapsa registos distintos** (perda silenciosa de dados) | Usar `?? ` só para `null`/`undefined` **e** tratar `""` como ausente? |
| 🟡 3 | **F37 — `bounded` é alias de `drop-oldest`**; **F38** — frame malformado entra como item válido; **F39** — feed de eventos nunca termina; **F40** — handlers pisados; **F41** — `lastBatch` após `clear`; **F36** — visível sem tecto | Decidir uma a uma: nenhuma é urgente, todas são superfície pública |
