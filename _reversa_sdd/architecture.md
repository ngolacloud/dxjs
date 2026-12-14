# Arquitectura — dxjs

> **Agente:** Arquitecto · **Fase:** Interpretação · **Nível:** Detalhado
> **Gerado:** 2026-12-14 · **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA
> **ERD:** cortado a pedido do utilizador — o dxjs não tem base de dados (ver §6).

---

## 1. O que é este sistema

Um **framework de interface** distribuído como 24 pacotes `@dxjs/*`, todos na versão
1.5.0, servidos por GitHub Release (ADR 0007). Não é uma aplicação implantada: é
código que outras aplicações levam para dentro. 🟢

A tese do produto, em quatro linhas:

1. **Reactividade de grão fino sem Virtual DOM** — um nó por binding, coloração push-pull (ADR 0002).
2. **CSP estrita por construção** — nenhum caminho compõe código a partir de dados (ADR 0003, ADR 0004).
3. **O protocolo é detalhe de arranque** — tudo consome a porta `Transport` (ADR 0001).
4. **SSR com hidratação de grão fino** — o cliente adopta o DOM, não o reconstrói (ADR 0010).

---

## 2. Camadas

Quatro camadas, com uma regra de dependência: **só se depende para baixo**. O grafo é
acíclico e foi medido pacote a pacote. 🟢

```
┌─────────────────────────────────────────────────────────────────┐
│ L4 · Kits e vistas      ui · charts · k8s · logs · terminal ·   │
│                         shell · devtools · canvas · i18n        │
├─────────────────────────────────────────────────────────────────┤
│ L3 · Estado e contratos forms · query · seiva · openapi ·       │
│                         proto · soap · edge · stream            │
├─────────────────────────────────────────────────────────────────┤
│ L2 · Renderização       dom · jsx · component · server · dev    │
├─────────────────────────────────────────────────────────────────┤
│ L1 · Motor              core                                     │
└─────────────────────────────────────────────────────────────────┘
                      transport · a porta, atravessa L3
```

### 2.1 Dependências declaradas, por pacote 🟢

| Pacote | Depende de | Pacote | Depende de |
|---|---|---|---|
| `core` | — (raiz) | `openapi` | `transport` |
| `dom` | `core` | `proto` | `transport` |
| `jsx` | `dom` | `soap` | `transport` |
| `component` | `core`, `dom` | `seiva` | `core`, `query`, `transport` |
| `server` | `core`, `dom` | `edge` | `core`, `transport` |
| `transport` | `core` | `query` | `core` |
| `ui` | `component`, `core`, `dom` | `forms` | `core` |
| `charts` | `chart.js`, `component`, `core`, `dom` | `i18n` | `core` |
| `canvas` | `core` | `stream` | `core` |
| `shell` | `canvas`, `core`, `dom` | `devtools` | `core`, `dom` |
| `k8s` | `core`, `dom`, `ui` | `terminal` | `core`, `dom` |
| `logs` | `core`, `dom`, `ui` | `dev` | `edge` |

**Fan-in medido:** `core 18 · dom 10 · transport 5 · component 2 · ui 2 · canvas 1 ·
query 1 · edge 1`. **16 dos 24 pacotes são folhas** — ninguém depende deles. 🟢

**Única dependência de execução de terceiros em todo o monorepo:** `chart.js@^4.6.1`,
no `@dxjs/charts`. 🟢

---

## 3. Vistas C4

| Nível | Ficheiro | Conteúdo |
|---|---|---|
| 1 — Contexto | [`c4-context.md`](c4-context.md) | O kit, quem o consome, os protocolos que fala |
| 2 — Contentores | [`c4-containers.md`](c4-containers.md) | Browser, processo SSR, dev server, pipeline de release |
| 3 — Componentes | [`c4-components.md`](c4-components.md) | Interior do `core`, do `dom`, do `transport` e do `server` |

---

## 4. Decisões estruturais

Dezasseis, catalogadas em [`adrs/README.md`](adrs/README.md). A única oficial do
projecto é a 0001 (porta de transporte); as outras quinze foram registadas
retroactivamente pelo Detetive a partir do código e do histórico.

---

## 5. Integrações externas

Ver [`integrations.md`](integrations.md). Em resumo: o kit **fala** seis protocolos
(REST/JSON, Connect/gRPC-web, gRPC nativo, SOAP/XML, SSE, WebSocket, mais o canal
em processo) e **consome** zero serviços por iniciativa própria. 🟢

---

## 6. Dados e persistência

**Não há.** Nenhum esquema, nenhuma migração, nenhum ORM, nenhum ficheiro de ligação,
nenhum `.env`. 🟢

O que se aproxima de «modelo de dados» são **estruturas em memória de vida curta**: o
mapa por `uid` do `@dxjs/k8s`, o anel de registos do `@dxjs/logs`, a cache por chave do
`@dxjs/query`, os valores de um `createForm`. Todas morrem com o separador do browser.
As 123 entidades do `data-dictionary.md` são formas de dados, não tabelas.

Foi por isto que o utilizador cortou o ERD e o Data Master a 2026-12-13: um ERD aqui
desenharia relações que não existem. ✅ Decisão registada.

---

## 7. Dívida técnica

Apurada por medição, não por impressão. Cada linha tem prova.

### 7.1 Desempenho — crescimento quadrático medido 🟢

| Onde | Medição | Conf. |
|---|---|---|
| `@dxjs/devtools` · `publish` | n=1000 → 5 ms · 2000 → 24 ms · 4000 → 60 ms · **8000 → 261 ms** (273× o primeiro) | 🟢 |
| `@dxjs/logs` · ingestão | 1000 → 27/16 ms · 2000 → 93/52 · 4000 → 397/129 · **8000 → 1757/499 ms** (por tempo/por chegada) | 🟢 |
| `@dxjs/terminal` · pedaços com `\r` | 2000 → 26 ms · 4000 → 64 · 8000 → 304 · **16000 → 2352 ms**; com `\n`, 124 ms | 🟢 |
| `@dxjs/k8s` · ordenação | 0,2 ms/lote a 500 objectos → **2,1 ms/lote a 4000** | 🟢 |

Nenhum destes é defeito de correcção: são **tectos práticos não documentados**. Uma
consola que receba 8000 eventos encontra-os.

### 7.2 Robustez — entradas que não são validadas 🟢

| Onde | O que acontece | Conf. |
|---|---|---|
| `@dxjs/k8s` | Objecto com `uid` e sem `metadata.name` entra pelo `apply`; o `list()` lança `TypeError … 'localeCompare'` | 🟢 |
| `@dxjs/forms` | `refine` com `path: []` é ignorado em silêncio — **o formulário submete** com a regra violada | 🟢 |
| `@dxjs/logs` | Níveis `fatal` e `trace` **desaparecem** (4 linhas → 2), sem erro | 🟢 |
| `@dxjs/proto`, `@dxjs/openapi` | `method("toString")`/`validator("toString")` devolvem funções do `Object.prototype` | 🟢 |
| `@dxjs/i18n` | `setLocale("pt_AO")` deixa `t()` a funcionar e faz `n()`/`d()` lançar `RangeError` | 🟢 |
| `@dxjs/charts` | 2.ª série de um `pie`/`doughnut` é descartada em silêncio; a paleta dá a volta à 7.ª série | 🟢 |

### 7.3 Arquitectura 🟢

| Item | Prova | Conf. |
|---|---|---|
| **Dependência declarada e não usada:** `@dxjs/seiva` declara `query`, e o `dist/index.js` não tem uma única ocorrência de `query` | medido no `dist/` | 🟢 |
| **Fronteira `edge` ↔ `seiva` nunca exercitada:** o `edge` emite códigos gRPC **numéricos**, o `seiva` classifica por *string*; `code: 7` dá `kind: "unknown", retryable: false` | medido; o teste do `seiva` fabrica *strings* | 🟢 |
| **`@dxjs/query` sem recolha de lixo:** `getData` devolve valor depois do `dispose`; a chave é global e o **último a registar ganha** | medido | 🟢 |
| **Dois `@dxjs/devtools` no mesmo documento:** a 2.ª instância substitui a 1.ª e `a.stop()` cala o B | medido | 🟢 |
| **Ordem de compilação mantida à mão** no `scripts/build.mjs` (ADR 0013): um pacote novo mal colocado só falha no CI | `aa9f6b3` | 🟢 |
| **Fenda `src/` vs `dist/`** (ADR 0006): os testes correm a fonte, os consumidores levam o *bundle* | `package.json` | 🟢 |

### 7.4 Cobertura 🟡

| Área | Estado | Conf. |
|---|---|---|
| Motor (`core`, `dom`, `component`, `server`) | Coberto, com PoC de regressão por achado de auditoria | 🟢 |
| CSP e browser real | Coberto: seis suites Playwright/Chromium no `ci.yml` | 🟢 |
| `@dxjs/ui` | Coberto no que é mensurável (contraste lido do `ui.css`) | 🟢 |
| Fronteiras entre pacotes de L3 | **Descoberto** — é a origem de 7.3 (o `edge` ↔ `seiva` é o caso vivo) | 🟡 |
| Comportamento sob carga | **Descoberto** — os números de 7.1 foram medidos por esta escavação, não por testes do projecto | 🟢 |

---

## 8. Riscos

| # | Risco | Impacto | Mitigação existente | Conf. |
|---|---|---|---|---|
| RA1 | Um consumidor presume que o kit faz autorização | Ecrã que mostra o que não devia | **Nenhuma** — é a lacuna D-L2/P-L1 | 🔴 |
| RA2 | Consola com muitos eventos bate nos tectos de 7.1 | Interface a engasgar sem erro | Nenhuma documentada | 🟢 |
| RA3 | Página servida sem CSP estrita | O kit paga o custo de não ter `eval` e não colhe o benefício | Testes `e2e/csp/`, mas nenhum cabeçalho publicado (P-L3) | 🔴 |
| RA4 | Distribuição fora do npm | Ferramentas de auditoria de dependências não vêem estes pacotes | Etiquetas de versão e release por etiqueta | 🟢 |
| RA5 | Node 22 como piso duro | Consumidor em 20 não corre os testes | `engines.node: ">=22"`, declarado | 🟢 |

---

## 9. Rastreabilidade

| Artefacto | Conteúdo |
|---|---|
| [`c4-context.md`](c4-context.md) · [`c4-containers.md`](c4-containers.md) · [`c4-components.md`](c4-components.md) | As três vistas |
| [`integrations.md`](integrations.md) | Protocolos falados e consumidos |
| [`deployment.md`](deployment.md) | Pipeline de CI e release (não há infra: ver §6) |
| [`traceability/spec-impact-matrix.md`](traceability/spec-impact-matrix.md) | Quem parte quando se mexe em quê |
| [`adrs/README.md`](adrs/README.md) | As 16 decisões |
| [`domain.md`](domain.md) · [`state-machines.md`](state-machines.md) · [`permissions.md`](permissions.md) | Interpretação do Detetive |
| [`code-analysis.md`](code-analysis.md) · [`data-dictionary.md`](data-dictionary.md) | Escavação, 24 capítulos |
