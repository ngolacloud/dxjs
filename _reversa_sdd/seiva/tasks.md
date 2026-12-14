# `seiva` — Tarefas de Implementação

> **Unit:** módulo `seiva` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/transport`
- [ ] `@dxjs/query` **só para tipos** — rever a classificação da dependência (F96)
- [ ] 🔴 **Ler a forma real do `GrpcError` do `@dxjs/edge` (`code: number`) antes de tocar na tabela**

## Tarefas

- [ ] **T-01** — `kindFromStatus`
  - Origem: `error.ts:41-50`
  - Pronto: a tabela de R197; 412 como conflito (R199); 403 distinto do 401 (R200)
  - Confiança: 🟡 — **F95:** decidir 408 e 425

- [ ] **T-02** — `CONNECT_KIND` e o ramo Connect/gRPC
  - Origem: `error.ts:53-65`, `:131-132`
  - Pronto: casa com **as duas formas** — `code: string` do `@dxjs/transport` e `code: number` do `@dxjs/edge`
  - Confiança: 🔴 — **corrige F89**

- [ ] **T-03** — `extractFields` nas três formas
  - Origem: `error.ts:67-88`
  - Pronto: `fields`, `errors`, `invalid[]`; array ⇒ a primeira mensagem
  - Confiança: 🟡 — **F93:** `fields: {}` **não** pode esconder `errors`

- [ ] **T-04** — Mensagem, `code` e `traceId`
  - Origem: `error.ts:90-93`, `:121-123`
  - Pronto: `detail` → `message` → `title` → `HTTP <status>`; `code`/`type`; `trace_id`/`traceId` (R201, R202)
  - Confiança: 🟢

- [ ] **T-05** — Ramo da rede
  - Origem: `error.ts:143-149`
  - Pronto: `AbortError` ⇒ `network` não retentável
  - Confiança: 🔴 — **corrige F90:** um `TypeError` de programação **não** é rede retentável (distinguir pela mensagem do `fetch`, por `cause`, ou embrulhar no adaptador)

- [ ] **T-06** — Guarda de idempotência
  - Origem: `error.ts:110`
  - Pronto: um `SeivaError` entra e sai igual (R203)
  - Confiança: 🟡 — **F94:** exigir `instanceof Error` **e** a presença de `kind`

- [ ] **T-07** — `seivaErrors()` interceptor
  - Origem: `error.ts:157-174`
  - Pronto: embrulha `unary` e `serverStream`, propaga `caps` sem tocar (R204)
  - Confiança: 🟢

- [ ] **T-08** — `liveInvalidation`
  - Origem: `events.ts:37-52`
  - Pronto: `AbortController`, `for await`, `void client.invalidate` (R206), pedido `{}` por omissão (R207), `onCleanup(stop)` (R205)
  - Confiança: 🔴 — **corrige F91:** distinguir abortada / terminada / rebentada, expor `onError` ou estado, e decidir a reconexão
  - 🟡 **F92:** avisar (ou devolver um sinal) quando não há *owner*

- [ ] **T-09** — Classificação das dependências de tipo
  - Origem: `package.json`, `events.ts:7`, `error.ts:7`
  - Pronto: `@dxjs/query` **e** `@dxjs/transport` passam a `peerDependencies` ou `devDependencies`, já que ambas desaparecem na compilação
  - Confiança: 🟡 — **F96**, alargado na revisão

## Tarefas de Teste

- [ ] **TT-01** — 422, 403, 401, 409, 412, 404, 503 ⇒ `kind` e `retryable` correctos *(existe)*
- [ ] **TT-02** — `errors` do RFC-9457 com arrays ⇒ a primeira mensagem *(existe)*
- [ ] **TT-03** — Idempotência de um `SeivaError` *(existe)*
- [ ] **TT-04** — Interceptor sobre o `inMemoryAdapter` *(existe)*
- [ ] **TT-05** — `liveInvalidation` invalida `["accounts"]` a partir de um evento *(existe)*
- [ ] **TT-06** — A mesma função sobre `restAdapter` e `embeddedAdapter` ⇒ erros idênticos *(existe — é a prova do ADR)*
- [ ] **TT-07** — 🔴 `GrpcError` com `code: 7`, `14`, `5` e `16` **produzido como o `@dxjs/edge` o produz** ⇒ `forbidden`, `server`/retentável, `not-found`, `rate-limit` (F89)
- [ ] **TT-08** — 🔴 `new TypeError("x.y is not a function")` ⇒ **não** é `network` nem retentável (F90)
- [ ] **TT-09** — 🔴 Stream que rebenta a meio ⇒ a aplicação é avisada (F91)
- [ ] **TT-10** — 🔴 Stream abortada pelo `stop()` ⇒ **não** é tratada como falha (F91)
- [ ] **TT-11** — 🟡 `liveInvalidation` fora de um *owner* ⇒ comportamento documentado ou aviso (F92)
- [ ] **TT-12** — 🟡 `{fields: {}, errors: {…}}` ⇒ os campos de `errors` chegam (F93)
- [ ] **TT-13** — 🟡 `{name: "SeivaError"}` forjado ⇒ é normalizado, não devolvido tal e qual (F94)
- [ ] **TT-14** — 🟡 408 e 425 ⇒ decisão aplicada e coberta (F95)
- [ ] **TT-15** — Envelope `{invalid: [{field, message}]}` ⇒ a terceira forma do `extractFields`
- [ ] **TT-16** — `AbortError` ⇒ `network`, **não** retentável
- [ ] **TT-17** — 🟡 `dist/index.js` sem ocorrência de `query` **nem de `transport`** ⇒ nenhuma das duas é de execução (F96)

## Ordem Sugerida

1. **T-02** com **TT-07 primeiro** — é o caso central do pacote a falhar, e o teste actual
   está a provar a forma errada: **corrigir o teste antes do código**.
2. **T-05** com **TT-08** — não marcar um *bug* como seguro de repetir.
3. **T-08** com **TT-09 e TT-10** — a stream morta é a promessa «sem polling» a quebrar.
4. **T-03 → T-06 → T-01** com **TT-12…TT-14** — precedência, guarda e estados.
5. **T-04, T-07, T-09** — o resto.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F89 — a tabela gRPC não casa com o `GrpcError` do próprio monorepo** (medido: 7, 14, 5 e 16 ⇒ `unknown`). O teste fabrica uma forma que nenhum adaptador produz | Aceitar as duas formas na tabela, ou normalizar no `@dxjs/edge`? É a mesma fronteira da lacuna **D-L3** |
| 🔴 2 | **F90 — `TypeError` de programação ⇒ rede retentável** (medido, com a mensagem do *bug* intacta) | Distinguir por `cause`, pela mensagem do `fetch`, ou embrulhar no adaptador? |
| 🔴 3 | **F91 — stream morta em silêncio** (medido: `hits` congelado, 1 abertura, sem `onError`). A promessa é «sem polling» | Expor `onError`/estado, reconectar como o SSE do `@dxjs/transport`, ou ambos? |
| 🟡 4 | **F92, F93, F94, F95, F96** | Quais entram? |
