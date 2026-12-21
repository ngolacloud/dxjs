# DXJS — Gate zero da evolução enterprise

> **Medido a:** 2026-12-16, 16:44–16:47 (hora local) · **Revisão:** `develop` @ `ae7cffa536bb92eabee64da2dfea068af48edd6b`
> (a árvore é igual à da `main` @ `37a26b8`, a revisão da auditoria anterior; `git diff --stat develop origin/main` vazio).
> **Onde:** worktree isolada, com `npm install` próprio, para que o build não escrevesse na checkout do projecto.
> **O que falta fazer, hoje:** [`PENDING.md`](PENDING.md) · **Matriz de requisitos:** [`evolution-matrix.md`](evolution-matrix.md) · **Evidências brutas:** [`evidence/`](evidence/)

## 0. Bloqueio que condiciona tudo o resto

O `.reversa/reversa-config.json` está com `allowLegacyEdits: false` e `allowedPaths: []`.
Pela regra do projecto (`CLAUDE.md`, `AGENTS.md`), **nenhum ficheiro fora das pastas do Reversa
pode ser criado ou alterado**. Isso inclui `packages/**`, `docs/**`, `scripts/**`, `e2e/**`,
`examples/**` e `.github/**`. Este Gate zero é, por isso, só leitura e medição, e tudo o que
escreve vive em `_reversa_forward/dxjs-evolution/`.

Para avançar para o código (P0 em diante), quem decide é o dono, editando ele próprio o ficheiro.
Proposta mínima, a ajustar:

```json
{
  "version": 1,
  "allowLegacyEdits": true,
  "allowedPaths": [
    "packages/**", "scripts/**", "e2e/**", "examples/**", "docs/**",
    ".github/workflows/**", "package.json", "package-lock.json",
    "README.md", "CHANGELOG.md", "DESIGN.md", "VERSIONING.md"
  ]
}
```

O caminho sugerido pelo prompt, `docs/engineering/dxjs-evolution-matrix.md`, só fica disponível depois
dessa liberação. Até lá, a matriz vive aqui.

## 1. Toolchain e estado

| Item | Valor |
|---|---|
| Node / npm | v24.14.1 / 11.11.0 (o `engines` pede ≥ 22; o CI usa 22) |
| TypeScript | 5.9.3 |
| esbuild | 0.28.x (`devDependencies` `^0.28.2`) |
| Playwright / Chromium | 1.65.0 / 158.0.8127.18 (headless) |
| Hospedeiro | 22 núcleos, carga média 4,8 → 12,8 durante a corrida (máquina partilhada) |
| Versão dos pacotes | `1.5.0` nos 24; última release `v1.5.0` (2026-11-27), tarballs no GitHub Release |
| Pacotes | 24 (`packages/*`), ~15 500 linhas em `src/` |
| ADRs no repo | **1** (`docs/adr/0001-transport-port-and-adapters.md`); os restantes 0002–0011 citados no código vivem como *ADRs retroactivos* em `_reversa_sdd/adrs/` |
| Extracção Reversa | fechada a 2026-12-14 (285 regras, 150 achados). **Os 23 pacotes fora do `ui` estão byte-a-byte iguais ao commit da extracção** (`git diff --stat e00fa67 HEAD -- packages ':!packages/ui'` vazio), por isso os achados medidos então continuam válidos |

## 2. Portões executados (todos os que o CI corre)

Comandos idênticos aos de `.github/workflows/ci.yml`, corridos em série. Logs: [`evidence/logs/`](evidence/logs/).

| Portão | Comando | rc | Duração | Resultado |
|---|---|---:|---:|---|
| check | `npm run check` (no-eval + jsx-types + testes + size) | 0 | 27,5 s | **651/651**, 0 skip, 0 todo |
| build | `npm run build` | 0 | 16,3 s | dist + `.d.ts` dos 24 + bundles das demos |
| consumidor tipado | `npm run typecheck:consumer` | 0 | 20,5 s | ok (ver limitação abaixo) |
| JSX e2e | `npm run test:jsx` | 0 | 0,9 s | 1/1 |
| CSP em browser real | `node --test e2e/csp/{csp,canvas,chart,vanilla,live,dash,shell}.test.mjs` | 0 | 2,9 s | 7/7 em Chromium, CSP estrita |
| HMR | `npm run test:hmr` | 0 | 1,4 s | 1/1 |
| cloud-shell | `npm run test:shell` | 0 | 1,3 s | 1/1 |
| site de docs | `node docs/build.mjs && node --test docs/test/docs.test.mjs` | 0 | 3,3 s | 1/1 |
| delonix-dx-console | build + `console.test.mjs` | 0 | 2,8 s | 1/1 |

**Fora do CI:** `e2e/live-seiva/*` (precisa de um Seiva vivo) e `npm run test:csp:chrome`
(Chrome de sistema). Nenhum deles corre em lado nenhum de forma automática.

**Limitação do "consumidor externo":** o `e2e/consumer` resolve `@dxjs/*` pelos *symlinks* do
workspace (`node_modules/@dxjs/x → ../../packages/x`). Prova os `.d.ts` publicados, **mas não prova
que um tarball instalado num directório novo funcione**. Essa prova não existe (matriz D-01).

## 3. Tamanhos (medidos, não os do README)

Ferramenta: [`evidence/tools/sizes.mjs`](evidence/tools/sizes.mjs) (esbuild, minify, ES2021, gzip-9 e brotli-11).
"Isolado" = `@dxjs/*` externos (o que o `gate:size` mede); "fecho" = com as dependências transitivas.

| Pacote | Isolado gz | Fecho gz / br | Orçamento `gate:size` | Uso do orçamento |
|---|---:|---:|---:|---:|
| core | 1 510 | 1 510 / 1 387 | 2 048 | 74 % |
| dom | 3 112 | 4 131 / 3 754 | 3 200 | **97 %** |
| component | 2 106 | 5 267 / 4 759 | 2 560 | 82 % |
| server | 3 540 | 5 973 / 5 357 | 3 584 | **99 %** |
| transport | 4 408 | 5 392 / 4 893 | 5 120 | 86 % |
| ui | 32 930 | 33 157 / 28 413 | 34 816 | 95 % |
| query · forms · openapi · seiva | 864 · 556 · 1 550 · 1 145 | 1 862 · 1 605 · 1 611 · 1 150 | 2 048 cada | — |
| stream · devtools · i18n · k8s · logs · terminal · shell | 1 590 · 1 013 · 518 · 668 · 682 · 661 · 1 665 | 2 574 · 4 243 · 1 552 · 7 038 · 2 345 · 1 761 · 3 082 | **sem orçamento** | — |
| charts | 65 571 | 66 279 / 57 672 | isento (Chart.js) | — |
| **app contador** (core+dom+component, tree-shaken) | — | **3 547 / 3 187** | — | — |

Leituras:

- **O README está desactualizado:** diz "~2.8 KB gzip" para uma app core+dom+component; o mesmo
  exemplo mede **3,5 KB**. Também diz "15 reactivity tests" (são 651) e mostra o `cdn/dxjs.js` com
  "~4.5 KB".
- **`server` (99 %) e `dom` (97 %) estão no limite.** Qualquer funcionalidade nova nesses dois
  pacotes rebenta o portão. Ou ela entra noutro pacote opt-in, ou o orçamento sobe por ADR.
- **9 dos 24 pacotes não têm orçamento**, e nenhum orçamento mede o fecho transitivo, que é o que
  uma app paga.

## 4. Baseline de runtime (lista chaveada de 10 000 linhas)

Ferramenta: [`evidence/bench/`](evidence/bench/). Chromium 158 headless, 12 corridas + 2 de aquecimento,
página nova por corrida, tempo síncrono até ao *layout* forçado. **Máquina partilhada (carga 6–10)**,
por isso os números absolutos servem de baseline local e não de comparação externa.

| Operação | p50 | p95 | min |
|---|---:|---:|---:|
| criar 10 000 linhas | 459,5 ms | 499,8 ms | 224,8 ms |
| actualizar 1 em cada 10 (1 000 sinais, em `batch`) | 84,6 ms | 107,1 ms | 44,6 ms |
| **trocar 2 linhas** | **261,8 ms** | 306,0 ms | 140,8 ms |
| limpar | 50,1 ms | 71,0 ms | 27,6 ms |
| heap depois de criar | 21,6 MB | | |

**Achado N2 (medido, e com a causa lida no código):** trocar 2 linhas custa mais de metade de criar
10 000. A causa está em `packages/dom/src/dom.ts:421`: a cada mudança do array, o efeito do `list()`
faz `insertBefore` de **todos os nós de todas as linhas**, mesmo das que não se moveram. Daí
10 000 operações DOM para uma troca de 2. A reconciliação devia mover só o mínimo (subsequência
crescente mais longa). O mesmo bloco também **não detecta chaves duplicadas** (a segunda linha com a
mesma chave reutiliza a primeira em silêncio) e passa ao `render` o índice do momento da construção,
que fica velho depois de reordenar.

## 5. Achados novos deste Gate zero

Ficam fora dos 150 da extracção Reversa, ou ampliam algum deles.

| Id | Severidade | Achado | Prova |
|---|---|---|---|
| **N1** | 🔴 | **O DI não está ligado à owner tree.** `provide`/`inject` usam uma pilha global síncrona (`core/src/context.ts:18`). No padrão documentado, `provide(Ctx, v, () => mount(App, host))`, uma linha que um `list()` acrescenta **depois** da montagem lê o valor por omissão: `montagem: 1:luanda` → `linha nova: 1:luanda2:DEFAULT`. O mesmo vale para ramos condicionais e para rotas `lazy`. A documentação (`docs/src/learn.ts:290`) afirma "dependency injection scoped by the owner tree", o que é falso. Numa consola multi-tenant, um componente construído tarde recebe o cliente ou o tenant por omissão, sem erro nenhum. A extracção registou o caso `async` (EC-13 do `core`), mas não este. | [`probes/ctx2.probe.ts`](evidence/probes/ctx2.probe.ts) (correr com `node --conditions=development`) |
| **N2** | 🟡 perf | Reconciliação do `list()` reinsere tudo; não detecta chaves duplicadas; índice velho | §4 + `dom.ts:399-422` |
| **N3** | 🟡 | **O `wsAdapter` anuncia `caps.bidi: true`**, mas o port não tem nenhuma operação bidireccional (`MethodKind = "unary" \| "serverStream"`). É uma capacidade anunciada sem implementação. A fila de mensagens não tem limite (`ws.ts:56`), e um fecho anormal (código 1006, por exemplo) termina o stream como se fosse um fim limpo, porque o `onclose` não lê o código. | leitura de `transport/src/ws.ts`, `port.ts:10,52-60` 🟡 (sem execução) |
| **N4** | 🟡 | Retry sem *jitter* e sem `Retry-After` (`transport/src/retry.ts`). Erros sem `request_id`/`trace_id` distintos (só existe `traceId` no `CallCtx`). | leitura |
| **N5** | 🟡 | O `openapi` aceita em silêncio um `pattern` que não consegue compilar, ou que recusa por risco de ReDoS: `safePattern` devolve `null`, e a propriedade **passa** a validação. A cache `reCache` não tem limite. Isto soma-se ao F67 (três formas de ReDoS passam o portão). | `openapi/src/schema.ts:40-56` |
| **N6** | 📄 | Os números do README estão desactualizados: tamanho da app mínima, contagem de testes e tamanho do `cdn/dxjs.js` (§3). | §3 |

## 6. Mapa por pacote (resumo; o detalhe está na matriz)

| Camada | Pacotes | Estado em relação ao prompt |
|---|---|---|
| Motor | `core`, `dom`, `component`, `jsx` | Sólido (signals, owner tree, batching, teardown, `html` + JSX no mesmo runtime, `asyncView`/`suspense`, `defineElement`). Lacunas: N1 (DI), N2 (listas), router simples (guardas síncronas, F12 loaders antes das guardas, sem tipos de caminho, sem abort, sem scroll) |
| Servidor | `server`, `edge` | `renderToString`/`renderToStream`/`hydrate` existem. F20/F21/F23 na hidratação; F42/F43/F44 no edge (streaming desaparece em Node, `%` no `grpc-message` mata o processo, dois `Set-Cookie` colapsam) |
| Contratos | `transport`, `openapi`, `proto`, `soap`, `seiva` | O port e os adapters estão bem desenhados (ADR 0001). Lacunas: N3, N4, N5, F67, F63, F89, F90, F91. Não existe geração de tipos (o `openapi` só interpreta em runtime) |
| Estado de servidor | `query`, `forms` | O `query` tem SWR, dedupe, invalidate e clear, mas **não tem** mutations, retry, infinite nem GC (e tem F97/F98). O `forms` tem valores, touched/dirty e zod, mas **não tem** arrays, validação assíncrona nem estado pending (F130/F131) |
| Realtime | `stream`, `transport/sse`, `k8s`, `logs`, `terminal` | `streamFeed` com backpressure (`drop-oldest`/`drop-newest`/`bounded`), Kafka via gateway, resume por `resourceVersion` no k8s. Lacunas: F124/F125 (guarda k8s), F137 (linha `fatal` perdida), F136/F118 (custo quadrático), máquina de estados do stream não uniformizada |
| UI | `ui`, `charts`, `canvas`, `shell` | 81 componentes segundo o README (não recontados), CSP-safe, F148 corrigido. Falta orçamento por componente e regressão visual |
| DX | `dev`, `devtools`, `i18n` | dxdev + HMR. **Não existe CLI** (`new`/`generate`/`doctor`/`migrate`). O devtools é O(n²) (F106) e mostra código-fonte (F107). O `i18n` tem F142/F143 |
| Distribuição | `release.yml` | Tarballs `npm pack` no GitHub Release. **Sem SHA256SUMS, SBOM, provenance nem prova de instalação num directório novo.** O scope `@dxjs` no npm é de terceiros (o próprio `release.yml` o documenta) |

## 7. Roadmap por dependências

A ordem vem do código, não da numeração do prompt. Cada incremento segue o ciclo
requisito → teste que falha → alteração mínima → positivos e negativos → baseline → docs → commit.

| # | Incremento | Fecha | Depende de | Porquê nesta posição |
|---|---|---|---|---|
| **I-0** | **Harness**: (a) prova de consumidor a partir de tarballs (`npm pack` → directório novo → `npm install` → `tsc` + bundle + teste em browser); (b) `scripts/bench/` com a lista de 10 000 linhas e amostras JSON; (c) `gate:size` alargado aos 24 pacotes e com orçamento do fecho transitivo para a app contador | D-01, PF-01/02 | liberação | Sem isto nenhuma melhoria seguinte é mensurável |
| **I-1** | **DI na owner tree** (N1): o `Scope` guarda o mapa de contextos activo na sua criação; os efeitos, as linhas de `list`, os ramos e as rotas `lazy` reconstroem-se sob esse mapa. A API não muda | A-01 | I-0 | É o alicerce de sessão/tenant (5.2), dos providers por rota (5.6) e do DI tipado (5.5) |
| **I-2** | **Erro unificado**: `HttpError`/`ConnectError`/`GrpcError`/`SeivaError` → um `TransportError` com Problem Details (RFC 9457), `requestId` ≠ `traceId`, `retryAfter`, causa segura. Retry com *jitter* + `Retry-After` + idempotência obrigatória para mutações | T-03/T-04, F89, F90, N4 | I-0 | Pré-requisito de query/mutations, forms server-side e streams |
| **I-3** | **Capacidades honestas e ciclo de vida do stream**: `bidi:false` no `wsAdapter` até existir API; fila limitada; código de fecho → erro; estados `connecting/connected/stale/reconnecting/offline/failed/closed` comuns a SSE/WS/feed; `liveInvalidation` deixa de esconder falhas (F91) | T-01, R-01..R-04 | I-2 | O realtime depende do modelo de erro |
| **I-4** | **Âmbito de sessão**: `createSessionScope` (query client + streams + abort) destruído na troca de identidade; geração para bloquear respostas tardias; F98/F97 | S-01..S-03 | I-1, I-2, I-3 | Isolamento multi-tenant |
| **I-5** | **Contratos**: F67 + N5 (rejeitar o que não é suportado), subset OpenAPI documentado e codegen determinístico de tipos (`dxjs contract sync/check`) | T-05..T-07 | I-2 | O SDK tipado assenta no modelo de erro |
| **I-6** | **Lista keyed com movimentos mínimos** (N2) + aviso de chave duplicada | PF-03 | I-0 | Barato, isolado, ganho medido |
| **I-7** | Router: guardas/resolvers assíncronos, abort da navegação anterior, F12, caminhos tipados, scroll, fronteira de erro por rota | RT-01..RT-06 | I-1 | Os providers por rota exigem o I-1 |
| **I-8** | Query: mutations, optimistic+rollback, infinite/cursor, GC/TTL, retry consciente | Q-01..Q-05 | I-2, I-4 | |
| **I-9** | Forms: arrays, validadores assíncronos canceláveis, erros de servidor aninhados, F130/F131 | FM-01..FM-05 | I-2 | |
| **I-10** | Distribuição: SHA256SUMS + SBOM + provenance no `release.yml`; ADR sobre o scope | D-02..D-04 | decisão do dono | |
| **I-11** | CLI `dxjs` (new/generate/contract/doctor), sobre o `dxdev` | DX-01..DX-04 | I-0, I-5 | |
| **I-12** | Cloud Console Reference App + servidor de laboratório (Luanda/Windhoek) | E-01..E-05 | I-1..I-9 | É a prova de conjunto, por isso vem depois das peças |
| **I-13** | Benchmark DXJS vs React vs Angular num workspace `bench/` isolado | PF-04..PF-06 | I-0, I-6, decisão | |
| **I-14** | DevTools O(n), redacção, timeline event-to-DOM (F106/F107) | DV-01..DV-04 | I-0 | |

### ADRs a escrever (precisam de decisão do dono)

1. **ADR 0002 — Contexto ligado à owner tree** (I-1). É uma correcção, mas tem efeito observável: quem hoje recebe o valor por omissão numa linha tardia passa a receber o valor fornecido.
2. **ADR 0003 — Modelo de erro único e política de retry** (I-2). Decide se `HttpError`/`ConnectError` passam a subclasses ou a adapters do `TransportError` (compatível) e qual a política por omissão (sem retry de mutações).
3. **ADR 0004 — Capacidades e ciclo de vida dos streams** (I-3). Decide entre implementar a bidireccionalidade ou retirá-la do anúncio.
4. **ADR 0005 — Scope de publicação** (I-10). Ou um scope próprio no npm, ou um registry controlado, ou continuar só com tarballs. Mudar de scope é *breaking* para os consumidores (delonix-ui, seiva-console).
5. **ADR 0006 — Orçamentos de tamanho** (I-0). Decide entre um orçamento do fecho por app e a subida justificada de `server`/`dom`, que estão a 99 % e 97 %.

## 7b. Estado da execução (2026-12-16, noite: tudo fundido na `develop`)

Os números de ADR mudaram: os ADRs 0002–0016 já existiam como retroactivos em
`_reversa_sdd/adrs/`, por isso as decisões novas começam no **0017** (`docs/adr/`).
As propostas 0002–0006 acima ficam substituídas pela tabela abaixo. O 0005
(scope) e o 0006 (orçamentos) continuam por decidir.

| PR | Base original | Incremento | Fecha | ADR | Estado medido |
|---|---|---|---|---|---|
| #34 | `develop` | I-0 harness (tarballs, orçamentos dos 24, bench) | D-01, PF-01, PF-02, PF-04 | — | FUNDIDO na `develop` (0eb19bd); CI verde |
| #39 | #34 | I-6 lista com movimentos mínimos | PF-03, N2 | — | FUNDIDO na `develop` (1f37e20); troca 10 000→2 mutações, 241→27 ms |
| #35 | `develop` | I-1 contexto na owner tree | A-01, N1 | — | FUNDIDO na `develop` (86c2596); CI verde |
| #36 | #35 | I-2 modelo de erro único, retry com jitter e Retry-After | T-03, T-04, S-05 (F43), T-08 (F89, F90), N4 | 0017 | FUNDIDO na `develop` (ca989c5); CI verde |
| #37 | #36 | I-3 capacidades honestas, fila limitada, `liveInvalidation` | T-01, R-02, R-04, N3, F91 | 0018 | FUNDIDO na `develop` (12cc525); CI verde |
| #38 | #37 | I-4 `clear()` como fronteira de sessão | S-01 (query), Q-04, F98 | 0019 | FUNDIDO na `develop` (0aa1576); CI verde |
| #40 | `develop` | I-5a patterns OpenAPI num subconjunto limitado | T-05, F67, N5 | 0020 | FUNDIDO na `develop` (18546a7); CI verde |
| #41 | `develop` | guarda do LIST no k8s | S-06, F124–F126 | — | FUNDIDO na `develop` (e88cfe2); CI verde |
| #42 | `develop` | vários `Set-Cookie` no edge | S-05 (F44) | — | FUNDIDO na `develop` (645396b); CI verde |
| #43 | `develop` | HMR sem ciclo de reload, falha visível | DX-04 (F27, F29) | — | FUNDIDO na `develop` (b1866e4); CI verde; 199→1 reload |
| #44 | `develop` | `/@app/` com realpath | DX-04 (F26) | — | FUNDIDO na `develop` (e5b7d9f); CI verde |
| #45 | `develop` | dev instalado como dependência | DX-04 (F28) | — | FUNDIDO na `develop` (f118a6d); CI verde |
| #46 | #37 | ticket curto para o WebSocket | R-05 | — | FUNDIDO na `develop` (af8ebfb); CI verde |
| #47 | `develop` | router: ciclo de redirecções e erro do loader | S-03 (parte) | — | FUNDIDO na `develop` (73abf2d); CI verde; antes `RangeError` |
| #48 | #47 | router: guardas antes dos loaders | E10 | 0021 | FUNDIDO na `develop` (54d04e5); CI verde; 4 testes vermelhos antes |
| #49 | #38 | `queryOptions` e a chave no contexto do fetcher | E7 (F97) | 0022 | FUNDIDO na `develop` (90430f6); CI verde |
| #50 | `develop` | forms: caminho completo e erro do formulário | E8 (F130, F131) | 0023 | FUNDIDO na `develop` (118e961); CI verde; muda `errors()` aninhado |

**Fusão (2026-12-16, noite).** O dono mandou fundir pela ordem: #34, #39, #35, #36, #37, #38, #49, #46, #47, #48, #40, #41, #42, #43, #44, #45 e #50. Todos foram fundidos por commit de merge. Antes de cada fusão:

- a base do PR passou a ser a `develop`;
- a `develop` foi fundida no ramo, com o `CHANGELOG.md` resolvido por união e com a linha em branco reposta entre entradas;
- o check correu localmente e o CI ficou verde.

O `test:hmr` também correu no #43, no #44 e no #45.

Uma falha intermitente apareceu pelo caminho. No CI do #40, o teste `stop() during the backoff` (do #37) viu `opens 2 !== 1`. A causa está no próprio teste: a espera do backoff é sorteada entre 0 e 199 ms, e a reabertura ganhou a corrida num runner ocupado. O #51 torna-o determinístico e está **por fundir (decisão do dono)**. Para o #40, voltou a correr só o job que falhou.

**Integração medida antes da fusão.** Os 13 ramos fundidos por ordem numa worktree descartável
deram conflito **só no `CHANGELOG.md`**, porque todos acrescentam no mesmo ponto
(o conflito resolve-se por união). A árvore integrada passa:

- check: 741/741;
- build, consumer, jsx, hmr (3/3), shell e tarball (6/6);
- CSP: 7/7;
- docs e dx-console.

**Por fazer, por ordem de valor:**

- **I-3, resto:**
  - estado comum a `liveSignal`, `createLiveSource` e `streamFeed` (R-01);
  - replay por cursor (R-03);
  - ~~ticket WS (R-05)~~: feito no #46.
- **I-4, resto:**
  - adapters BFF/OIDC (S-02);
  - 401 → um redirect (S-03, resto): desbloqueado pelo #48 (as guardas correm antes dos loaders).
- **I-5, resto:** codegen (T-06) e precisão (T-07).
- **I-1, resto:** contexto no SSR em streaming (SR-04).
- **Decisões do dono:**
  - ~~E7, E8, E10~~: decididas pelo dono a 2026-12-16 a partir do que dizem as
    documentações de TanStack Query, SWR, zod, React Hook Form, Formik, React
    Router e Vue Router. Construídas no #49, #50 e #48 (ADRs 0022, 0023, 0021).
  - **Versão do #50:** muda o resultado de `errors()` para caminhos aninhados do
    zod. Pelo VERSIONING.md é uma mudança de um export público.
  - **ADR do scope de publicação:** I-10.
- **I-7 a I-14**, como na tabela acima.

## 7c. Segunda vaga e fecho (2026-12-16 a 2026-12-21)

Tudo o que segue está fundido na `develop`, com CI verde (`check` e `browser`). O que falta, com as decisões do dono e
a ordem, está em [`PENDING.md`](PENDING.md).

| Área | PRs | Fecha | ADR |
|---|---|---|---|
| Transporte e sessão | #52 | S-03 | 0024 |
| Tempo real | #53, #71, #72 | R-01, R-06 | 0025 |
| Servidor e edge | #54, #69 | SR-04, SR-02 | — |
| Contratos OpenAPI | #55, #64 | T-07, T-06 | 0026, 0028 |
| Router | #56, #58, #60, #61, #63 | RT-06, RT-03, RT-02, RT-05 (chunk), RT-04 | 0027 |
| Query | #59, #62, #66 | Q-01, Q-02 | — |
| Forms | #68, #70, #73 | FM-02, FM-03, FM-01 | — |
| UI, DOM e DevTools | #67, #74, #75, #76 | U-03, `iconButton`, C-03, DV-01 | — |
| Testes instáveis | #51, #65 | — | — |

- O #57 foi fechado sem fusão: o conteúdo entrou pelo #58.
- O #74 entrou por commit de fusão, porque o Delonix 360 fixa um commit desse ramo.
- **Portões na árvore com o #74, o #75 e o #76 juntos:** check 944/944, build, consumer, jsx, CSP 7/7, shell, docs,
  console, HMR 3/3 e tarball 7/7.

## 8. Reprodução

```sh
git worktree add --detach <wt> ae7cffa && cd <wt> && npm install
npm run check && npm run build && npm run typecheck:consumer && npm run test:jsx
node --test e2e/csp/{csp,canvas,chart,vanilla,live,dash,shell}.test.mjs
npm run test:hmr && npm run test:shell
node evidence/tools/sizes.mjs <wt> <saída>
# bench e probes: trocar <WORKTREE> pelo caminho da worktree
node evidence/bench/run.mjs <pasta-do-bench>
node --conditions=development evidence/probes/ctx2.probe.ts
```
