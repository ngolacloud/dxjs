# `edge` — Tarefas de Implementação

> **Unit:** módulo `edge` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] Node ≥ 22 com `node:http2` (para o cliente gRPC) — o handler em si é agnóstico
- [ ] `@dxjs/transport` para o adaptador
- [ ] Tecto de tamanho: **3072 B gzip**
- [ ] 🔴 **Decidir F42, F43 e F44 antes de usar este pacote em produção**

## Tarefas

- [ ] **T-01** — `createEdgeHandler` com encaminhamento por `pathname` exacto
  - Origem: `edge.ts:44-59`
  - Pronto: sem parâmetros, sem distinção de método; desconhecido ⇒ 404 `text/plain` (R105)
  - Confiança: 🟢

- [ ] **T-02** — `htmlResponse` com cabeçalhos de segurança por omissão
  - Origem: `edge.ts:34-41`
  - Pronto: `nosniff` e `strict-origin-when-cross-origin`, com o valor do chamador a ganhar por `has()` (L2)
  - Confiança: 🟢
  - 🟡 **Decidir F47:** acrescentar `frame-ancestors`/`x-frame-options` por omissão?

- [ ] **T-03** — `originFromHeaders` com `HOST_RE` e recurso ao loopback
  - Origem: `edge.ts:62-73`
  - Pronto: nome (com `_`) ou IPv6 entre `[]`, porta opcional; **porta validada no intervalo**; tudo o resto ⇒ `127.0.0.1` (L10)
  - Confiança: 🟢
  - ⚠️ A validação da porta existe porque cinco dígitos fazem `new Request` **lançar**

- [ ] **T-04** — Saneamento do `x-forwarded-proto`
  - Origem: `edge.ts:74-78`
  - Pronto: **exactamente** `http` ou `https`; arrays e listas rejeitados (R108)
  - Confiança: 🟢

- [ ] **T-05** — `toWebRequest` dentro de `try`, com 400 em falha
  - Origem: `edge.ts:123-133`
  - Pronto: nunca `uncaughtException` (R109); só passa corpo em métodos com corpo e com bytes (R110)
  - Confiança: 🟢

- [ ] **T-06** — `nodeListener`: leitura do corpo e escrita da resposta
  - Origem: `edge.ts:115-140`
  - Pronto: `error` ⇒ 400; rejeição do handler ⇒ 500 se os cabeçalhos ainda não saíram
  - Confiança: 🔴 — **três correcções pendentes:**
    - **F42:** encaminhar o `ReadableStream` para o `res`, em vez de `arrayBuffer()`
    - **F44:** `getSetCookie()` + `setHeader("set-cookie", lista)`
    - **F45:** tecto para o corpo do pedido

- [ ] **T-07** — `frame` e `deframe`
  - Origem: `grpc.ts:64-86`
  - Pronto: byte 0 identity, 4 bytes big-endian; `< 5 bytes` e corpo truncado ⇒ `GrpcError 13`; só a **primeira** mensagem (R114)
  - Confiança: 🟢

- [ ] **T-08** — `acquire`: sessão por chamada ou em pool
  - Origem: `grpc.ts:24-30, 99-118`
  - Pronto: sem `keepAlive`, uma sessão por chamada; com `keepAlive`, reutiliza e reconecta, e **`close()` passa a ser obrigatório** (L11); `setMaxListeners(0)` (R116)
  - Confiança: 🟢

- [ ] **T-09** — Chamada unária com leitura de trailers
  - Origem: `grpc.ts:127-211`
  - Pronto: `te: trailers`; recolher `grpc-status`/`grpc-message` de `response` **e** de `trailers`, com os trailers a ganhar; `status ≠ "0"` ⇒ `GrpcError`; corpo vazio ⇒ `Uint8Array` vazio (R112, R113)
  - Confiança: 🟢

- [ ] **T-10** — Descodificação do `grpc-message`
  - Origem: `grpc.ts:168-180`
  - Pronto: um `%` solto **rejeita com `GrpcError`**, não derruba o processo
  - Confiança: 🔴 — **corrige F43**

- [ ] **T-11** — `finish` idempotente
  - Origem: `grpc.ts:196-211`
  - Pronto: corre uma vez, remove o listener de erro, fecha a sessão sem pool (R115)
  - Confiança: 🟢

- [ ] **T-12** — `deadlineMs` e `stream.setTimeout`
  - Origem: `grpc.ts:154-159`
  - Pronto: fecha o stream e rejeita com `GrpcError 4`
  - Confiança: 🟡 — **considerar enviar `grpc-timeout`** ao servidor (F46)

- [ ] **T-14** — Limpar a dependência não usada
  - Origem: `packages/edge/package.json` vs `src/`
  - Pronto: `@dxjs/core` sai das `dependencies`, ou passa a ser usado
  - Confiança: 🟡 — **F147**, medido na revisão: zero importações em `src/`, `test/` e `dist/`

- [ ] **T-13** — `grpcAdapter` atrás da porta
  - Origem: `grpc-adapter.ts:19-54`
  - Pronto: `binary: true`, `serverStream: false`; streaming ⇒ `transportError("unimplemented")`; `wire.grpc` sobrepõe serviço/método; `timeoutMs` → `deadlineMs` (R117–R119)
  - Confiança: 🟢
  - 🟡 **Nota de fronteira:** este adaptador emite códigos **numéricos**; o `@dxjs/seiva` classifica por *string* (D-L3)

## Tarefas de Teste

- [ ] **TT-01** — `Host` com CRLF, espaço, caminho, *userinfo* e vazio ⇒ `127.0.0.1` (RF-03)
- [ ] **TT-02** — Porta de cinco dígitos ⇒ loopback, e `new Request` não lança (RF-04)
- [ ] **TT-03** — `x-forwarded-proto: "https, http"` ⇒ `http` (RF-05)
- [ ] **TT-04** — URL malformado ⇒ 400, sem `uncaughtException` (RF-06)
- [ ] **TT-05** — Caminho não registado ⇒ 404 `text/plain`
- [ ] **TT-06** — `/toString`, `/constructor`, `/__proto__` ⇒ 404 (hipótese refutada, manter como regressão)
- [ ] **TT-07** — `deframe` com `< 5` bytes e com corpo truncado ⇒ `GrpcError 13` (RF-07)
- [ ] **TT-08** — Resposta *trailers-only* com `grpc-status 5` ⇒ `GrpcError 5` (RF-08)
- [ ] **TT-09** — Sucesso com corpo vazio ⇒ `Uint8Array` vazio (R113)
- [ ] **TT-10** — `keepAlive` com a sessão a cair ⇒ nova sessão, transparente (R115)
- [ ] **TT-11** — Multiplexagem com `keepAlive` ⇒ sem aviso de `MaxListeners` (R116)
- [ ] **TT-12** — 🔴 `grpc-message: "falhou 100%"` ⇒ **rejeitar**, não matar o processo (F43)
- [ ] **TT-13** — 🔴 Resposta com dois `Set-Cookie` ⇒ **ambos** chegam ao cliente (F44)
- [ ] **TT-14** — 🔴 Handler que emite, espera 400 ms e emite ⇒ **primeiro byte antes dos 400 ms** (F42)
- [ ] **TT-15** — 🟡 POST grande ⇒ o processo não esgota a memória (F45)
- [ ] **TT-16** — 🟡 Árvore de dependências do pacote publicado ⇒ **sem** `@dxjs/core` (F147)

## Ordem Sugerida

1. **T-03 → T-04 → T-05** — o saneamento de entrada. **TT-01, TT-02 e TT-03 antes.**
2. **T-01 → T-02** — encaminhamento e resposta HTML. **TT-06 como regressão.**
3. **T-06** — a ponte para Node, **com as três correcções**. **TT-13 e TT-14 antes.**
4. **T-07 → T-08 → T-09 → T-10 → T-11** — o canal gRPC. **TT-12 antes de T-10.**
5. **T-12, T-13** — prazo e adaptador.

**Bloqueios:** T-06 e T-10 dependem das decisões 🔴. Enquanto T-06 não estiver
corrigida, **o streaming do `@dxjs/server` não existe em Node** — o que torna o ADR
0011 inconsequente neste caminho.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F42 — streaming anulado em Node** (medido: primeiro byte aos 442 ms de 443 ms). Anula, neste caminho, todo o trabalho do ADR 0011 | Encaminhar o corpo em stream para o `res`. Há razão para bufferizar? |
| 🔴 2 | **F43 — `%` solto no `grpc-message` mata o processo** (medido). É um caminho de servidor | Embrulhar o `decodeURIComponent` em `try` e degradar para a mensagem crua? |
| 🔴 3 | **F44 — `Set-Cookie` múltiplo colapsa** (medido: o primeiro cookie desapareceu) | Usar `getSetCookie()`? |
| 🟡 4 | **F45** corpo sem tecto · **F46** sem `grpc-timeout` · **F47** sem defesa de enquadramento | Decidir; nenhuma é bloqueante |
