# C4 — Nível 3: Componentes

> **Agente:** Arquitecto · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

Quatro contentores merecem vista de componentes, escolhidos por **fan-in medido**:
`core` (18), `dom` (10), `transport` (5) e `server` (a fronteira SSR/hidratação).
Os kits de L4 não têm esta vista: são composições de funções, sem interior próprio.

---

## 1. `@dxjs/core` — o motor (fan-in 18, tecto 2048 B)

```mermaid
graph TD
  subgraph core["@dxjs/core · graph.ts"]
    SIG["<b>signal</b><br/>célula de valor<br/>set · update"]
    MEMO["<b>computed</b><br/>lazy, memoizado por Object.is<br/>equals:false desliga (R15)"]
    EFF["<b>effect</b><br/>folha com efeito colateral<br/>corre no flush da microtarefa"]
    COLOR["<b>coloração</b><br/>CLEAN 0 · CHECK 1 · DIRTY 2<br/>markStale · updateIfNecessary"]
    OWNER["<b>árvore de posse</b><br/>createRoot · onCleanup · dispose"]
    BATCH["<b>untrack / batch</b><br/>ler sem subscrever"]
  end
  SIG -->|"escrita empurra cor"| COLOR
  COLOR -->|"leitura puxa valor"| MEMO
  MEMO --> EFF
  OWNER -->|"possui e descarta"| EFF
  BATCH -.usado pela list() do dom.-> MEMO
```

| Componente | Responsabilidade | Prova | Conf. |
|---|---|---|---|
| `signal` | Guardar valor; notificar observadores directos (`DIRTY`) e indirectos (`CHECK`) | `graph.ts:163, 171-175` | 🟢 |
| `computed` | Derivar sob procura, memoizar por `Object.is` | `graph.ts:111-116` | 🟢 |
| `effect` | Correr o efeito no *flush*; **possuir** o que cria | `graph.ts` | 🟢 |
| coloração | Decidir se vale a pena recalcular, subindo aos `node.sources` perante `CHECK` | `graph.ts:35-38, 189-190` | 🟢 |
| árvore de posse | Descartar em cascata; `createRoot` é a única fuga | `graph.ts` | 🟢 |

**Invariante:** nenhum recálculo sem leitura. Um efeito que lança **já não entope o
grafo** (achado H5). 🟢

---

## 2. `@dxjs/dom` — o renderizador seguro (fan-in 10, tecto 3200 B)

```mermaid
graph TD
  subgraph dom["@dxjs/dom · dom.ts"]
    HTMLT["<b>html``</b><br/>compila para &lt;template&gt;<br/>cache por call-site"]
    NS["<b>contexto de namespace</b><br/>filho sob SVG → invólucro &lt;svg&gt;<br/>(ADR 0016; dom.ts:199)"]
    BINDT["<b>binding de texto</b><br/>escape por omissão"]
    BINDA["<b>bindAttr</b><br/>atributo · .prop · ?attr<br/>lista branca de esquemas em href/src/action"]
    EVT["<b>@event · ref</b><br/>listeners nus — NÃO são efeitos"]
    LIST["<b>list()</b><br/>com chave: createRoot POR LINHA<br/>construída untrack (ADR 0008)"]
    RAW["<b>unsafeHTML</b><br/>a única porta para HTML cru"]
    SCAN["<b>detector de texto cru</b><br/>&lt;script&gt;/&lt;style&gt; → recusa (L1)"]
  end
  HTMLT --> NS
  HTMLT --> BINDT & BINDA & EVT & LIST
  HTMLT --> SCAN
  BINDA -.porta explícita.-> RAW
  LIST -->|"cada linha é um template"| HTMLT
```

| Componente | Responsabilidade | Conf. |
|---|---|---|
| `` html`` `` | Compilar uma vez por *call-site*, clonar por instância; partes estáticas **sempre** do código-fonte (R23) | 🟢 |
| contexto de namespace | Herdar o espaço de nomes do pai, excepto sob `<foreignObject>` (ADR 0016) | 🟢 |
| `bindAttr` | Decidir **pelo nome** antes de tocar no valor — a ordem é o que corrige o ADR 0009 | 🟢 |
| `list()` | Uma raiz por linha, descartada quando a chave sai (ADR 0008) | 🟢 |
| detector de texto cru | Recusar interpolação em `<script>`/`<style>`: não há escape seguro (L1) | 🟢 |

🔴 **Lacuna conhecida:** JSX dentro de `<svg>` sai no espaço XHTML — `dom.ts:199` deita
fora a marca. Medido a 2026-12-13.

---

## 3. `@dxjs/transport` — a porta (fan-in 5, tecto 5120 B, ADR 0001)

```mermaid
graph TD
  CONS["consumidores: query · forms · seiva · openapi · proto · soap · resource"]
  PORT["<b>Transport</b> — a PORTA<br/>interface mínima e neutra"]
  DESC["<b>MethodDescriptor</b><br/>normaliza qualquer IDL<br/>(OpenAPI · protobuf · WSDL · registo Seiva)"]
  subgraph ad["Adaptadores"]
    REST["<b>rest.ts</b><br/>retentativa + portão de idempotência"]
    CONN["<b>connect.ts</b><br/>Connect / gRPC-web"]
    SOAPA["<b>soap.ts</b><br/>nomes validados antes do envelope (M5)"]
    MEM["<b>in-memory</b> · <b>embedded</b><br/>sem rede"]
    SSEA["<b>sse.ts</b><br/>multiplexado · cursor próprio · backoff com tecto"]
    WSA["<b>wsAdapter</b><br/>auth em frame de autorização (M9)"]
  end
  GRPCN["@dxjs/edge · grpc.ts<br/>nativo sobre node:http2"]
  COMPOSE["<b>composeTransport</b><br/>encadeia portas"]
  LIVE["<b>liveSignal</b><br/>stream → signal"]

  CONS --> PORT
  PORT --> DESC
  REST & CONN & SOAPA & MEM & SSEA & WSA -.implementam.-> PORT
  GRPCN -.implementa.-> PORT
  COMPOSE --> PORT
  SSEA --> LIVE
```

| Componente | Responsabilidade | Conf. |
|---|---|---|
| `Transport` (porta) | Ser a **única** coisa que o código de aplicação vê | 🟢 |
| `MethodDescriptor` | Normalizar IDLs numa forma executável | 🟢 |
| `rest.ts` | Retentativa só se **transitório E seguro** (`rest.ts:143`, achado M8) | 🟢 |
| `sse.ts` | Cursor do último evento **aplicado** em `?lastEventId=`; base 1000 ms, tecto 30000 ms, 10 tentativas | 🟢 |
| `composeTransport` | Encadear portas (ex.: registo + cache + rede) | 🟢 |
| `liveSignal` | Transformar um *stream* num signal do `core` | 🟢 |

**Invariante:** nada acima da porta conhece o protocolo (P10 do `domain.md`).

🟢 **Dívida medida:** o `@dxjs/edge` emite códigos gRPC **numéricos**; o `@dxjs/seiva`
classifica por *string* — `code: 7` dá `kind: "unknown", retryable: false`. A fronteira
nunca foi exercitada ponta a ponta.

---

## 4. `@dxjs/server` — SSR e hidratação (tecto 3584 B)

```mermaid
graph TD
  subgraph srv["@dxjs/server"]
    RTS["<b>renderToString</b><br/>+ renderToStringAsync"]
    RTC["<b>renderToChunks</b>"]
    RST["<b>renderToStream</b><br/>+ caminho FORA DE ORDEM"]
    APP["<b>appendAttr</b><br/>decide pelo NOME antes do valor<br/>@event e ref DESCARTADOS (ADR 0009)"]
    LB["<b>loadBounded</b><br/>timeout 30 s · AbortSignal<br/>timer sempre limpo (M11)"]
    BND["<b>Boundary</b><br/>suspense · errorBoundary<br/>flag guarded"]
    HYD["<b>hydrate</b><br/>adopta o DOM por marcadores<br/>RECUSA .prop com HTML cru (M2)"]
    SAN["<b>saneamento de URL</b><br/>href/src/action (H1)<br/>sem on* inline (M1)"]
  end
  RTS & RTC & RST --> APP --> SAN
  RST --> LB --> BND
  RTC --> LB
  RTS --> LB
  BND -->|"falha → o SEU fallback"| RST
  RTS -->|"HTML com marcadores"| HYD
```

| Componente | Responsabilidade | Conf. |
|---|---|---|
| `appendAttr` | A ordem: nome primeiro, valor depois (ADR 0009) | 🟢 |
| `loadBounded` | Limitar cada `load()` por tempo e sinal; limpar sempre o temporizador | 🟢 |
| `Boundary` | Degradar **para dentro**; `guarded` preserva o `errorBoundary` | 🟢 |
| `hydrate` | Ligar bindings ao DOM existente; recusar HTML cru | 🟢 |
| saneamento | Mesma política do cliente, no servidor (ADR 0004) | 🟢 |

**Invariante:** bytes emitidos não se retiram (§4.4 do `domain.md`).

---

## 5. Mapa de responsabilidades dos restantes 20 pacotes 🟢

| Camada | Pacote | Responsabilidade única |
|---|---|---|
| L2 | `jsx` | Runtime JSX sobre o `dom`; portão `gate:jsx-types` valida os tipos |
| L2 | `component` | Componente = *owner*; router por History API |
| L2 | `dev` | Servidor de desenvolvimento e HMR com quatro guardas |
| L3 | `query` | Cache por chave com observadores (sem recolha de lixo) |
| L3 | `forms` | Valores num signal; `errors`/`isValid`/`dirty` derivados |
| L3 | `stream` | Uma actualização por cadência, não por mensagem |
| L3 | `edge` | gRPC nativo sobre `node:http2` |
| L3 | `openapi` · `proto` · `soap` | IDL → `MethodDescriptor` |
| L3 | `seiva` | Perfil do backend Seiva (não o núcleo — ADR 0001 §7) |
| L4 | `ui` | Kit de consola: controlo, navegação, feedback, calendário, gantt, mapa, exportação |
| L4 | `charts` | Ponte para o `chart.js`, com paleta própria |
| L4 | `canvas` | Grafo de nós para pipelines e diagramas, sem DOM nas quatro camadas internas |
| L4 | `shell` | Casca de aplicação sobre o `canvas` |
| L4 | `k8s` | Store de watch por `uid` + tabela |
| L4 | `logs` | Anel de registos com filtros |
| L4 | `terminal` | Emulador de terminal (sem `scrollTop` em todo o pacote) |
| L4 | `devtools` | Painel de inspecção do grafo (`withoutInspector` evita a auto-observação) |
| L4 | `i18n` | `t`/`n`/`d` sobre o `Intl`, com *fallback* de língua |

## 6. Lacunas 🔴

| ID | Lacuna |
|---|---|
| 🔴 K-L1 | O `@dxjs/canvas` e o `@dxjs/shell` não têm vista de componentes aqui: as suas quatro camadas internas estão só no cap. 10 de `code-analysis.md`. |
| 🔴 K-L2 | JSX sob `<svg>` (ver §2) continua por decidir pelo dono. |
