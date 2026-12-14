# Integrações Externas — dxjs

> **Agente:** Arquitecto · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## 0. A distinção que organiza este documento

| | |
|---|---|
| **O que o dxjs *fala*** | Protocolos que sabe falar quando a aplicação lho pede. São **capacidades**, não integrações activas. |
| **O que o dxjs *consome*** | Serviços de que depende para funcionar. São **três**, e nenhum em tempo de execução do consumidor — excepto um. |

Confundir as duas coisas é o erro mais fácil de cometer aqui: o dxjs sabe falar gRPC,
SOAP e Kubernetes, e **não liga a nada** por iniciativa própria. 🟢

---

## 1. Protocolos que o kit fala

### 1.1 REST / JSON 🟢

| | |
|---|---|
| **Adaptador** | `packages/transport/src/rest.ts` |
| **Direcção** | o dxjs chama |
| **Formato** | JSON sobre HTTP/1.1 |
| **Autenticação** | cabeçalho que a aplicação fornecer — o kit **não** gere sessão |
| **Retentativa** | só se **transitório E seguro**: erro de rede, timeout, 5xx, 429, 408 **e** `canRetry` (`rest.ts:143`) |
| **Idempotência** | `GET/HEAD/PUT/DELETE` sim; `POST/PATCH` só com `Idempotency-Key` ou `{ idempotent: true }`; `{ idempotent: false }` proíbe sempre |
| **4xx (≠429, ≠408)** | erro de cliente — **nunca** repetido (`rest.ts:9-10`) |

### 1.2 Connect / gRPC-web 🟢

`packages/transport/src/connect.ts` · `createConnectClient`. Enquadramento Connect
sobre HTTP, para correr no browser onde o gRPC nativo não existe.

### 1.3 gRPC nativo 🟢

`packages/edge/src/grpc.ts` sobre `node:http2`. Só em C2/C3 (servidor), nunca no
browser.

🟢 **Defeito de fronteira medido:** emite códigos **numéricos** (7, 14, 5, 16). O
`@dxjs/seiva` classifica por *string*, pelo que `code: 7` dá
`kind: "unknown", retryable: false` — uma falha que devia ser retentável não é
retentada. O teste do `seiva` fabrica *strings* e por isso nunca viu isto.
Ver 🔴 D-L3 em `domain.md`.

### 1.4 SOAP / XML 🟢

`packages/transport/src/soap.ts` + `@dxjs/soap`. Nomes de etiqueta e de operação são
**escapados ou validados antes do envelope** (achado M5 da auditoria): um nome de
operação vindo de WSDL é dado, não código.

### 1.5 SSE — Server-Sent Events 🟢

`packages/transport/src/sse.ts`, multiplexado (vários tópicos numa ligação).

| Propriedade | Valor | Conf. |
|---|---|---|
| Retoma | cursor **nosso**, o id do último evento **aplicado**, em `?lastEventId=` | 🟢 |
| Porquê não o cabeçalho nativo | o browser proíbe escrever `Last-Event-ID` num `EventSource` novo (`sse.ts:12-14`) | 🟢 |
| *Backoff* | base 1000 ms, exponencial, tecto 30000 ms por atraso | 🟢 |
| Desistência | 10 tentativas consecutivas falhadas | 🟢 |
| `retry: 0` do servidor | **ignorado** — não se reabre em ciclo apertado (achado M6) | 🟢 |
| Buffer | limitado (achado M7) | 🟢 |

Ponte para o grafo: `liveSignal` transforma o *stream* num signal do `core`.
Provado em browser real (`e2e/csp/live.test.mjs`, `examples/live-feed`).

### 1.6 WebSocket 🟢

`wsAdapter`. A credencial vai como ***frame* de autorização** — nunca descartada em
silêncio (achado M9). 🔴 Sem máquina de estado documentada nem política de renovação
(ver M-L2 em `state-machines.md`).

### 1.7 Canal em processo (embutido) 🟢

Chamada directa, **sem salto de rede e sem superfície pública**. É o modo em que o
dxjs corre dentro do binário do backend (ADR 0001 §1).

### 1.8 API do Kubernetes 🟢

`@dxjs/k8s`. Consome eventos de *watch*: `ADDED`/`MODIFIED` fazem *upsert* por `uid`,
`DELETED` remove; o `resourceVersion` mais recente é o cursor de retoma. **Não há
`BOOKMARK`**: um tipo desconhecido é ignorado em silêncio (`index.ts:76`).

🟢 **Robustez:** um objecto **com** `uid` e **sem** `metadata.name` entra pelo `apply`
sem queixa e só depois o `list()` lança `TypeError … 'localeCompare'`.

---

## 2. Serviços de que o projecto depende

| # | Serviço | Quando | Natureza | Conf. |
|---|---|---|---|---|
| S1 | **`chart.js@^4.6.1`** | em execução, **só** se o consumidor importar o `@dxjs/charts` | única dependência de execução de terceiros de todo o monorepo; fica **externo** ao *bundle* (o `dist/index.js` do `charts`, 2013 B, mantém o `Chart.register`) | 🟢 |
| S2 | **GitHub Releases** | na instalação | canal de distribuição (ADR 0007): tarballs por etiqueta, v1.0.0 … v1.5.0 | 🟢 |
| S3 | **GitHub Pages** | na documentação | `docs:build` publica o site | 🟢 |
| S4 | **GitHub Actions** | no CI | `ubuntu-latest`, Node 22, três *workflows* | 🟢 |
| S5 | **Playwright / Chromium** | em teste | seis suites de CSP e browser; `npx playwright install --with-deps chromium` | 🟢 |

### 2.1 O que foi deliberadamente removido 🟢

**`esm.sh`** — a documentação chegou a instalar os `@dxjs/*` por CDN de módulos. Foi
retirado em `ecb4e21`: «instalar os `@dxjs/*` pela GitHub Release em todo o site,
**sem esm.sh**». Pôr um terceiro no caminho do código contradiz a CSP estrita.

### 2.2 O que **não** existe 🟢

Nenhuma telemetria. Nenhum *analytics*. Nenhum registo remoto de erros. Nenhum
servidor de fontes. Nenhuma chamada de rede que o consumidor não tenha escrito.

---

## 3. O que o kit expõe (integração de saída)

O dxjs não publica API nem webhooks. O que oferece a quem integra:

| Superfície | Forma | Conf. |
|---|---|---|
| **A porta `Transport`** | Escrever um adaptador novo é implementar uma interface mínima — é o ponto de extensão principal (ADR 0001) | 🟢 |
| **Perfis de backend** | O `@dxjs/seiva` é o modelo: descritores de método para um backend concreto | 🟢 |
| **`composeTransport`** | Encadear portas (registo + cache + rede) sem tocar nos chamadores | 🟢 |
| **Geração a partir de IDL** | `@dxjs/openapi`, `@dxjs/proto`, `@dxjs/soap` traduzem OpenAPI, protobuf e WSDL para `MethodDescriptor` | 🟢 |
| **Tokens CSS do `@dxjs/ui`** | Tema claro/escuro por variáveis, com contraste medido por teste (ADR 0014) | 🟢 |

---

## 4. Matriz protocolo × capacidade 🟢

| Protocolo | Pedido/resposta | Streaming | Corre no browser | Corre no servidor | Retentativa automática |
|---|---|---|---|---|---|
| REST/JSON | ✅ | — | ✅ | ✅ | ✅ com portão de idempotência |
| Connect / gRPC-web | ✅ | 🟡 parcial | ✅ | ✅ | 🟡 pela porta |
| gRPC nativo | ✅ | ✅ | ❌ | ✅ | 🟡 pela porta |
| SOAP/XML | ✅ | — | ✅ | ✅ | 🟡 pela porta |
| SSE | — | ✅ | ✅ | ✅ | ✅ com tecto e jitter |
| WebSocket | ✅ | ✅ | ✅ | ✅ | 🔴 não documentada |
| Em processo | ✅ | ✅ | ❌ | ✅ | não aplicável |
| Kubernetes watch | — | ✅ | ✅ | ✅ | 🟡 por `resourceVersion` |

## 5. Lacunas 🔴

| ID | Lacuna |
|---|---|
| 🔴 I-L1 | A fronteira `edge` ↔ `seiva` (códigos numéricos vs *string*) nunca foi exercitada ponta a ponta — §1.3. |
| 🔴 I-L2 | O `wsAdapter` não tem máquina de estado nem política de renovação de credencial — §1.6. |
| 🔴 I-L3 | `client_streaming` desaparece do descritor gerado pelo `@dxjs/proto` (medido no cap. 19); o streaming do cliente não chega à porta. |
| 🔴 I-L4 | Não há prova publicada do caminho SSR em runtime de edge real (ver C-L1). |
