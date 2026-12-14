# Implantação — dxjs

> **Agente:** Arquitecto · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## 0. Veredicto

**Não há infraestrutura a documentar.** Não existe `Dockerfile`, `docker-compose.yml`,
chart de Helm, manifesto Kubernetes, Terraform, nem configuração de nuvem em todo o
repositório. 🟢

O dxjs é uma biblioteca: **o que se implanta é a aplicação do consumidor**, com o kit
lá dentro. O que este documento descreve, portanto, é o que existe de facto — o
**pipeline que transforma um commit numa release instalável** — e as formas de
consumo que daí resultam.

---

## 1. Pipeline 🟢

```mermaid
graph LR
  DEVL["👤 commit"] --> PUSH["push para o GitHub"]
  PUSH --> CI["<b>ci.yml</b> · ubuntu-latest · Node 22"]
  CI --> CHK["job <b>check</b><br/>npm install<br/>npm run check<br/>npm run build"]
  CI --> BRW["job <b>browser</b><br/>playwright install chromium<br/>csp · canvas · chart · vanilla · live · dash<br/>test:hmr · test:shell · docs · delonix-dx-console"]
  PUSH --> PGS["<b>pages.yml</b><br/>docs:build → GitHub Pages"]
  TAG["🏷️ etiqueta vX.Y.Z"] --> REL["<b>release.yml</b><br/>check → build → tarballs"]
  REL --> GHR[("GitHub Release<br/>tarballs dos @dxjs/*")]
  GHR --> IMP["consumidor: import map"]
  GHR --> BND["consumidor: bundler"]
  PGS --> SITE[("site da documentação")]

  classDef gate fill:#2563eb,stroke:#1e40af,color:#fff
  class CHK,BRW gate
```

### 1.1 A cadeia de portões 🟢

```
npm run check = gate:no-eval && gate:jsx-types && npm test && gate:size
```

| Portão | O que recusa | ADR |
|---|---|---|
| `gate:no-eval` | Qualquer composição de código a partir de dados | 0003 |
| `gate:jsx-types` | Tipos JSX que não compilam (`tsc` sobre `packages/jsx/test/types`) | 0006 |
| `npm test` | `node --test` sobre os `.ts` de `packages/*/test` e `examples/*/test` | 0006 |
| `gate:size` | Pacote acima do tecto gzip | 0005 |

Os portões correm **antes e depois** dos testes: o `no-eval` e o `jsx-types` à cabeça,
o `size` no fim. O `release.yml` corre a mesma cadeia antes de produzir tarballs — uma
release não existe sem check verde. 🟢

### 1.2 Os três *workflows* 🟢

| Workflow | Gatilho | Runner | Resultado |
|---|---|---|---|
| `ci.yml` | push | `ubuntu-latest`, Node 22 | dois jobs: `check` e `browser` |
| `pages.yml` | push | `ubuntu-latest`, Node 22 | artefacto → GitHub Pages (com `environment`) |
| `release.yml` | **etiqueta** | `ubuntu-latest`, Node 22 | tarballs → GitHub Release |

---

## 2. Formas de consumo

### 2.1 Sem build — import map 🟢

A forma documentada desde `b69ba8e` («arranque sem build com import map e instalação
pela release»). O consumidor serve os ficheiros da release e declara um
`<script type="importmap">`. **Nenhum terceiro no caminho do código** — é o que torna
a CSP estrita coerente (ADR 0007).

### 2.2 Com *bundler* 🟡

`sideEffects: false` no `@dxjs/ui` faz o *tree-shaking* funcionar: a aplicação leva só
o que importar. Os tipos vistos por um consumidor são verificados por
`typecheck:consumer` (`e2e/consumer`).

### 2.3 Embutido no backend 🟢

Modo previsto no ADR 0001: o kit corre co-localizado com o backend (SSR e/ou canal em
processo), sem salto de rede nem superfície pública. 🔴 Sem exemplo publicado em
runtime de edge real (ver I-L4).

---

## 3. O que o consumidor tem de fornecer 🔴

Esta é a lista que **falta** na documentação do projecto, e é por isso que aparece
aqui marcada a vermelho:

| # | Responsabilidade | Estado |
|---|---|---|
| 1 | **Cabeçalho CSP** (`script-src 'self'`, sem `unsafe-eval` nem `unsafe-inline`) | 🔴 não publicado como texto pronto (P-L3) |
| 2 | **Autorização** — o kit não traz nenhuma | 🔴 não declarado (D-L2 / P-L1) |
| 3 | **Validação no servidor** — o `@dxjs/forms` valida para o utilizador, não para a segurança | 🔴 não declarado |
| 4 | **Node ≥22** se fizer SSR | 🟢 declarado em `engines` |
| 5 | **`chart.js`** se importar o `@dxjs/charts` | 🟢 declarado como dependência |

---

## 4. Ambientes

| Ambiente | Existe? | O que é |
|---|---|---|
| Desenvolvimento | 🟢 | `npm run dev` → `@dxjs/dev` na porta 5173, com os quatro guardas (ver `c4-containers.md` §3) |
| CI | 🟢 | GitHub Actions, `ubuntu-latest`, Node 22 |
| Documentação | 🟢 | GitHub Pages |
| Homologação | ❌ | não existe |
| Produção | ❌ | não existe — **a produção é a do consumidor** |

## 5. Lacunas 🔴

| ID | Lacuna |
|---|---|
| 🔴 DP-L1 | A lista da §3 (o que o consumidor tem de fornecer) não existe em lado nenhum da documentação do projecto. É a lacuna mais acionável deste documento. |
| 🔴 DP-L2 | Não há verificação de que uma release publicada é instalável: o `release.yml` produz os tarballs, mas nenhum passo os instala e corre num projecto limpo. |
