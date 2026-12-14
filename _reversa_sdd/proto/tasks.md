# `proto` — Tarefas de Implementação

> **Unit:** módulo `proto` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/transport` (`method`, tipos da porta)
- [ ] Um codec de mensagens **fora deste pacote** (protobuf-es) — âmbito declarado
- [ ] Um `grpcNativeAdapter` ou `connectAdapter` que leia o `wire.grpc`

## Tarefas

- [ ] **T-01** — `fromFileDescriptorJson`
  - Origem: `proto.ts:119-149`
  - Pronto: `snake_case` do `protoc`; `package` qualifica o serviço (R230, R237); tolerante ao desconhecido (R236)
  - Confiança: 🟡 — **F117:** decidir se `input_type`/`output_type` saem do tipo ou passam a ser usados

- [ ] **T-02** — `kind` e rebaixamento
  - Origem: `proto.ts:31-37`, `:85`
  - Pronto: `serverStream` se `responseStream`; resto `unary` (R232)
  - Confiança: 🔴 — **corrige F114:** levar `requestStream` para o `wire.grpc`, para o adaptador saber que tem de conduzir o enquadramento

- [ ] **T-03** — Idempotência
  - Origem: `proto.ts:58-60`
  - Pronto: `NO_SIDE_EFFECTS` e `IDEMPOTENT` contam (R233)
  - Confiança: 🟢

- [ ] **T-04** — Montagem do mapa
  - Origem: `proto.ts:74-90`
  - Pronto: id `Serviço.Método`; `wire.grpc = {service, method}` (R231)
  - Confiança: 🟡 — **F116:** detectar colisão de ids em vez de sobrescrever

- [ ] **T-05** — Chave simples e poda
  - Origem: `proto.ts:91-99`
  - Pronto: podada quando ambígua **entre serviços** (R234)
  - Confiança: 🟡 — **F115:** contar serviços distintos, não ocorrências; e recusar método repetido no mesmo serviço

- [ ] **T-06** — `method(id)`
  - Origem: `proto.ts:103-107`
  - Pronto: lança `proto: no method "<id>"` (R235)
  - Confiança: 🟡 — **F113:** `Map` ou `Object.create(null)`; **a mesma correcção serve ao `@dxjs/openapi`**

## Tarefas de Teste

- [ ] **TT-01** — Mapeamento de um serviço: ids, `service`, `method`, `kind`, `wire.grpc`, `idempotent`, chave simples *(existe)*
- [ ] **TT-02** — `method("nope")` ⇒ lança *(existe)*
- [ ] **TT-03** — `IDEMPOTENT` também conta *(existe)*
- [ ] **TT-04** — Chaves simples ambíguas entre dois serviços ⇒ podadas, qualificados intactos *(existe)*
- [ ] **TT-05** — `snake_case` com `package`, `server_streaming` e chave simples *(existe)*
- [ ] **TT-06** — 🔴 `client_streaming: true` ⇒ o descritor **declara-o** (F114)
- [ ] **TT-07** — 🔴 Bidireccional ⇒ distinguível de um `serverStream` simples (F114)
- [ ] **TT-08** — 🟡 `method("toString")`, `("constructor")`, `("valueOf")`, `("hasOwnProperty")`, `("__proto__")` ⇒ **lançam** (F113)
- [ ] **TT-09** — 🟡 Método repetido no mesmo serviço ⇒ erro, ou o primeiro preservado; a chave simples **não** é podada (F115)
- [ ] **TT-10** — 🟡 Serviço `a` + método `b.c` vs serviço `a.b` + método `c` ⇒ ids distintos, ou colisão detectada (F116)
- [ ] **TT-11** — Serviço sem nome e método sem nome ⇒ saltados (R236)
- [ ] **TT-12** — `protoServices([])` ⇒ mapa vazio, `method(x)` lança
- [ ] **TT-13** — Descritor sem `package` ⇒ o id do serviço é o `name` nu (R237)
- [ ] **TT-14** — 🟡 `input_type`/`output_type` presentes ⇒ comportamento declarado (F117)

## Ordem Sugerida

1. **T-02** com **TT-06 e TT-07 primeiro** — é o único 🔴 e é informação que se perde.
2. **T-06** com **TT-08** — uma linha, e fecha o mesmo buraco em dois pacotes.
3. **T-04 → T-05** com **TT-09 e TT-10** — colisões e poda.
4. **T-01, T-03** com **TT-11…TT-14** — normalização e o que não tem cobertura.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F114 — `client_streaming` desaparece do descritor** (medido). O comentário manda conduzir o enquadramento, e não há por onde saber que é preciso | Acrescentar `wire.grpc.requestStream`? |
| 🟡 2 | **F113 — chaves do protótipo furam `method(id)`** aqui **e** no `@dxjs/openapi` (medido). A L8 fechou a mesma família no `@dxjs/query` | `Map` ou `Object.create(null)` nos dois pacotes? |
| 🟡 3 | **F115, F116, F117** — método repetido, colisão de id, tipos descartados | Quais entram? |
