# C4 — Nível 1: Contexto

> **Agente:** Arquitecto · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## 1. O sistema no centro

O dxjs **não é um sistema implantado**: é uma biblioteca que corre dentro do sistema de
outra pessoa. O «contexto», aqui, é quem a leva e com que é que ela fala. 🟢

```mermaid
graph TB
  subgraph pessoas["Quem usa"]
    DEV["👤 Programador de consola<br/>constrói a interface"]
    OPS["👤 Operador<br/>usa a consola no browser"]
    DOC["👤 Avaliador<br/>lê a documentação e as galerias"]
  end

  DXJS["<b>dxjs</b><br/>24 pacotes @dxjs/* v1.5.0<br/>TypeScript · Node ≥22 · sem build obrigatório"]

  subgraph backends["Backends — qualquer um (ADR 0001)"]
    REST["Serviço REST/JSON"]
    GRPC["Serviço gRPC<br/>nativo ou Connect/gRPC-web"]
    SOAPS["Serviço SOAP/WSDL"]
    SEIVA["Seiva<br/>(framework Rust — é um PERFIL, não o núcleo)"]
    K8SAPI["API do Kubernetes<br/>(watch: ADDED/MODIFIED/DELETED)"]
    INPROC["Canal em processo<br/>(embutido, sem rede)"]
  end

  subgraph terceiros["Terceiros"]
    CHARTJS["chart.js ^4.6.1<br/>ÚNICA dependência de execução"]
    GH["GitHub Releases<br/>canal de distribuição (ADR 0007)"]
    PAGES["GitHub Pages<br/>o site da documentação"]
  end

  DEV -->|"importa por import map ou bundler"| DXJS
  OPS -->|"abre a consola no browser"| DXJS
  DOC -->|"lê"| PAGES

  DXJS -->|"HTTP/JSON · retentativa com portão de idempotência"| REST
  DXJS -->|"HTTP/2 · node:http2 ou Connect"| GRPC
  DXJS -->|"XML sobre HTTP · nomes validados (M5)"| SOAPS
  DXJS -->|"descritores de método"| SEIVA
  DXJS -->|"watch + resourceVersion"| K8SAPI
  DXJS -->|"chamada directa, sem salto de rede"| INPROC
  DXJS -.->|"só o @dxjs/charts"| CHARTJS
  GH -->|"tarballs por etiqueta"| DEV
  DXJS -->|"docs:build"| PAGES

  classDef sys fill:#2563eb,stroke:#1e40af,color:#fff
  class DXJS sys
```

## 2. Actores

| Actor | O que faz | Como toca no dxjs | Conf. |
|---|---|---|---|
| **Programador de consola** | Constrói a interface de um produto de operações | Importa `@dxjs/*` por import map (sem build) ou por *bundler* | 🟢 |
| **Operador** | Usa a consola no dia a dia | Indirectamente: é quem vê o DOM que o kit produz | 🟡 |
| **Avaliador** | Pesa o framework antes de o adoptar | Lê `docs/` no GitHub Pages e corre as galerias (`examples/ui-gallery`) | 🟡 |

**Não há** utilizador autenticado, papel, nem sessão — ver `permissions.md`. 🟢

## 3. Sistemas externos e protocolos

| Sistema | Direcção | Protocolo | Adaptador | Conf. |
|---|---|---|---|---|
| Serviço REST/JSON | o dxjs chama | HTTP/1.1, JSON | `transport/src/rest.ts` | 🟢 |
| Serviço Connect / gRPC-web | o dxjs chama | HTTP, enquadramento Connect | `transport/src/connect.ts` | 🟢 |
| Serviço gRPC nativo | o dxjs chama | HTTP/2 (`node:http2`) | `edge/src/grpc.ts` | 🟢 |
| Serviço SOAP | o dxjs chama | XML sobre HTTP | `transport/src/soap.ts`, `@dxjs/soap` | 🟢 |
| Fonte SSE | o dxjs escuta | `text/event-stream`, multiplexado | `transport/src/sse.ts` | 🟢 |
| WebSocket | bidireccional | WS, credencial em *frame* de autorização (M9) | `wsAdapter` | 🟢 |
| Backend em processo | chamada directa | nenhum — sem rede, sem superfície pública | adaptador embutido | 🟢 |
| API do Kubernetes | o dxjs escuta | watch + `resourceVersion` | `@dxjs/k8s` | 🟢 |
| `chart.js` | o dxjs usa | módulo ESM, externo ao *bundle* | `@dxjs/charts` | 🟢 |

## 4. O que o dxjs **não** consome

Nenhum serviço por iniciativa própria: nem telemetria, nem *analytics*, nem CDN, nem
servidor de fontes, nem registo de erros. O `esm.sh` **foi usado e removido**
(`ecb4e21`, ADR 0007). Em execução, o único terceiro é o `chart.js` — e mesmo esse só
se o consumidor importar o `@dxjs/charts`. 🟢

## 5. Consumidores reais dentro do repositório 🟢

Sete exemplos, que são também as provas de que o kit funciona ponta a ponta:

| Exemplo | O que prova |
|---|---|
| `examples/delonix-dx-console` | Consola de operações completa; importa `chart` — é o maior consumidor |
| `examples/cloud-shell` | `createTerminal` com o padrão `${() => term.view()}` (`app.ts:63`) |
| `examples/seiva-console` | O perfil Seiva a correr sobre a porta de transporte (`d1d673a`) |
| `examples/live-feed` | SSE multiplexado em browser real |
| `examples/tarefas` | O projecto completo da documentação do transporte |
| `examples/ui-gallery` | A galeria do kit `@dxjs/ui` |
| `examples/hmr-counter` | O alvo do `npm run dev` e dos testes de HMR |

E quatro suites ponta a ponta: `e2e/consumer` (tipos vistos por um consumidor),
`e2e/csp` (CSP estrita em Chromium), `e2e/hmr`, `e2e/live-seiva`. 🟢
