# Spec Impact Matrix — dxjs

> **Agente:** Arquitecto · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA
> **Pergunta a que responde:** mexi aqui — o que é que pode partir, e onde está a prova?

---

## 1. Alcance por pacote (medido) 🟢

«Transitivos» = todos os pacotes que, directa ou indirectamente, dependem deste.
Calculado a partir dos `package.json` dos 24 pacotes.

| Pacote | Dependentes directos | Transitivos | Quem cai |
|---|---:|---:|---|
| **`core`** | 18 | **23** | todos menos ele próprio |
| **`dom`** | 10 | **10** | charts, component, devtools, jsx, k8s, logs, server, shell, terminal, ui |
| **`transport`** | 5 | **6** | dev, edge, openapi, proto, seiva, soap |
| **`component`** | 2 | **4** | charts, k8s, logs, ui |
| **`ui`** | 2 | **2** | k8s, logs |
| **`canvas`** | 1 | 1 | shell |
| **`edge`** | 1 | 1 | dev |
| **`query`** | 1 | 1 | seiva |
| **folhas (16)** | 0 | 0 | charts, dev, devtools, forms, i18n, jsx, k8s, logs, openapi, proto, seiva, server, shell, soap, stream, terminal |

**Leitura operacional:** mexer no `core` ou no `dom` é mexer no produto inteiro; mexer
numa das 16 folhas não parte pacote nenhum — parte, quando muito, um consumidor. 🟢

```mermaid
graph TD
  CORE["core · 23 transitivos"] --> DOM["dom · 10"]
  CORE --> TRANS["transport · 6"]
  CORE --> CANVAS["canvas · 1"]
  CORE --> QUERY["query · 1"]
  CORE --> FOLHAS1["forms · i18n · stream"]
  DOM --> COMP["component · 4"]
  DOM --> JSX["jsx"]
  DOM --> SERVER["server"]
  DOM --> DEVTOOLS["devtools"]
  DOM --> TERMINAL["terminal"]
  COMP --> UI["ui · 2"]
  COMP --> CHARTS["charts"]
  UI --> K8S["k8s"]
  UI --> LOGS["logs"]
  TRANS --> EDGE["edge · 1"]
  TRANS --> IDL["openapi · proto · soap"]
  TRANS --> SEIVA["seiva"]
  QUERY --> SEIVA
  CANVAS --> SHELL["shell"]
  EDGE --> DEV["dev"]

  classDef hot fill:#dc2626,stroke:#991b1b,color:#fff
  classDef warm fill:#f59e0b,stroke:#b45309,color:#000
  class CORE hot
  class DOM,TRANS warm
```

---

## 2. Matriz de impacto por tipo de mudança 🟢

| Se mexer em… | Parte de certeza | Pode partir | Portão que apanha | Prova a correr |
|---|---|---|---|---|
| **Coloração do `core`** (`markStale`, `updateIfNecessary`) | tudo | — | `npm test` | `packages/core/test/*` + testes de lista de `32869a8` |
| **Posse / `createRoot`** | `dom` (`list()`), `component` | todos os kits | `npm test` | testes de lista mantida viva, aninhada, hidratada |
| **Compilação de template no `dom`** | 10 pacotes | ícones do `ui`, paginação | `gate:no-eval`, `gate:size` | `e2e/csp/*`, galeria do `ui` |
| **Contexto de namespace (SVG)** | `ui` (todos os `icon()`) | `charts`, `canvas`, `shell` | `npm test` | regressão de `5a9b725` |
| **`appendAttr` / saneamento de URL** | `server`, `dom` | hidratação | `npm test`, `gate:size` | PoC do H1, M1, M2 |
| **`loadBounded` / fronteiras** | `server` | SSR em streaming | `npm test`, `gate:size` | PoC do M11 |
| **Contrato da porta `Transport`** | 6 pacotes de L3 | toda a aplicação | `typecheck:consumer` | `e2e/consumer` |
| **`rest.ts` (retentativa/idempotência)** | `transport` | `query`, `forms`, `seiva` | `npm test` | PoC do M8 |
| **`sse.ts` (reconexão/cursor)** | `transport` | `live-feed`, `seiva-console` | `npm test`, browser | `e2e/csp/live.test.mjs` |
| **Guardas do `@dxjs/dev`** | `dev` | nada em produção | `npm test`, `test:hmr` | PoC do L4, L13, M3/M4 |
| **Tokens CSS do `ui`** | `ui`, `k8s`, `logs` | qualquer consola | `npm test` | `packages/ui/test/contrast.test.ts` |
| **Superfície pública de uma folha** | só ela | consumidores externos | `typecheck:consumer`, `gate:size` | `e2e/consumer` |
| **`scripts/build.mjs` (ordem `PKGS`)** | compilação em árvore limpa | — | **só o CI** | `rm -rf packages/*/dist && npm run build` |

---

## 3. Impacto por decisão (ADR → o que mexer custa) 🟢

| ADR | Mexer nisto implica |
|---|---|
| [0002](../adrs/0002-reactividade-push-pull-com-coloracao.md) · coloração | Reescrever o motor. Alcance: 23 pacotes. |
| [0003](../adrs/0003-templates-sem-eval.md) · sem `eval` | Perder a CSP estrita — é o diferenciador do produto. Irreversível na prática. |
| [0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) · escape | Reabrir H1/M1/M2/M5/L1. Cliente **e** SSR, sempre em par. |
| [0005](../adrs/0005-orcamento-de-tamanho-como-portao.md) · orçamento | Qualquer subida exige comentário com valor antigo, razão e custo medido. |
| [0006](../adrs/0006-typescript-corrido-nativamente-pelo-node.md) · TS nativo | Mexer no piso de Node parte os testes de todos os pacotes. |
| [0007](../adrs/0007-distribuicao-por-github-release.md) · release | Mudar o canal muda a documentação inteira (aconteceu duas vezes). |
| [0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md) · raiz por linha | Quatro caminhos a verificar: chave, sem chave, JSX, hidratado. |
| [0009](../adrs/0009-eventos-e-refs-sao-exclusivos-do-cliente.md) · eventos | Três renderizadores a verificar, sempre os três. |
| [0010](../adrs/0010-hidratacao-de-grao-fino-por-marcadores.md) · marcadores | **Contrato de dois lados**: mudar a emissão sem mudar a leitura deixa a página muda, sem erro. |
| [0011](../adrs/0011-resiliencia-do-streaming-por-fronteira.md) · fronteiras | Mexer nos tectos muda a latência observada de qualquer SSR. |
| [0013](../adrs/0013-monorepo-com-ordem-de-build-topologica.md) · ordem | Pacote novo mal colocado só falha no CI. |
| [0014](../adrs/0014-contraste-medido-por-teste.md) · contraste | Reescrever o `ui.css` parte o leitor do teste antes de partir o contraste. |
| [0015](../adrs/0015-composicao-em-vez-de-exclusao-nas-fatias-do-appshell.md) · composição | A ordem (`topbar` antes da procura) é agora contrato. |
| [0016](../adrs/0016-templates-aninhados-herdam-o-namespace-svg.md) · namespace | A lacuna do JSX sob `<svg>` continua aberta. |

---

## 4. Zonas de maior risco de mudança 🟢

| Zona | Porquê | Sinal de aviso |
|---|---|---|
| **`dom` · `list()` com chave** | Já produziu um defeito que os testes de evento escondiam (ADR 0008) | Um *handler* que funciona e um texto que não actualiza |
| **`server` ↔ `hydrate`** | Contrato de dois lados, sem portão que verifique o par | Página pintada e muda, sem erro na consola |
| **`edge` ↔ `seiva`** | Códigos numéricos vs *string*, nunca exercitado ponta a ponta | Falha retentável que não é retentada |
| **`scripts/build.mjs`** | Ordem mantida à mão, `dist/` local esconde o defeito | `TS2307` só no CI |
| **`ui.css` ↔ `contrast.test.ts`** | O teste lê o CSS por análise textual | O teste passa a verde ao ser reescrito o CSS |
| **`@dxjs/query`** | Chave global, último a registar ganha, sem recolha de lixo | Dois componentes da mesma chave com comportamentos diferentes |

---

## 5. Rastreabilidade SPEC ↔ CÓDIGO ↔ TESTE

| Camada | Artefacto | Granularidade |
|---|---|---|
| **Spec** | `_reversa_sdd/<módulo>/` (Fase 4, Redator) | por módulo (`granularity = "module"`) |
| **Interpretação** | `domain.md` (P1–P12, I1–I10), `state-machines.md` (M1–M9), `permissions.md` | transversal |
| **Decisão** | `adrs/0001` … `0016` | por decisão |
| **Código** | `code-analysis.md`, 24 capítulos (R1–R285, F1–F146, A1–A109) | por módulo e por função |
| **Mapeamento** | `_reversa_sdd/<módulo>/legacy-mapping.md` (24 ficheiros) | por símbolo |
| **Teste** | `packages/*/test/`, `e2e/*`, `docs/test/` | por regra, nos achados de auditoria |

🔴 **Lacuna SI-L1:** a ligação regra→teste só é explícita nos 29 achados da auditoria
(cada um tem o seu PoC). Para as outras 256 regras, a correspondência é por leitura,
não por referência.

🔴 **Lacuna SI-L2:** não existe portão que verifique o par emissão/leitura da
hidratação — é a zona de risco com menos rede de segurança (§4).
