# `transport` — Tarefas de Implementação

> **Unit:** módulo `transport` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` com signals, `effect`, `untrack`, `onCleanup`
- [ ] Node ≥ 22 (`AbortSignal.any`, `AbortSignal.timeout`, `fetch` nativo)
- [ ] Tecto de tamanho: **5120 B gzip** (`scripts/size.mjs:30`)
- [ ] Ler o [ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) antes de tocar no contrato

## Tarefas

- [ ] **T-01** — Fixar o contrato da porta: `unary`, `serverStream`, `caps`
  - Origem: `packages/transport/src/port.ts:1-17`
  - Pronto: nenhum consumidor lê `wire`; o campo só é visível a adaptadores
  - Confiança: 🟢

- [ ] **T-02** — `MethodDescriptor` e o construtor `method({id})`
  - Origem: `port.ts:86-105`
  - Pronto: o id parte-se pelo **último** ponto; `kind` por omissão `"unary"`
  - Confiança: 🟢

- [ ] **T-03** — `withInterceptors` por `reduceRight`
  - Origem: `port.ts:111-115`
  - Pronto: o **primeiro** da lista é o mais exterior e corre primeiro à entrada
  - Confiança: 🟢

- [ ] **T-04** — `retry.ts`: `attemptSignal` e `backoffDelay`
  - Origem: `retry.ts:21-27`
  - Pronto: `AbortSignal.any([outer, timeout])`, ou só um, ou nenhum; `backoffDelay` **aceita sinal**
  - Confiança: 🟢

- [ ] **T-05** — `rest.ts`: cliente tipado com repetição e portão de idempotência
  - Origem: `rest.ts:97-106, 142-144`
  - Pronto: `canRetry` conforme R40; 5xx/429/408 repetem, outro 4xx nunca; aborto do chamador é final
  - Confiança: 🟢

- [ ] **T-06** — `isTrustedOrigin` e anexação condicional do bearer
  - Origem: `rest.ts:81-94, 135-137`
  - Pronto: relativo ⇒ confiável; absoluto com `base` absoluta ⇒ comparar origens; absoluto sem base ⇒ **não** confiável (H4)
  - Confiança: 🟢
  - 🔴 **Decidir F15 antes de fechar:** hoje `opts.headers` é fundido **depois** da verificação

- [ ] **T-07** — `restAdapter` com as omissões do descritor
  - Origem: `adapters.ts:41-55`
  - Pronto: verbo `GET` se `idempotent`, senão `POST`; caminho `/{service}/{method}`; corpo só fora de `GET`/`HEAD`/`DELETE` (R53)
  - Confiança: 🟢

- [ ] **T-08** — `connectAdapter` unário
  - Origem: `connect.ts`
  - Pronto: `caps` todos a falso; stream lança `unimplemented`
  - Confiança: 🟢

- [ ] **T-09** — `createLiveSource`: uma `EventSource` multiplexada por tópicos
  - Origem: `sse.ts:1-8`
  - Pronto: um delta por mudança, sem sondagem; subscrição por tópico
  - Confiança: 🟢

- [ ] **T-10** — Retoma por cursor no URL
  - Origem: `sse.ts:9-18, 100-104`
  - Pronto: `?lastEventId=<último aplicado>` na ligação nova (o browser proíbe o cabeçalho)
  - Confiança: 🟢

- [ ] **T-11** — As três guardas de reconexão
  - Origem: `sse.ts:91-99, 106-121, 143-147`
  - Pronto: (a) tópico ignora a redelivery já dobrada; (b) *backoff* com tecto e desistência; (c) **só `CLOSED`** abre ligação nova; `open` limpo repõe o contador
  - Confiança: 🟢

- [ ] **T-12** — `sseAdapter`: leitor de frames por `fetch`
  - Origem: `adapters.ts:127-131, 169-170` (fluxograma no `design.md`)
  - Pronto: normaliza `\r\n`, corta por `\n\n`, trata `data:`/`id:`/`retry:`, tenta `JSON.parse` e cai na *string* crua
  - Confiança: 🟢

- [ ] **T-13** — Limite de 1 MiB por frame sem fronteira
  - Origem: `adapters.ts:213-220`
  - Pronto: **lança** em vez de esgotar a memória (M7)
  - Confiança: 🟢

- [ ] **T-14** — Fixar o `retry:` do servidor entre 250 ms e 30 000 ms
  - Origem: `adapters.ts:196-201`
  - Pronto: `retry: 0` **não** vira ciclo quente (M6)
  - Confiança: 🟢

- [ ] **T-15** — Reconexão com *full jitter*
  - Origem: `adapters.ts:233-239`
  - Pronto: `ceil = min(retryMs * 2^n, maxRetryMs)`; `delay = minRetryMs + random()*(ceil-minRetryMs)`
  - Confiança: 🟢

- [ ] **T-16** — `wsAdapter` com credencial em frame
  - Origem: `ws.ts:23-29`
  - Pronto: `{type: "authorization", …}` como **primeiro** frame, sempre; `caps.bidi: true` (M9)
  - Confiança: 🟢
  - 📝 A spec do backend tem de exigir: **autenticar esse frame e não emitir nada antes de validar**

- [ ] **T-17** — `resource` com geração e aborto
  - Origem: `resource.ts:30-36, 40-82`
  - Pronto: `my = ++gen`, aborta o controlador anterior, descarta resposta velha; `idempotent ?? true` (R44, M8)
  - Confiança: 🟢
  - 🟡 Passar o sinal ao `backoffDelay` (F17) — o parâmetro existe para isto

- [ ] **T-18** — `liveSignal` com negociação de capacidade
  - Origem: `live.ts:54-92`
  - Pronto: stream se `caps.serverStream`, senão sondagem de 2 000 ms; `effect` re-subscreve quando o `req` muda; `onCleanup(stop)`
  - Confiança: 🟢
  - 🟡 Incluir `controller.signal` também no caminho de sondagem (F18)

- [ ] **T-19** — `inMemoryAdapter` e `embeddedAdapter`
  - Origem: `adapters.ts:267-291`
  - Pronto: `inProcess` e `binary` a verdadeiro; o embutido delega no `invoke` do hospedeiro
  - Confiança: 🟢
  - 🟡 **Falhar cedo** se um manipulador unário devolver `AsyncIterable` (F19)

- [ ] **T-20** — `composeTransport`
  - Origem: `adapters.ts:245-251`
  - Pronto: unário de um adaptador, stream de outro; REST + SSE provado (R54)
  - Confiança: 🟢

- [ ] **T-21** — Fechar a superfície e passar o portão de tamanho
  - Origem: `index.ts` · `scripts/size.mjs:30`
  - Pronto: `gate:size` verde a 5120 B
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — `POST` sem opt-in e 503 ⇒ **zero** repetições (RF-04)
- [ ] **TT-02** — `PUT` com 503, 503, 200 ⇒ duas repetições com *backoff*
- [ ] **TT-03** — `GET` com 404 ⇒ nenhuma repetição (R41)
- [ ] **TT-04** — `POST` com `Idempotency-Key` ⇒ repete
- [ ] **TT-05** — Aborto do chamador ⇒ erro propagado, sem repetição (R42)
- [ ] **TT-06** — Bearer **não** anexado a URL absoluto de outra origem (R43) — **o teste do H4**
- [ ] **TT-07** — 🔴 Bearer **vindo de `ctx.auth` pelo adaptador** com `wire.http.path` absoluto: afirmar o comportamento (F15)
- [ ] **TT-08** — `CONNECTING` não abre ligação nova; `CLOSED` abre com `?lastEventId=` (R52)
- [ ] **TT-09** — Redelivery inclusiva não é contada duas vezes (R51)
- [ ] **TT-10** — `retry: 0` do servidor é fixado em 250 ms (R46)
- [ ] **TT-11** — Frame acima de 1 MiB sem fronteira ⇒ lança (R47)
- [ ] **TT-12** — `resource`: duas buscas, a primeira mais lenta ⇒ só a segunda escreve (R45)
- [ ] **TT-13** — `liveSignal` sem `caps.serverStream` ⇒ sonda de 2 000 em 2 000 ms (R50)
- [ ] **TT-14** — `liveSignal` re-subscreve quando o `req` reactivo muda
- [ ] **TT-15** — `composeTransport` com REST + SSE: unário por um, stream por outro
- [ ] **TT-16** — `withInterceptors`: a ordem de entrada é a ordem da lista
- [ ] **TT-17** — SSE em browser real, multiplexado (`e2e/csp/live.test.mjs`)

## Ordem Sugerida

1. **T-01 → T-02 → T-03** — a porta. Nada depois disto faz sentido sem o contrato fixo.
2. **T-04** — as primitivas de resiliência, **com** o parâmetro de sinal desde o início (evita F17/F18).
3. **T-05 → T-06 → T-07** — REST. **TT-06 antes de T-06.** Parar em T-06 para decidir F15.
4. **T-09 → T-10 → T-11** — `createLiveSource`. **TT-08 antes de T-11**: distinguir `CONNECTING` de `CLOSED` é o erro fácil de cometer.
5. **T-12 → T-13 → T-14 → T-15** — o outro caminho de SSE, com os limites desde o início.
6. **T-16** — WebSocket, independente.
7. **T-17 → T-18** — `resource` e `liveSignal`, que dependem de T-04.
8. **T-08, T-19, T-20** — Connect, in-process e composição.
9. **T-21** — fecho. 5120 B é o maior orçamento do motor, mas é finito.

**Bloqueios:** T-06 está bloqueada por uma decisão de segurança (F15). T-17/T-18
dependem de T-04. T-20 depende de T-07 e T-12.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F15 — guarda de origem incompleta:** `opts.headers` (onde o `restAdapter` põe o `authorization` vindo de `ctx.auth`) é fundido **depois** da verificação de origem. Um descritor com `wire.http.path` absoluto para outra origem levaria o bearer | Fechar a guarda (verificar também `opts.headers`/`options.headers()`), ou declarar por escrito que os descritores são origem de confiança? |
| 🟡 2 | **F16 — duas retomas:** cabeçalho num caminho, parâmetro no outro. Um servidor que só saiba um perde eventos **em silêncio** | Exigir ambos na spec do backend, ou unificar? |
| 🟡 3 | **F17/F18 — sinais em falta** no `backoffDelay` do `resource` e na sondagem do `liveSignal` | Correcção simples, sem decisão de produto: agendar |
| 🟡 4 | **F19 — in-process aceita `AsyncIterable` em `unary`** em silêncio | Falhar cedo? |
