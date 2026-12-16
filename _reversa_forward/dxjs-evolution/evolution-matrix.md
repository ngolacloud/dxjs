# DXJS — matriz de evolução

> Revisão `ae7cffa` · 2026-12-16 · relatório e roadmap em [`README.md`](README.md).
> **Estado:** ✅ implementado e verificado · 🟨 parcial · ⬜ não iniciado · ⛔ bloqueado.
> **Prova:** M = medido nesta sessão · R = medido pela extracção Reversa (código inalterado desde então) · L = lido no código, sem execução.
> **Prio:** P0/P1/P2 do prompt; o incremento (I-n) está no roadmap do README.
> Enquanto o `.reversa/reversa-config.json` estiver em `allowLegacyEdits: false`, **todos os itens ⬜/🟨 estão ⛔ para implementação**. A coluna Estado descreve o código, não a permissão.

## Distribuição, harness e performance

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| D-01 | Instalar a partir de artefactos num directório novo, sem o monorepo | ⬜ | `e2e/consumer` usa symlinks do workspace | M | alto: um tarball partido não é detectado | P0 · I-0 | `npm pack` → dir. novo → `npm install *.tgz` → `tsc` + bundle + 1 teste browser, no CI | — |
| D-02 | Hashes, SBOM, provenance e licenças dos artefactos | ⬜ | `.github/workflows/release.yml` | L | médio | P0 · I-10 | `SHA256SUMS` + SBOM (CycloneDX ou SPDX) anexos e verificados por um passo | D-01 |
| D-03 | Namespace próprio; não reutilizar o `@dxjs` alheio | 🟨 | `release.yml:6-10` documenta e evita o `npm publish` | L | alto se alguém fizer `npm i @dxjs/core` | P0 · I-10 | ADR 0005 decidido; README sem instrução ambígua | decisão |
| D-04 | Release e rollback reproduzíveis offline | 🟨 | tarballs por tag; lockfile presente | L | médio | P0 · I-10 | instalar a versão N e a N-1 a partir de tarballs locais, sem rede | D-01 |
| PF-01 | Orçamento para os 24 pacotes | 🟨 | `scripts/size.mjs` (15/24) | M | médio | P1 · I-0 | os 9 em falta com orçamento | — |
| PF-02 | Orçamento do fecho transitivo por app | ⬜ | — | M (app contador = 3 547 B gz) | médio | P1 · I-0 | portão falha se a app contador passar o orçamento fixado | PF-01 |
| PF-03 | Lista keyed com movimentos mínimos; aviso de chave duplicada | ⬜ | `dom/src/dom.ts:399-422` | M (troca 2/10 000 = 262 ms p50) | médio | P1 · I-6 | a troca faz ≤ 2 movimentos DOM (contado por `MutationObserver`); a troca cai ≥ 10× na baseline | I-0 |
| PF-04 | Bench reprodutível no repo (JSON + script) | 🟨 | só no `evidence/bench/` | M | baixo | P1 · I-0 | `scripts/bench` com amostras versionadas por SHA | — |
| PF-05 | DXJS vs React vs Angular, apps equivalentes | ⬜ | — | — | — | P2 · I-13 | §7 do prompt; versões fixadas; dados brutos | PF-04, decisão |
| PF-06 | Realtime 10/100/1 000 ev/s, p50/p95/p99 event-to-DOM | ⬜ | — | — | — | P1 · I-13 | ver §7 do prompt | R-02 |

## Contratos e transporte (§5.1)

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| T-01 | Capacidades anunciadas = capacidades reais | 🟨 | `transport/src/ws.ts:45` `bidi:true` sem API | L (N3) | médio | P0 · I-3 | teste que falha se `caps.bidi` sem método bidi; ou API bidi provada | — |
| T-02 | REST, Connect, gRPC (edge), SSE, WS, SOAP, Proto sobre o port | ✅ | `transport`, `edge`, `soap`, `proto`, ADR 0001 | M (651 testes) | — | — | — | — |
| T-03 | Erro unificado com Problem Details, `requestId` ≠ `traceId`, 401/403/409/412/422/429 | 🟨 | `transport/src/rest.ts`, `seiva/src/error.ts` | L + R (F89, F90) | alto: erro de programação visto como rede | P0 · I-2 | um tipo, testes por status, `retryAfter` lido | — |
| T-04 | Retry explícito com backoff + jitter + `Retry-After` + idempotência | 🟨 | `transport/src/retry.ts` (sem jitter nem `Retry-After`) | L (N4) | médio | P0 · I-2 | mutação nunca repetida sem `idempotent`/chave; jitter provado por semente | T-03 |
| T-05 | Rejeitar construções OpenAPI não suportadas, em vez de aceitar em silêncio | ⬜ | `openapi/src/schema.ts:40-56` | L (N5) + R (F67) | alto: ReDoS congela o separador | P0 · I-5 | os 3 casos do F67 + padrão inválido → erro de contrato | — |
| T-06 | Codegen determinístico de tipos/SDK (OpenAPI; proto se aplicável) | ⬜ | só o interpretador de runtime | L | médio | P0 · I-5 | `dxjs contract sync` idempotente; `check` falha com deriva; tipos negativos por `tsc` | T-05 |
| T-07 | Precisão (int64/decimal), datas, Unicode, limites de `$ref` | 🟨 | `deref` com profundidade 10 | L | médio | P0 · I-5 | fixtures com IDs > 2^53 preservados como string | T-06 |
| T-08 | `@dxjs/seiva` como perfil opcional sobre o port | 🟨 | `seiva/src` | R (F89–F91, F96) | alto (F91) | P0 · I-2/I-3 | F89/F90/F91 fechados com regressão | T-03, R-01 |

## Sessão, isolamento e segurança (§5.2)

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| A-01 | DI ligado à owner tree (linhas, ramos e rotas tardias vêem o `provide`) | ⬜ | `core/src/context.ts:18` | **M (N1)** | **alto**: tenant ou cliente por omissão, sem erro | P0 · I-1 | `ctx2.probe` passa a dar `2:luanda`; mesma prova para condicional e `lazy`; sem regressão nos 651 | I-0 |
| S-01 | Âmbito de sessão (query, streams, abort) destruído na troca de identidade | ⬜ | `query` tem `clear()` (F98) | R | alto | P0 · I-4 | resposta tardia da sessão A não repovoa a B (teste com atraso controlado) | A-01, T-03, R-01 |
| S-02 | Adapters BFF (cookie + CSRF) e SPA/OIDC sem segredos | ⬜ | nenhum `csrf` nos pacotes | L | alto | P0 · I-4 | fixture BFF; token nunca em `localStorage` nem URL (teste) | S-01 |
| S-03 | UI reflecte capacidades; o backend autoriza; 401/403 sem ciclo | 🟨 | guardas de rota síncronas | L | médio | P0 · I-4/I-7 | 401 → um único redirect; 403 → estado visível | RT-02 |
| S-04 | XSS em HTML/JSX/DOM/SSR/hidratação; CSP estrita em browser | ✅ | `dom/src/escape.ts`, `gate:no-eval`, `e2e/csp` | M (7/7) | — | — | manter; acrescentar SSR + hidratação ao e2e | — |
| S-05 | Edge: `Set-Cookie` múltiplo; `%` no `grpc-message` | ⬜ | `edge` | R (F43, F44) | **alto**: F43 mata o processo | P0 · I-2 | regressões dos dois casos | — |
| S-06 | k8s: guarda no LIST inicial e no `uid` | ⬜ | `k8s` | R (F124/F125) | alto | P0 · I-3 | regressões | — |

## Realtime (§5.3)

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| R-01 | Estados comuns `connecting…closed` para SSE/WS/feed | 🟨 | espalhados por `resource`/`sse`/`adapters` | L | médio | P0 · I-3 | um tipo de estado, testado nos 3 | T-03 |
| R-02 | Filas limitadas e descarte declarado | 🟨 | `stream/src/feed.ts` tem `Backpressure`; a fila do `ws.ts` não tem limite | L (N3) | médio | P0 · I-3 | nenhuma fila sem limite; contador de descartes exposto | — |
| R-03 | Cursor/replay, dedupe, gap → resync; sem prometer exactly-once | 🟨 | `Last-Event-ID` no SSE, `resourceVersion` no k8s | L | médio | P0 · I-3 | lacuna detectada → estado `stale` + snapshot | R-01 |
| R-04 | `liveInvalidation` não esconde falhas | ⬜ | `seiva` | R (F91) | alto | P0 · I-3 | morte do stream → estado visível + revalidação | R-01 |
| R-05 | WS com ticket curto obtido por canal autenticado | ⬜ | `ws.ts` autentica no 1.º frame | L | médio | P0 · I-3 | adapter de ticket; token longo nunca na query | S-02 |
| R-06 | Logs/terminal sem custo quadrático; `fatal` nunca perdido | ⬜ | `logs`, `terminal` | R (F136, F137, F118) | médio | P1 | 8 000 linhas em tempo linear; `fatal` sempre visível | — |

## Arquitectura, router, forms, query, componentes (§5.5–5.10)

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| A-02 | Providers tipados, override, disposal, detecção de ciclos | ⬜ | só `createContext` | L | médio | P1 | API sobre A-01 | A-01 |
| A-03 | Plugins versionados | ⬜ | — | — | baixo | P2 | — | A-02 |
| RT-01 | Nested/layout/Outlet/lazy/loader/guard | ✅ | `component/src/router.ts` | R | — | — | manter | — |
| RT-02 | Guardas e resolvers assíncronos; loaders depois das guardas | ⬜ | `Guard` síncrona; F12 | R | médio | P1 · I-7 | F12 com regressão | A-01 |
| RT-03 | Abort da navegação ou loader anterior; duas navegações concorrentes | ⬜ | sem `AbortController` no router | L | médio | P1 · I-7 | teste com 2 navegações e um loader lento | — |
| RT-04 | Caminhos, params e search tipados; construtor de URL | ⬜ | `params: Record<string,string>` | L | baixo | P1 · I-7 | testes de tipo negativos | — |
| RT-05 | Scroll, 404, falha de chunk, ciclo de redirects | 🟨 | `fallback` existe | L | médio | P1 · I-7 | um teste por caso | — |
| RT-06 | Bloqueio sem `fallback` não deixa ecrã vazio | ⬜ | F14 | R | médio | P1 · I-7 | aviso ou 404 | — |
| FM-01 | Grupos e arrays dinâmicos com caminhos tipados | ⬜ | `forms/src` | L | médio | P1 · I-9 | — | — |
| FM-02 | Validadores assíncronos canceláveis; `pending`; debounce | ⬜ | — | L | médio | P1 · I-9 | resultado obsoleto descartado (teste) | — |
| FM-03 | Erros de servidor aninhados; foco no 1.º erro; sem double-submit | ⬜ | — | L | médio | P1 · I-9 | — | T-03 |
| FM-04 | `refine` sem caminho não é engolido; caminho numérico | ⬜ | F130, F131 | R | **alto** (F130 submete dados reprovados) | P0 · I-9 | regressões | — |
| Q-01 | Mutations (pending/success/error), optimistic + rollback | ⬜ | `query/src` | L | médio | P1 · I-8 | — | T-03 |
| Q-02 | Infinite, cursor, GC/TTL, limites | ⬜ | — | L | médio | P1 · I-8 | — | — |
| Q-03 | Último observador não reescreve a política dos outros | ⬜ | F97 | R | alto | P0 · I-4 | regressão | — |
| Q-04 | `clear()` no logout limpa o ecrã | ⬜ | F98 | R | **alto** | P0 · I-4 | regressão | S-01 |
| Q-05 | Reconciliar realtime com fetch e optimistic por versão | ⬜ | — | — | médio | P1 · I-8 | — | R-03, Q-01 |
| C-01 | Boundaries async e de erro, suspense | 🟨 | `dom/src/async.ts` (`asyncView`/`suspense`), `onError` | L | — | P1 | — | — |
| C-02 | Web Components | 🟨 | `component/src/element.ts` | L | — | P1 | — | — |
| C-03 | Portals | ⬜ | — | L | baixo | P1 | — | — |

## SSR, DevTools, DX (§5.8, 5.11, 5.12)

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| SR-01 | `renderToString`/`renderToStream`/`hydrate` | ✅ | `server/src` | R | — | — | — | — |
| SR-02 | Streaming em Node pelo edge | ⬜ | F42 | R | alto (anula o ADR 0011) | P0 | regressão | — |
| SR-03 | Diagnóstico de mismatch; F20/F21/F23 | 🟨 | `server/src/render.ts:150` | R | médio | P1 | — | — |
| SR-04 | Contexto SSR isolado entre pedidos concorrentes | 🟨 | a pilha de contexto é global mas síncrona: é segura só enquanto o render for síncrono | L | médio | P0 · I-1 | 2 renders intercalados com `await` → zero fuga | A-01 |
| DV-01 | Inspector O(n); overhead medido | ⬜ | F106 (273×) | R | médio | P1 · I-14 | — | PF-04 |
| DV-02 | Redacção; não mostrar código-fonte | ⬜ | F107 | R | médio | P1 · I-14 | — | — |
| DV-03 | Fora do bundle de produção | 🟨 | pacote separado, opt-in | L | — | P1 | prova por bundle | — |
| DV-04 | Inspectors de router/forms/query/transport | ⬜ | — | — | — | P1 | — | — |
| DX-01 | CLI `dxjs new/dev/build/preview` | 🟨 | só `dxdev` (dev) | L | — | P1 · I-11 | app gerada num dir. novo passa os testes | D-01 |
| DX-02 | `generate …` idempotente, dry-run, sem overwrite | ⬜ | — | — | — | P1 · I-11 | — | DX-01 |
| DX-03 | `contract sync/check`, `doctor`, `migrate` | ⬜ | — | — | — | P1 · I-11 | — | T-06 |
| DX-04 | HMR: F27 (ciclo de reload), F29 (falha silenciosa), F26/F28 (guarda L4) | ⬜ | `dev` | R | alto (F26/F28) | P0 | regressões | — |

## UI, i18n, a11y (§5.13) e aplicação de referência (§6)

| Id | Requisito | Estado | Onde | Prova | Risco | Prio | Aceitação | Dep. |
|---|---|---|---|---|---|---|---|---|
| U-01 | Kit acessível CSP-safe com tokens e temas | ✅ | `ui` | M (e2e) + R | — | — | — | — |
| U-02 | Foco e Escape nos overlays | ✅ | F148 corrigido (#28) | R | — | — | — | — |
| U-03 | Teardown do `searchTimer` do `dataTable` | ⬜ | `ui/src/index.ts:354-361` | R (F1) | baixo | P1 | — | — |
| U-04 | Regressão visual e catálogo | 🟨 | `ui-gallery`, docs | L | — | P2 | — | — |
| U-05 | Auditoria WCAG 2.2 AA automática + manual | ⬜ | — | — | médio | P1 | axe ou equivalente no e2e + checklist manual | — |
| L-01 | pt-AO/EN; moedas AOA/NAD/ZAR/MZN | 🟨 | `i18n` | R (F142, F143) | **alto** (F143: facturação) | P0 | regressões | — |
| L-02 | Feriados com fonte oficial | ⛔ | F2 / D-L1 | R | — | — | decisão do dono (domínio) | — |
| E-01 | Cloud Console Reference App original | 🟨 | `examples/cloud-shell`, `examples/delonix-dx-console` (PoC) | M (e2e verde) | — | P1 · I-12 | §6 completo | I-1..I-9 |
| E-02 | Servidor de laboratório independente (Luanda/Windhoek) | ⬜ | `e2e/csp/live-server.mjs` (SSE mínimo) | L | — | P1 · I-12 | 2 processos, start/test/clean | — |
| E-03 | Falha de rede, troca de identidade, concorrência em browser | ⬜ | — | — | — | P1 · I-12 | — | S-01 |
| E-04 | `e2e/live-seiva` no CI | ⬜ | fora do CI | L | — | P2 | só com Seiva de teste autorizado | — |
| E-05 | PWA/offline opt-in | ⬜ | — | — | — | P2 | — | S-01 |
