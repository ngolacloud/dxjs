# C4 — Nível 2: Contentores

> **Agente:** Arquitecto · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## 0. O que conta como contentor aqui

O dxjs não tem serviços, filas, caches nem bases de dados: **não há nada implantado**.
Os contentores reais são os **quatro processos onde o seu código corre**, e eles não
correm todos ao mesmo tempo nem na mesma máquina. 🟢

| # | Contentor | Tecnologia | Quando existe | Conf. |
|---|---|---|---|---|
| C1 | **Separador do browser** | ES modules, DOM, CSP estrita | Sempre — é o destino | 🟢 |
| C2 | **Processo SSR** | Node ≥22 (ou runtime de edge) | Só se a aplicação fizer SSR | 🟢 |
| C3 | **Servidor de desenvolvimento** | Node ≥22, `@dxjs/dev` | Só em desenvolvimento (`npm run dev`) | 🟢 |
| C4 | **Pipeline de CI/release** | GitHub Actions, `ubuntu-latest`, Node 22 | A cada push e a cada etiqueta | 🟢 |

```mermaid
graph TB
  subgraph C4p["C4 · CI / Release — GitHub Actions"]
    CI["job <b>check</b><br/>npm run check → npm run build"]
    BR["job <b>browser</b><br/>Playwright/Chromium: csp, canvas,<br/>chart, vanilla, live, dash, hmr, shell,<br/>docs, delonix-dx-console"]
    REL["workflow <b>release</b><br/>por etiqueta: check → build → tarballs"]
    PG["workflow <b>pages</b><br/>docs:build → GitHub Pages"]
  end

  GHR[("GitHub Release<br/>tarballs por etiqueta")]
  PAGES[("GitHub Pages<br/>docs/dist")]

  subgraph C3p["C3 · Servidor de desenvolvimento — Node ≥22"]
    DEVS["@dxjs/dev · server.ts<br/>guarda de Host (403) · /@fs dentro do REPO_ROOT<br/>realpath · sem ficheiros ocultos"]
    HMR["@dxjs/dev · hmr-guard.ts<br/>isTrustedModuleUrl + isValidVersion"]
  end

  subgraph C2p["C2 · Processo SSR — Node ≥22 / edge"]
    SRV["@dxjs/server<br/>renderToString · renderToChunks · renderToStream (+fora de ordem)<br/>loadBounded: timeout 30 s · concurrency 8"]
    EDG["@dxjs/edge<br/>gRPC nativo sobre node:http2"]
  end

  subgraph C1p["C1 · Separador do browser — CSP script-src 'self'"]
    CORE["@dxjs/core · grafo push-pull"]
    DOMC["@dxjs/dom + @dxjs/jsx · templates sem eval"]
    COMP["@dxjs/component · componentes e router"]
    TRANS["@dxjs/transport · a PORTA + adaptadores"]
    KITS["kits: ui · charts · canvas · shell · k8s · logs · terminal · devtools · i18n"]
    STATE["estado: query · forms · stream"]
    HYD["hidratação de grão fino"]
  end

  BACK["Backends<br/>REST · Connect · gRPC · SOAP · SSE · WS · em processo"]

  CI --> BR
  REL --> GHR
  PG --> PAGES
  GHR -->|"import map ou bundler"| C1p
  DEVS -->|"módulos transformados + ordens de HMR"| C1p
  HMR -.valida a ordem no cliente.-> C1p
  SRV -->|"HTML com marcadores"| HYD
  HYD --> DOMC
  CORE --> DOMC --> COMP --> KITS
  STATE --> TRANS
  KITS --> TRANS
  TRANS -->|"a porta, qualquer protocolo"| BACK
  EDG --> BACK
  SRV -.partilha dom e core com.-> C1p

  classDef run fill:#2563eb,stroke:#1e40af,color:#fff
  class C1p,C2p run
```

## 1. C1 · Separador do browser 🟢

**Tecnologia:** ES modules nativos, sem `eval`, sob `script-src 'self'`.
**O que lá corre:** 20 dos 24 pacotes (todos menos `dev`, `server`, `edge` e, em parte, `stream`).
**Como lá chega:** import map apontando aos ficheiros da GitHub Release (sem build), ou *bundle* feito pelo consumidor.
**Garantias:** nenhuma compilação de código a partir de dados (portão `no-eval`); escape por omissão; lista branca de esquemas de URL.
**Provado por:** seis suites Playwright/Chromium no `ci.yml` (`csp`, `canvas`, `chart`, `vanilla`, `live`, `dash`).

## 2. C2 · Processo SSR 🟢

**Tecnologia:** Node ≥22 ou runtime de edge.
**O que lá corre:** `@dxjs/server` (que partilha `core` e `dom` com o browser) e `@dxjs/edge`.
**Três estratégias de saída:** string, pedaços, *stream* — este último também fora de ordem.
**Limites:** `timeout` 30000 ms por `load()`, `concurrency` 8 no caminho fora de ordem, `AbortSignal` opcional (ADR 0011).
**Fronteira com C1:** HTML **com marcadores**; o cliente liga bindings sem re-renderizar (ADR 0010).
**Proibição:** `@event` e `ref` são descartados antes de se tocar no valor (ADR 0009).

## 3. C3 · Servidor de desenvolvimento 🟢

**Tecnologia:** Node ≥22, `@dxjs/dev` (que depende apenas de `@dxjs/edge`).
**Função:** transformar módulos a pedido e empurrar ordens de HMR.
**Existe só em desenvolvimento** — em produção não há dev server nenhum.

Quatro guardas, todos medidos:

| Guarda | Regra | Código |
|---|---|---|
| Anti-*DNS-rebinding* | `Host` fora de `localhost`/`127.0.0.1`/`[::1]`/`::1` (mais `options.host`) → **403** | `server.ts:308-324` |
| Contenção de caminho | `/@fs/…` só dentro do `REPO_ROOT`, **por semântica de caminho**, não por prefixo de string | `server.ts:231-234` |
| *Realpath* | Re-verifica depois do `realpath`: um symlink dentro do repo com alvo fora não escapa (achado L4) | `server.ts:333-338` |
| Sem ficheiros ocultos | Qualquer segmento começado por `.` → 403 (apanha `.env`, `.git/…`) | `server.ts:236` |

E, no cliente, a ordem de HMR é validada antes de se importar: só `/@fs/…` ou
`/@app/…`, sem `://`, sem `//`, sem `\`, sem `\0`, e versão numérica finita e não
negativa (`hmr-guard.ts`, achado L13).

## 4. C4 · Pipeline de CI e release 🟢

Três *workflows*, todos em `ubuntu-latest` com Node 22:

| Workflow | Gatilho | O que faz |
|---|---|---|
| `ci.yml` · job `check` | push | `npm install` → `npm run check` → `npm run build` |
| `ci.yml` · job `browser` | push | Playwright/Chromium: `csp`, `canvas`, `chart`, `vanilla`, `live`, `dash`; depois `test:hmr`, `test:shell`, testes da documentação e da consola `delonix-dx-console` |
| `release.yml` | **etiqueta** | `check` → `build` → tarballs → GitHub Release (ADR 0007) |
| `pages.yml` | push | `docs:build` → GitHub Pages |

A cadeia `check` é `gate:no-eval && gate:jsx-types && test && gate:size` — os portões
antes e depois dos testes.

## 5. Contentores que **não** existem 🟢

| Esperado num sistema típico | Aqui |
|---|---|
| Base de dados | nenhuma |
| Fila de mensagens | nenhuma |
| Cache (Redis…) | nenhuma — a cache do `query` é memória do separador |
| Balanceador, gateway | nenhum |
| Contentor OCI / Dockerfile / compose | **nenhum** — ver `deployment.md` |
| Serviço de autenticação | nenhum — ver `permissions.md` |

## 6. Lacunas 🔴

| ID | Lacuna |
|---|---|
| 🔴 C-L1 | Não há exemplo publicado de C2 (SSR) em runtime de edge real: o caminho existe no código, a prova é de Node. |
| 🔴 C-L2 | O cabeçalho CSP que C1 pressupõe não está publicado como texto pronto a copiar (ver P-L3 em `permissions.md`). |
