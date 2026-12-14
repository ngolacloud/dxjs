# Matriz Código → Spec

> **Gerado:** 2026-12-14 · **Nível:** Detalhado · **Granularidade:** por módulo de código
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

Lê-se no sentido inverso do `spec-impact-matrix.md`: aqui a pergunta é **«este ficheiro do
legado está documentado onde, e com que cobertura?»**. As contagens de linhas e de ficheiros de
teste foram medidas no repositório. 🟢

## 1. Cobertura por pacote

Todos os 24 pacotes têm as três specs canónicas (`requirements.md`, `design.md`, `tasks.md`) e
o `legacy-mapping.md` do Arqueólogo. 🟢

| Pacote | Ficheiros `src` | Linhas | Ficheiros de teste | Spec |
|---|---:|---:|---:|---|
| `canvas` | 5 | 449 | 4 | [`canvas/`](../canvas/) |
| `charts` | 3 | 262 | 1 | [`charts/`](../charts/) |
| `component` | 3 | 497 | 6 | [`component/`](../component/) |
| `core` | 3 | 500 | 4 | [`core/`](../core/) |
| `dev` | 4 | 565 | 5 | [`dev/`](../dev/) |
| `devtools` | 1 | 164 | 2 | [`devtools/`](../devtools/) |
| `dom` | 4 | 776 | 9 | [`dom/`](../dom/) |
| `edge` | 4 | 452 | 5 | [`edge/`](../edge/) |
| `forms` | 1 | 119 | 1 | [`forms/`](../forms/) |
| `i18n` | 1 | 115 | 1 | [`i18n/`](../i18n/) |
| `jsx` | 3 | 248 | 2 | [`jsx/`](../jsx/) |
| `k8s` | 1 | 130 | 2 | [`k8s/`](../k8s/) |
| `logs` | 1 | 119 | 1 | [`logs/`](../logs/) |
| `openapi` | 3 | 268 | 2 | [`openapi/`](../openapi/) |
| `proto` | 2 | 155 | 1 | [`proto/`](../proto/) |
| `query` | 1 | 222 | 2 | [`query/`](../query/) |
| `seiva` | 3 | 236 | 1 | [`seiva/`](../seiva/) |
| `server` | 4 | 858 | 9 | [`server/`](../server/) |
| `shell` | 1 | 334 | 3 | [`shell/`](../shell/) |
| `soap` | 3 | 297 | 2 | [`soap/`](../soap/) |
| `stream` | 5 | 551 | 3 | [`stream/`](../stream/) |
| `terminal` | 1 | 145 | 1 | [`terminal/`](../terminal/) |
| `transport` | 10 | 1277 | 13 | [`transport/`](../transport/) |
| `ui` | 38 | 6603 | 37 | [`ui/`](../ui/) |
| **Total** | **105** | **15 294** | **118** | **24 units** |

## 2. Ficheiro de origem → capítulo e regras

| Pacote | Ficheiros | Capítulo | Regras | Achados |
|---|---|---|---|---|
| `ui` | 38 ficheiros, com `tables.ts`, `virtual.ts`, `calendar.ts`, `export.ts`, `theme.ts` à cabeça | 1 | R1–R14 | F1–F11 |
| `core` | `graph.ts`, `context.ts`, `index.ts` | 2 | R15–R22 | F12–F17 |
| `dom` | `dom.ts`, `escape.ts`, `async.ts`, `index.ts` | 3 | R23–R30 | F18–F24 |
| `component` | `element.ts`, `router.ts`, `index.ts` | 4 | R31–R38 | F25–F31 |
| `transport` | `port.ts`, `rest.ts`, `connect.ts`, `sse.ts`, `ws.ts`, `live.ts`, `resource.ts`, `retry.ts`, `adapters.ts`, `index.ts` | 5 | R39–R54 | F32–F41 |
| `server` | `render.ts`, `hydrate.ts`, `stream-client.ts`, `index.ts` | 6 | R55–R70 | — |
| `dev` | `server.ts`, `client.ts`, `hmr-guard.ts`, `index.ts` | 7 | R71–R86 | — |
| `stream` | `feed.ts`, `sources.ts`, `kafka.ts`, `schedule.ts`, `index.ts` | 8 | R87–R103 | — |
| `edge` | `grpc.ts`, `edge.ts`, `grpc-adapter.ts`, `index.ts` | 9 | R104–R119 | F42–F47 |
| `canvas` | `geometry.ts`, `model.ts`, `interaction.ts`, `render.ts`, `index.ts` | 10 | R120–R135 | F48–F55 |
| `shell` | `index.ts` | 11 | R136–R147 | F56–F62 |
| `soap` | `soap.ts`, `wsdl.ts`, `index.ts` | 12 | R148–R158 | F63–F66 |
| `openapi` | `openapi.ts`, `schema.ts`, `index.ts` | 13 | R159–R169 | F67–F72, F113 |
| `charts` | `config.ts`, `chart.ts`, `index.ts` | 14 | R170–R183 | F73–F80 |
| `jsx` | `jsx-runtime.ts`, `jsx-dev-runtime.ts`, `index.ts` | 15 | R184–R195 | F81–F88 |
| `seiva` | `error.ts`, `events.ts`, `index.ts` | 16 | R196–R207 | F89–F96 |
| `query` | `index.ts` | 17 | R208–R220 | F97–F105 |
| `devtools` | `index.ts` | 18 | R221–R229 | F106–F112 |
| `proto` | `proto.ts`, `index.ts` | 19 | R230–R237 | F113–F117 |
| `terminal` | `index.ts` | 20 | R238–R248 | F118–F123 |
| `k8s` | `index.ts` | 21 | R249–R258 | F124–F129 |
| `forms` | `index.ts` | 22 | R259–R268 | F130–F135 |
| `logs` | `index.ts` | 23 | R269–R277 | F136–F141 |
| `i18n` | `index.ts` | 24 | R278–R285 | F142–F146 |

**285 regras** e **146 achados** no total, todos com localização no código. 🟢

## 3. Ficheiros fora de `packages/`

| Caminho | Documentado em | Cobertura |
|---|---|---|
| `scripts/size.mjs` | `architecture.md`, [ADR 0005](../adrs/0005-orcamento-de-tamanho-como-portao.md) | 🟢 19 tectos e 4 comentários de aumento |
| `scripts/*` (restantes portões) | `c4-containers.md` C4, `deployment.md` | 🟢 |
| `.github/workflows/ci.yml` | `deployment.md` | 🟢 jobs `check` e `browser` |
| `.github/workflows/release.yml` | `deployment.md`, [ADR 0007](../adrs/0007-distribuicao-por-github-release.md) | 🟢 por etiqueta |
| `.github/workflows/pages.yml` | `deployment.md` | 🟢 |
| `docs/` | `c4-containers.md` | 🟡 site de documentação, não produto |
| `examples/cloud-shell` | `user-stories/f4`, `shell`, `terminal`, `logs`, `k8s` | 🟢 |
| `examples/delonix-dx-console` | `user-stories/f3`, `charts`, `query`, `forms` | 🟢 |
| `examples/seiva-console` | `user-stories/f3`, `seiva` | 🟢 |
| `e2e/csp` | `permissions.md`, [ADR 0003](../adrs/0003-templates-sem-eval.md) | 🟡 fora do `check` |
| `e2e/consumer` | `jsx`, `forms`, `query` | 🟡 fora do `check` |
| `DESIGN.md` | `ui`, `charts`, `architecture.md` | 🟢 |
| `docs/adr/0001-transport-port-and-adapters.md` | base dos ADRs 0002–0016 | 🟢 |
| `CHANGELOG.md`, `README.md` | `.reversa/chronicle.md` | 🟢 |

## 4. Zonas sem spec própria (por decisão)

| Artefacto | Porquê não tem |
|---|---|
| `openapi/<api>.yaml` | **Cortado a pedido do dono.** O dxjs lê OpenAPI, não o publica |
| ERD | **Cortado.** Não há base de dados em todo o repo (🟢 medido) |
| Data Master / dicionário de dados de domínio | **Cortado.** O `data-dictionary.md` do Arqueólogo cobre os tipos públicos |
| `deployment.md` com infra | Não há Dockerfile, compose nem Terraform (🟢 medido) — o documento descreve o **pipeline** |
| Modelo de permissões (RBAC/ACL) | Não existe: o `permissions.md` documenta **capacidades por actor** e o portão que decide cada recusa |

## 5. Como ler a cobertura

- **🟢 nas specs** significa extraído do código, com ficheiro e linha.
- **🟡** é inferência declarada, com o motivo escrito.
- **🔴** é lacuna que precisa do dono — e **cada 🔴 tem a pergunta formulada** no `tasks.md` da
  unit respectiva, na secção «Lacunas Pendentes».
- Um achado **medido** foi executado contra o código real; os poucos que não o foram dizem-no
  por extenso (o F78 do `charts` é o único inferido não medido entre os 🔴/🟡 de desempenho).
- **Três hipóteses minhas foram refutadas por medição** e ficaram registadas como regressão a
  manter: colisão de `seq` no SSE (`terminal`), ciclo de auto-disparo no `canvas`, e chaves de
  protótipo no `i18n` e no `edge`.
