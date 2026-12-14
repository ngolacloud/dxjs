# `openapi` — Tarefas de Implementação

> **Unit:** módulo `openapi` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/transport` (porta, `method`)
- [ ] Um `openapi.json` de teste, **tratado como não confiável**
- [ ] 🔴 **Decidir F67 antes de aceitar `pattern` de documentos de terceiros**
- [ ] Nenhuma dependência do `@dxjs/forms`: o encaixe é por forma

## Tarefas

- [ ] **T-01** — Varrimento de `paths × verbos`
  - Origem: `openapi.ts:22-24`, `:89-96`
  - Pronto: os 7 verbos; idempotência `get head put delete options` (R160); corpo só em `post put patch` (R161)
  - Confiança: 🟢

- [ ] **T-02** — Id e `service`
  - Origem: `openapi.ts:35-44`
  - Pronto: `operationId` ou `<verbo><SegmentosCapitalizados>`; `service` = tag → 1.º segmento → `"api"`
  - Confiança: 🟡 — **F70:** detectar colisão em vez de sobrescrever

- [ ] **T-03** — `pathValue`
  - Origem: `openapi.ts:46-53`
  - Pronto: literal quando não há `{`; `encodeURIComponent` nos parâmetros
  - Confiança: 🟡 — **F71:** parâmetro em falta deve **falhar**, não mutilar o caminho

- [ ] **T-04** — Esquema do corpo e dos parâmetros
  - Origem: `openapi.ts:55-72`
  - Pronto: prefere `application/json` (R162); só `query` e `path`, sem `schema` ⇒ `{type:"string"}` (R163)
  - Confiança: 🟢

- [ ] **T-05** — `deref` de `$ref`
  - Origem: `schema.ts:26-31`, `:58-64`
  - Pronto: até 10 níveis, só em `#/components/schemas/…` (R164)
  - Confiança: 🟢

- [ ] **T-06** — `safePattern` com portão e cache
  - Origem: `schema.ts:33-56`
  - Pronto: padrão que não compila ⇒ «sem pattern» (R168)
  - Confiança: 🔴 — **corrige F67:** o portão tem de apanhar `((a+))+$`, `(a|a)*$` e `^(([a-z])+.)+[A-Z]([a-z])+$`; o tecto de 2048 não protege
  - 🟡 **F72:** dar tecto à cache, ou torná-la por documento

- [ ] **T-07** — `checkValue` na ordem declarada
  - Origem: `schema.ts:79-100`
  - Pronto: tipo → comprimento → email → pattern → min/max → enum; uma mensagem por campo (R167)
  - Confiança: 🟢

- [ ] **T-08** — `compileValidator`
  - Origem: `schema.ts:104-125`
  - Pronto: *closure*, sem código gerado (R159); vazio conta como ausente (R166)
  - Confiança: 🟡 — **F68:** percorrer `properties ∪ required` · **F69:** decidir `allOf`/`oneOf`/`anyOf`

- [ ] **T-09** — `openapiClient(doc, transport).call`
  - Origem: `openapi.ts:100-107`
  - Pronto: corre sobre qualquer adaptador da porta
  - Confiança: 🟢

- [ ] **T-10** — `method(id)` / `validator(id)`
  - Origem: `openapi.ts:108-116`
  - Pronto: id desconhecido ⇒ lança / validador vazio (R169)
  - Confiança: 🟡 — **F113:** usar `Object.create(null)` ou `Object.hasOwn`

## Tarefas de Teste

- [ ] **TT-01** — Os 7 verbos ⇒ idempotência e `query: !hasBody` correctas (R160, R161)
- [ ] **TT-02** — `service` sem tag ⇒ primeiro segmento; sem segmento ⇒ `"api"`
- [ ] **TT-03** — 🟡 `/users/{id}` e `/users/id` ⇒ **dois** descritores distintos (F70)
- [ ] **TT-04** — `/users/{id}` com `"a b"` ⇒ `/users/a%20b` (RF-05)
- [ ] **TT-05** — 🟡 `/users/{id}` sem `id` ⇒ **erro**, não `/users/` (F71)
- [ ] **TT-06** — Corpo sem `application/json` ⇒ primeiro `content` (R162)
- [ ] **TT-07** — Parâmetro `header`/`cookie` ⇒ ignorado (R163)
- [ ] **TT-08** — `$ref` encadeado ⇒ resolvido; 11 níveis ⇒ pára (R164)
- [ ] **TT-09** — Campo obrigatório a `""`, `null` e `undefined` ⇒ «is required» (R166)
- [ ] **TT-10** — Campo opcional vazio ⇒ sem erro (R166)
- [ ] **TT-11** — Campo que falha tipo **e** enum ⇒ **uma** mensagem (R167)
- [ ] **TT-12** — `pattern` que não compila ⇒ tratado como sem pattern (R168)
- [ ] **TT-13** — 🔴 `(a+)+$` e `(a*)*$` ⇒ rejeitados (já passam hoje)
- [ ] **TT-14** — 🔴 `((a+))+$`, `(a|a)*$` e `^(([a-z])+.)+[A-Z]([a-z])+$` ⇒ **rejeitados** (F67)
- [ ] **TT-15** — 🔴 Validação com qualquer destes ⇒ termina em **menos de 50 ms** com 32 caracteres (F67)
- [ ] **TT-16** — 🟡 `required` com chave fora de `properties` ⇒ exigido (F68)
- [ ] **TT-17** — 🟡 Esquema `allOf` ⇒ valida as propriedades dos ramos (F69)
- [ ] **TT-18** — 🟡 `method("toString")` e `validator("constructor")` ⇒ lança / validador vazio (F113)
- [ ] **TT-19** — 🟡 Dois documentos distintos ⇒ a cache de regexes não cresce sem limite (F72)
- [ ] **TT-20** — Nenhum `eval`, `new Function` nem geração de código: o portão `gate:no-eval` passa (R159)

## Ordem Sugerida

1. **T-06** com **TT-13…TT-15 primeiro** — é o único 🔴 e é segurança.
2. **T-01 → T-02 → T-03 → T-04** com **TT-01…TT-07** — os descritores.
3. **T-05 → T-07 → T-08** com **TT-08…TT-11, TT-16, TT-17** — a validação.
4. **T-09 → T-10** com **TT-18**.
5. **TT-20** no fim, como portão.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F67 — o portão anti-ReDoS não cobre três formas conhecidas** (medido: 26 caracteres não terminam em 10 s; OWASP 1,8 ms → 462 ms entre n=20 e n=32). O tecto de 2048 é irrelevante | Limitar o tempo de execução (fatiar, `Worker`, ou um motor linear), em vez de tentar classificar o padrão? |
| 🟡 2 | **F68/F69 — o validador ignora `required` fora de `properties` e valida zero em esquemas compostos** | Alargar o âmbito ou documentar «valida zero» de forma visível? |
| 🟡 3 | **F70, F71, F72, F113** — colisão de ids, caminho mutilado, cache global, chaves de protótipo | Quais entram? |
