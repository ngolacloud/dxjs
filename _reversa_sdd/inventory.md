# Inventário — dxjs

> Gerado pelo **Scout** (Reversa 1.3.7) em 2026-12-13 · nível de documentação: `completo`
> Escala de confiança: 🟢 CONFIRMADO (lido do código) · 🟡 INFERIDO · 🔴 LACUNA

---

## 1. Identidade do projecto

| Campo | Valor | Confiança |
|---|---|---|
| Nome | `dxjs-monorepo` (produto: **dxjs**) | 🟢 `package.json` |
| Descrição | "a lean, secure, fine-grained reactive UI engine for NgolaCloud" | 🟢 `package.json` |
| Licença | MIT OR Apache-2.0 (ambos os ficheiros presentes) | 🟢 `LICENSE-MIT`, `LICENSE-APACHE` |
| Repositório | `https://github.com/ngolacloud/dxjs` | 🟢 `package.json` |
| Versão publicada dos pacotes | `1.5.0` (uniforme nos 24 pacotes) | 🟢 |
| Versão da raiz | `0.0.0`, `private: true` — a raiz nunca é publicada | 🟢 |
| Runtime exigido | Node ≥ 22 (`engines.node`) | 🟢 |
| Natureza | Monorepo de **biblioteca** front-end: sem aplicação servidora própria, sem base de dados, sem Docker | 🟢 ausência verificada |

**Origem declarada:** clean-room nascido da auditoria do StillJS, desenhado para correr sob a CSP estrita e com hash fixo do Seiva Console Admin — sem `eval`, sem handlers inline, escape por omissão. 🟢 `README.md`

---

## 2. Estrutura de pastas

```
dxjs/
├── packages/        24 workspaces @dxjs/* — o produto
├── examples/        7 aplicações de demonstração
├── e2e/             provas ponta-a-ponta: consumer, csp, hmr, live-seiva
├── docs/            site oficial (é ele próprio uma app dxjs) + adr/ + parity/
├── scripts/         build.mjs, no-eval-gate.mjs, size.mjs, vendor-seiva-console.mjs
├── cdn/             bundles de ficheiro único gerados (ignorados pelo git)
├── audits/          2026-11-25-security-audit.md
└── .github/workflows/  ci.yml, pages.yml, release.yml
```

**Contagem:** 431 ficheiros versionáveis (excluindo `node_modules`, `.git`, `dist`, `coverage`, e as pastas do próprio Reversa). 🟢

---

## 3. Linguagens

| Linguagem | Extensões | Ficheiros |
|---|---|---|
| TypeScript | `.ts`, `.tsx` | 270 |
| JSON | `.json` | 56 |
| JavaScript (ESM) | `.mjs`, `.js` | 41 |
| Markdown | `.md` | 31 |
| HTML | `.html` | 14 |
| CSS | `.css` | 11 |
| YAML | `.yml` | 3 |

**Principal: TypeScript** 🟢 — corrido nativamente por *type-stripping* do Node 22, sem transpilação para testar (`node --conditions=development --test` sobre `.ts`).

**Dimensão do código:** 15 342 linhas em `packages/*/src` e 12 204 linhas em `packages/*/test` — rácio de teste ≈ 0,80:1. 🟢

---

## 4. Os 24 pacotes

| Pacote | Linhas (src) | Depende de | Papel 🟡 |
|---|---:|---|---|
| `@dxjs/core` | 500 | — | signals, computed, effect, batch, árvore de owners, `createContext`/`provide`/`inject`, `onError` |
| `@dxjs/dom` | 776 | core | `html` + bindings reactivos com escape, teardown |
| `@dxjs/component` | 497 | core, dom | componentes-função, `mount`, `onMount`, `createRouter` |
| `@dxjs/server` | 858 | core, dom | `renderToString` (SSR sem DOM) + `hydrate` de grão fino |
| `@dxjs/transport` | 1 277 | core | REST (`createClient`), `resource`, SSE multiplexado, Connect/gRPC |
| `@dxjs/edge` | 452 | core, transport | handlers Web-fetch, adaptador de listener Node, gRPC nativo sobre `node:http2` |
| `@dxjs/ui` | 6 603 | core, dom, component | kit de componentes com estilo, seguro para CSP — o maior pacote, 43 % do código |
| `@dxjs/canvas` | 449 | core | grafo de nós reactivo: modelo, geometria, renderer Canvas-2D, drag/connect/pan/zoom |
| `@dxjs/charts` | 262 | core, dom, component, **chart.js** | gráficos seguros para CSP sobre `<canvas>` |
| `@dxjs/query` | 222 | core | queries async com cache, dedupe e stale-while-revalidate |
| `@dxjs/forms` | 119 | core | formulários reactivos + validador compatível com zod |
| `@dxjs/stream` | 551 | core | fluxos reactivos |
| `@dxjs/dev` | 565 | edge (peer: esbuild) | servidor de desenvolvimento com HMR — traz o único binário, `bin/dxdev.mjs` |
| `@dxjs/shell` | 334 | core, dom, canvas | shell de aplicação |
| `@dxjs/soap` | 297 | transport | cliente SOAP |
| `@dxjs/openapi` | 268 | transport | consumo de OpenAPI |
| `@dxjs/jsx` | 248 | dom | camada JSX (tem portão de tipos próprio) |
| `@dxjs/seiva` | 236 | core, transport, query | integração com o Seiva |
| `@dxjs/devtools` | 164 | core, dom | ferramentas de inspecção |
| `@dxjs/proto` | 155 | transport | Protobuf |
| `@dxjs/terminal` | 145 | core, dom | emulador de terminal |
| `@dxjs/k8s` | 130 | core, dom, ui | widgets de Kubernetes |
| `@dxjs/logs` | 119 | core, dom, ui | visualização de logs |
| `@dxjs/i18n` | 115 | core | internacionalização |

**Topologia das dependências internas** 🟢: `core` é a raiz e não depende de ninguém; `dom` → core; `component` → core+dom; tudo o resto pendura-se nestes três ou em `transport`. Não há ciclos. A única dependência de terceiros em tempo de execução, em todos os 24 pacotes, é **`chart.js`** (em `@dxjs/charts`).

---

## 5. Pontos de entrada

| Caminho | Tipo | Confiança |
|---|---|---|
| `packages/<nome>/src/index.ts` (×24) | `library_entry` — cada pacote expõe `./dist/index.js` em `main` | 🟢 |
| `packages/dev/bin/dxdev.mjs` | `cli_entry` — único binário do monorepo (servidor de dev/HMR) | 🟢 |
| `scripts/build.mjs` | `build_entry` — esbuild → `dist` + `.d.ts` de todos os pacotes + bundles de demonstração | 🟢 |
| `docs/build.mjs` | `docs_entry` — constrói o site, que é uma app dxjs | 🟢 |
| `examples/*/build.mjs`, `examples/*/serve.mjs` | `example_entry` | 🟢 |
| `cdn/dxjs.js`, `cdn/dxjs-charts.js` | artefactos de ficheiro único (gerados, no `.gitignore`) | 🟢 |

**Configuração:** `tsconfig.base.json`, `tsconfig.build.json`, `package.json`, `package-lock.json`. **Não existe** `.env`, `.env.example` nem pasta `config/` — o projecto não tem configuração de ambiente. 🟢

---

## 6. CI/CD

| Workflow | Gatilho | Jobs |
|---|---|---|
| `ci.yml` | push em `main`/`develop`, e todos os PR | `check` (npm run check + build) e `browser` (provas em Chromium sob CSP estrita: render, canvas, charts, vanilla, SSE live, dashboard, HMR, cloud-shell) |
| `pages.yml` | push em `main`, ou manual | publica o site de documentação no GitHub Pages |
| `release.yml` | push de tag | cria a GitHub Release e carrega os tarballs |

**Distribuição:** os pacotes **não estão no registry npm** — o nome `@dxjs` lá pertence a outro projecto. Instalam-se a partir dos tarballs anexados a cada GitHub Release. 🟢 `README.md`

---

## 7. Portões de qualidade

| Portão | Comando | O que falha a compilação |
|---|---|---|
| no-eval | `npm run gate:no-eval` | `eval(`, `new Function`, `on*=` inline, `document.write`, `.innerHTML =` |
| tipos JSX | `npm run gate:jsx-types` | `tsc -p packages/jsx/test/types/tsconfig.json` |
| testes | `npm test` | `node:test` sobre `.ts` nativo |
| orçamento de tamanho | `npm run gate:size` | `@dxjs/core` acima de 2 KB gzip |

`npm run check` encadeia os quatro, pela mesma ordem que o CI — por desenho, para o local e o CI não derivarem. 🟢 comentário em `ci.yml`

---

## 8. Testes

| Área | Ficheiros de teste |
|---|---:|
| `packages/*/test` | 115 |
| `e2e/` (csp, hmr, consumer, live-seiva) | 9 |
| `examples/*/test` | 6 |
| `docs/test` | 1 |
| **Total** | **131** |

**Framework:** `node:test` nativo, sem Jest nem Vitest. 🟢 Browser: **Playwright** (apenas Chromium, com `DXJS_PW_CHANNEL=chrome` como variante). DOM em Node: **happy-dom**. 🟢 `devDependencies`

Os 131 ficheiros declaram **641** chamadas a `test(`. 🟡 O nome do passo no `ci.yml` diz "201 tests" — ou o rótulo está desactualizado, ou `npm run check` cobre só parte dos ficheiros. 🔴 **Lacuna para o Detetive:** medir quantos testes `npm run check` realmente corre e confirmar se o rótulo do CI mente.

Cobertura de linhas: **não medida** — não há `coverage/` nem ferramenta de cobertura configurada. 🟢 ausência verificada

---

## 9. Base de dados

**Nenhuma.** Não existem DDL, migrações, schemas nem modelos ORM em parte alguma do repositório. 🟢 verificado por ausência de `prisma/`, `migrations/`, `*.sql` e de qualquer dependência de base de dados.

Por decisão do utilizador (2026-12-13), **ERD, OpenAPI e Data Master foram retirados do plano** por esta razão. O pacote `@dxjs/openapi` consome especificações OpenAPI de terceiros; não as produz.

---

## 10. Exemplos e provas

| Exemplo | Ficheiros | O que demonstra 🟡 |
|---|---:|---|
| `delonix-dx-console` | 13 | consola do delonix em dxjs |
| `tarefas` | 10 | projecto completo, do backend ao frontend |
| `cloud-shell` | 9 | stack Track D composta, sob CSP estrita |
| `seiva-console` | 8 | reprodução do Seiva Console Admin (consome `/admin/registry.json` + `/openapi.json`) |
| `ui-gallery` | 6 | galeria do kit `@dxjs/ui` |
| `hmr-counter` | 2 | alvo do servidor de dev (`npm run dev`) |
| `live-feed` | 2 | SSE ao vivo |

---

## 11. Documentação já existente no repositório

| Ficheiro | Tamanho | Conteúdo |
|---|---:|---|
| `DESIGN.md` | 17 KB | desenho técnico completo: modelo de reactividade, rendering, componentes, transporte, SSR/edge, segurança, build |
| `CHANGELOG.md` | 23 KB | histórico de versões |
| `README.md` | 6 KB | visão geral, estado por pacote, tamanhos reais de bundle |
| `VERSIONING.md` | 2 KB | política de versões |
| `docs/adr/0001-transport-port-and-adapters.md` | — | o **único** ADR existente |
| `docs/parity/react-parity.md` | — | avaliação franca dxjs vs React |
| `audits/2026-11-25-security-audit.md` | — | auditoria de segurança |

🟡 Há aqui matéria de primeira para o **Detetive** (ADRs retroativos: só existe 1 ADR para 119 commits) e para o **Design System** (`DESIGN.md` + os 11 CSS).

---

## 12. Sinais para a organização das specs

| Sinal | Evidência | Peso |
|---|---|---|
| Pastas top-level por domínio | `packages/core/`, `packages/dom/`, `packages/ui/`, … (24 workspaces npm, cada um com `src/` e `test/` próprios) | **dominante** |
| Roteamento | `packages/component/src/router.ts`, `docs/src/pages.ts`, `examples/cloud-shell/src/app.ts` | fraco — é um router *de biblioteca*, não o roteamento central de uma aplicação |
| BDD / Gherkin | nenhum (`*.feature` só aparece dentro dos templates do próprio Reversa) | ausente |

**Sugestão do Scout: `module`** — uma spec por pacote `@dxjs/*`, que é a fronteira real de publicação, de versão e de teste deste projecto.

---

## 13. Lacunas desta fase 🔴

1. Divergência entre os 641 `test(` contados e os "201 tests" do rótulo do CI.
2. Papel funcional dos pacotes menos documentados (`stream`, `shell`, `devtools`, `terminal`, `i18n`) — inferido do nome e do tamanho, por confirmar na escavação.
3. O `README` fala em "81 componentes `@dxjs/ui`"; o `grep` conta 115 símbolos exportados, nem todos componentes. Número por fixar.
4. Relação viva com o Seiva (`@dxjs/seiva`, `examples/seiva-console`, `e2e/live-seiva`, `scripts/vendor-seiva-console.mjs`): é dependência de desenvolvimento, de teste, ou das duas?
