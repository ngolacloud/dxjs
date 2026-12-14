# Dependências — dxjs

> Gerado pelo **Scout** (Reversa 1.3.7) em 2026-12-13
> Fontes: `package.json` da raiz, os 24 `packages/*/package.json` e `package-lock.json` (lockfileVersion presente, 87 entradas resolvidas).

---

## 1. Gestor de pacotes

**npm** com *workspaces* (`workspaces: ["packages/*"]`), lockfile `package-lock.json` versionado. Node ≥ 22 exigido. 🟢
Não há pnpm, yarn, Lerna, Nx nem Turborepo — a orquestração é feita por scripts `.mjs` próprios em `scripts/`. 🟢

---

## 2. Dependências de execução (o que chega ao utilizador)

| Pacote | Versão declarada | Resolvida | Quem a usa |
|---|---|---|---|
| `chart.js` | `^4.6.1` | **4.6.1** | `@dxjs/charts` |
| `@kurkle/color` | (transitiva de chart.js) | 0.3.4 | — |

**É tudo.** Dos 24 pacotes `@dxjs/*`, 23 têm **zero** dependências de terceiros em tempo de execução; apenas `@dxjs/charts` traz o `chart.js`. 🟢

Isto é coerente com a premissa do produto: `core+dom+component` ≈ 2,8 KB gzip contra ~45 KB de React+ReactDOM. Quem não usa gráficos não arrasta nada de fora.

---

## 3. Dependências de pares (peer)

| Pacote | Peer | Intervalo | Nota |
|---|---|---|---|
| `@dxjs/dev` | `esbuild` | `*` | 🟡 intervalo totalmente aberto: o servidor de dev aceita qualquer versão de esbuild. É o único peer do monorepo e vale a pena questioná-lo na escavação. |

---

## 4. Dependências de desenvolvimento (raiz, únicas)

| Pacote | Declarada | Resolvida | Para quê |
|---|---|---|---|
| `typescript` | `^5.9.3` | 5.9.3 | `tsc` para os `.d.ts` e para o portão de tipos JSX |
| `@types/node` | `^22.20.5` | 22.20.5 | tipos do Node 22 |
| `esbuild` | `^0.28.2` | 0.28.2 | bundling (`scripts/build.mjs`, docs, exemplos) |
| `playwright` | `^1.65.0` | 1.65.0 | provas em Chromium sob CSP estrita |
| `happy-dom` | `^15.11.7` | 15.11.7 | DOM em Node para os testes de `@dxjs/dom` |

Transitivas de desenvolvimento no lock: `playwright-core` 1.65.0, `entities` 4.5.0, `webidl-conversions` 7.0.0, `undici-types` 6.21.0, e os 26 binários por plataforma do esbuild (`@esbuild/*` 0.28.2).

**Nenhum** Jest, Vitest, ESLint, Prettier, Babel, Webpack, Rollup ou Vite. 🟢 Os testes correm no `node:test` nativo, sobre TypeScript sem transpilação.

---

## 5. Grafo interno dos 24 pacotes

Todos os pacotes `@dxjs/*` fixam-se uns aos outros **pela versão exacta `1.5.0`** (sem `^`, sem `workspace:`). 🟢

```
core ──┬── dom ──┬── component ──┬── ui ──┬── k8s
       │         │               │        └── logs
       │         │               └── charts (+ chart.js)
       │         ├── server
       │         ├── jsx
       │         ├── devtools
       │         └── terminal
       ├── transport ──┬── edge ── dev
       │               ├── openapi
       │               ├── proto
       │               ├── soap
       │               └── seiva
       ├── canvas ── shell
       ├── query ── seiva
       ├── forms
       ├── stream
       └── i18n
```

- **Raiz:** `core` (nenhuma dependência).
- **Mais dependido** (contado nos 24 manifestos): `core` 18 · `dom` 10 · `transport` 5 · `component` 2 · `ui` 2 · `canvas` 1 · `query` 1 · `edge` 1.
- **Folhas** (ninguém depende delas), 16 dos 24: `charts`, `dev`, `devtools`, `forms`, `i18n`, `jsx`, `k8s`, `logs`, `openapi`, `proto`, `seiva`, `server`, `shell`, `soap`, `stream`, `terminal`.
- **Ciclos:** nenhum. 🟢

🟡 `@dxjs/seiva` aparece duas vezes no grafo porque depende de `core`, `transport` **e** `query` — é o único pacote que cruza os dois ramos (transporte e cache de queries).

---

## 6. Riscos e pontos de atenção 🔴

1. **`esbuild` como peer `*`** em `@dxjs/dev`: uma mudança de API do esbuild parte o servidor de dev sem que nada no lock o denuncie.
2. **Fixação rígida em `1.5.0`** entre os pacotes internos: qualquer publicação exige subir os 24 em bloco. Confirmar se é isso que o `VERSIONING.md` manda.
3. **Fora do registry npm:** a instalação depende de URLs de tarball de GitHub Releases, logo não há resolução semver para quem consome. O `e2e/consumer` existe precisamente para provar essa via — confirmar na escavação.
4. **Sem auditoria de dependências no CI** (`npm audit`, Dependabot ou equivalente não aparecem nos workflows). Com apenas uma dependência de execução o risco é baixo, mas a ausência é um facto a registar.
