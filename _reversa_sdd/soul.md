# Alma do Sistema — dxjs

> Síntese executiva do projecto, gerada por `reversa-extract-soul` em 2026-12-13.
> Base: `.reversa/context/surface.json` + amostragem leve de domínio (5 ficheiros) + `git log`.
> Nível: `detalhado`. Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

---

## 1. Propósito

O dxjs é um **motor de interface reactivo de grão fino** — signals em vez de Virtual DOM — publicado como 24 pacotes `@dxjs/*` que vão do núcleo reactivo ao kit de componentes, ao SSR, ao transporte (REST, gRPC/Connect, SOAP, SSE, WebSocket) e a um servidor de desenvolvimento com HMR. 🟢 `README.md`, `packages/*/package.json` Serve as consolas da **NgolaCloud** — o Seiva Console Admin e a consola do delonix são os consumidores nomeados no próprio repositório. 🟢 `examples/seiva-console`, `examples/delonix-dx-console`, `e2e/live-seiva` A dor que resolve é concreta e documentada: o motor anterior (StillJS) renderizava por `eval`, o que é incompatível com a **CSP estrita e de hash fixo** sob a qual essas consolas têm de correr; o dxjs é um *clean-room* que guarda as boas ideias e descarta o `eval`. 🟢 `README.md`, `audits/2026-11-25-security-audit.md` O valor secundário, medido e não prometido, é o peso: core+dom+component ≈ 2,8 KB gzip contra ~45 KB de React+ReactDOM. 🟡 número declarado no README, portão `gate:size` confirma apenas o tecto de 2 KB do `core`

**Idade real:** o primeiro commit é de 2026-11-05 e o último de 2026-12-13 — **119 commits em 5 semanas**. 🟢 `git log` Isto não é um legado antigo: é código novo, denso e em movimento, e a engenharia reversa aqui serve para fixar por escrito o que ainda só vive na cabeça de quem o escreveu.

---

## 2. Entidades centrais

O domínio deste sistema não são registos de negócio — não há base de dados. 🟢 As entidades centrais são os **conceitos do grafo reactivo e dos seus contratos**, e é por eles que tudo o resto se organiza.

| # | Entidade | O que representa | Relações | Confiança |
|---|---|---|---|---|
| E1 | **Signal\<T\>** | célula de estado observável, com `()` para ler e `set`/`update` para escrever | lida por N Computed e N Effect | 🟢 `packages/core/src/graph.ts:15` |
| E2 | **Computed / Accessor\<T\>** | valor derivado, recalculado só quando as suas fontes mudam | depende de N Signal; é fonte de N Effect | 🟢 `graph.ts:354`, `graph.ts:12` |
| E3 | **Effect** | reacção com efeito colateral e função de limpeza; a folha do grafo | consome N Signal/Computed; pertence a 1 Scope | 🟢 `graph.ts:366` |
| E4 | **Scope / Node (árvore de owners)** | o dono de tudo o que foi criado dentro dele; garante teardown determinístico, `onCleanup`, `onError` e o contexto de DI | 1 Scope contém N Scope (árvore); 1 Scope possui N Effect | 🟢 `graph.ts:40`, `graph.ts:48` — tipos **internos**, não exportados |
| E5 | **Context\<T\>** | injecção de dependências por âmbito de construção (`createContext`/`provide`/`inject`) | resolvida subindo a árvore de Scope | 🟢 `packages/core/src/context.ts:11` |
| E6 | **TemplateResult** | o resultado de `` html`...` ``: marcação com bindings reactivos, com escape por omissão | 1 TemplateResult tem N bindings; produz 1 Disposer ao `render` | 🟢 `packages/dom/src/dom.ts:23`, `escape.ts` |
| E7 | **Component** | função que corre uma vez dentro de um Scope próprio e devolve um TemplateResult; `mount`, `onMount` | 1 Component ↔ 1 Scope; monta 1 TemplateResult | 🟢 `packages/component/src/index.ts:14` (tipo), `:20` (`component`), `:28` (`onMount`), `:37` (`mount`) |
| E8 | **Router / Route / Match / Guard** | roteamento pela History API, com guardas que devolvem `true` ou uma rota de redireccionamento | 1 Router tem N Route; 1 Route tem N Guard; devolve 1 Match com N MatchLevel | 🟢 `packages/component/src/router.ts:44–176` |
| E9 | **Transport (porta) + MethodDescriptor + TransportCaps** | o contrato único de chamada remota; REST, Connect/gRPC, SSE, WebSocket e in-memory são **adaptadores** da mesma porta | 1 Transport serve N MethodDescriptor; `composeTransport` combina unary + stream | 🟢 `packages/transport/src/port.ts:64`, `adapters.ts:37–246` |
| E10 | **LiveSignal / LiveSource** | um Signal alimentado por SSE multiplexado, com *delta-folding* — a ponte entre o grafo reactivo e o tempo real | 1 LiveSource multiplexa N tópicos; cada tópico alimenta 1 LiveSignal | 🟢 `packages/transport/src/live.ts:11`, `sse.ts` |

Entidade de segundo plano, citada por completude: **Resource** (`transport/src/resource.ts`) e **AsyncSource** (`dom/src/async.ts`), que embrulham promessas e fluxos em vistas com estados de carregamento. 🟢

```mermaid
classDiagram
    class Scope {
      +onCleanup()
      +onError()
    }
    class Signal~T~
    class Computed~T~
    class Effect
    class Context~T~
    class TemplateResult
    class Component
    class Router
    class Route
    class Transport
    class MethodDescriptor
    class LiveSignal

    Scope "1" o-- "N" Scope : árvore de owners
    Scope "1" o-- "N" Effect : possui
    Scope "1" --> "N" Context : resolve por subida
    Signal "N" <-- "M" Computed : lê
    Signal "N" <-- "M" Effect : observa
    Computed "N" <-- "M" Effect : observa
    Component "1" --> "1" Scope : corre dentro de
    Component "1" --> "1" TemplateResult : devolve
    TemplateResult "1" --> "N" Signal : binding reactivo
    Router "1" --> "N" Route : contém
    Transport "1" --> "N" MethodDescriptor : serve
    Transport "1" --> "N" LiveSignal : alimenta por SSE
    LiveSignal --|> Signal : é um Accessor
```

---

## 3. Decisões fundadoras

### D1. Reactividade de grão fino por signals, sem Virtual DOM

- **Evidência:** `e782d14` (2026-11-05) — "feat(core): fine-grained reactive core (@dxjs/core) + repo scaffold", o **primeiro commit do repositório**; `packages/core/src/graph.ts` (500 linhas, com `signal`, `computed`, `effect`, `batch`, `untrack`, `createRoot`).
- **Implicação:** não há diffing de árvore nem reconciliação global; uma mudança de estado toca exactamente os nós do DOM que dependem dela. Em troca, **todo o resto do sistema tem de respeitar a árvore de owners**: quem cria um efeito fora de um Scope fica sem teardown, e quem lê um signal fora de um contexto de rastreio perde a reactividade em silêncio. É esta decisão que obriga `@dxjs/dom` a bindings por posição, `@dxjs/component` a correr a função do componente uma única vez, e `@dxjs/server` a hidratar nó a nó em vez de re-renderizar.
- **Confiança:** 🟢

### D2. CSP estrita como requisito de produto, não como configuração

- **Evidência:** `README.md` ("no `eval`, no inline handlers, escape by default"); o portão `scripts/no-eval-gate.mjs`, que falha a compilação perante `eval(`, `new Function`, `on*=` inline, `document.write` e `.innerHTML =`; o job `browser` do `.github/workflows/ci.yml`, que prova em Chromium real sob `default-src 'none'; script-src 'self'`; `31c0704` (2026-11-25) — "Security audit 2026-11-25 (H1–H5, M1–M11, L1–L13)", 3 513 linhas.
- **Implicação:** esta é a decisão que explica a existência do projecto. Fecha portas inteiras de desenho: nada de templates compilados em tempo de execução, nada de handlers em atributos, nada de `innerHTML`, e por isso `@dxjs/dom` precisa de um `escape.ts` com `isUrlAttr`/`isUnsafeProp`/`sanitizeUrl` próprios. Também fecha a porta a bibliotecas de terceiros que violem a CSP — e é por isso que `@dxjs/charts` teve de embrulhar o Chart.js em `<canvas>` em vez de usar qualquer motor de gráficos baseado em SVG com estilos inline.
- **Confiança:** 🟢

### D3. TypeScript corrido nativamente pelo Node ≥ 22, sem passo de build para testar

- **Evidência:** `engines.node: ">=22"` e os scripts `node --conditions=development --test packages/*/test/*.test.ts` em `package.json`; `1b5d199` (2026-11-24) — "feat(dev,jsx,build): dev server + HMR, type-safe JSX runtime, per-package exports & d.ts".
- **Implicação:** o ciclo de desenvolvimento não tem transpilação, e o CI corre os testes sobre o mesmo `.ts` que o autor editou — não sobre um artefacto. O preço é um piso de runtime alto (Node 22) e a dependência da condição de exportação `development`, que tem de estar correcta nos 24 manifestos para que os testes resolvam o código-fonte em vez do `dist/`. Qualquer pacote que erre essa condição testa o artefacto antigo e ninguém dá por isso.
- **Confiança:** 🟢

### D4. 24 pacotes minúsculos com zero dependências de terceiros

- **Evidência:** os 24 `packages/*/package.json` — 23 deles sem uma única dependência de execução; a excepção é `chart.js@4.6.1` em `@dxjs/charts`. O grafo interno não tem ciclos e fixa-se na versão exacta `1.5.0`.
- **Implicação:** quem importa `@dxjs/core` não arrasta nada; o tecto de 2 KB gzip do core só é defensável assim. Em contrapartida, **publicar exige subir os 24 pacotes em bloco**, porque a fixação é exacta e não `^`, e qualquer funcionalidade partilhada tem de ser empurrada para baixo, para `core`/`dom`/`transport`, em vez de resolvida com uma dependência comum.
- **Confiança:** 🟢

### D5. Transporte como porta com adaptadores

- **Evidência:** `docs/adr/0001-transport-port-and-adapters.md` — o **único ADR do repositório**; `packages/transport/src/port.ts:64` (`Transport`, `MethodDescriptor`, `TransportCaps`, `MethodKind`) e `adapters.ts` (`restAdapter`, `connectAdapter`, `sseAdapter`, `composeTransport`); `e8ee306` (2026-11-06) — "feat(transport,server): transport layer + fine-grained hydration (F3)".
- **Implicação:** o código da interface nunca sabe se está a falar REST, gRPC/Connect, SOAP, SSE, WebSocket ou um duplo em memória — e é por isso que `@dxjs/openapi`, `@dxjs/proto`, `@dxjs/soap` e `@dxjs/seiva` são pacotes finos por cima de `transport`, e não motores próprios. A `TransportCaps` existe precisamente para que a camada de cima possa perguntar o que aquele adaptador sabe fazer antes de pedir um stream.
- **Confiança:** 🟢

### D6. Distribuição fora do registry npm, por tarball de GitHub Release

- **Evidência:** `README.md` — "They are **not** on the npm registry — the `@dxjs` name there belongs to an unrelated project"; `.github/workflows/release.yml` (cria a Release e carrega os tarballs); `e2e/consumer/` e o script `typecheck:consumer`, que existem para provar essa via de instalação.
- **Implicação:** não há resolução semver para quem consome: as aplicações fixam URLs de tarball com a versão no nome. Isto torna cada publicação um acto manual e coordenado, e obriga o repositório a manter uma prova de consumidor (`e2e/consumer`) que um projecto publicado no npm não precisaria de ter.
- **Confiança:** 🟢

### D7. Orçamento de tamanho como portão de compilação

- **Evidência:** `scripts/size.mjs` e o script `gate:size`, encadeado no `npm run check`; o `README` declara o tecto de 2 KB gzip para `@dxjs/core` e mede core 1,0 KB · dom 1,2 KB · component 1,1 KB · server 0,7 KB.
- **Implicação:** o peso deixa de ser uma aspiração e passa a reprovar PRs. Qualquer funcionalidade nova no `core` compete com um orçamento fixo, o que empurra sistematicamente o código para os pacotes periféricos — e explica por que razão `@dxjs/ui` tem 6 603 linhas (43 % do código) enquanto o `core` tem 500.
- **Confiança:** 🟢

---

## 4. Lacunas 🔴

| # | Lacuna | Pergunta sugerida ao humano |
|---|---|---|
| L1 | Consumidores reais em produção | Hoje, que aplicações servem utilizadores reais em dxjs? O `seiva-console` e o `delonix-dx-console` são exemplos de demonstração ou já são a consola a sério? |
| L2 | Natureza da relação com o Seiva | `@dxjs/seiva`, `examples/seiva-console`, `e2e/live-seiva` e `scripts/vendor-seiva-console.mjs`: o Seiva é backend de teste, dependência de produção, ou ambos? O `e2e/live-seiva` corre contra um backend vivo em CI ou só localmente? |
| L3 | Número de componentes do kit | O README diz 81 componentes; o `grep` conta 115 símbolos exportados em `@dxjs/ui`. Qual é o número certo e o que conta como componente? |
| L4 | Cobertura real dos testes | Os 131 ficheiros declaram 641 `test(`, mas o `ci.yml` rotula o passo como "201 tests". O que é que o `npm run check` corre de facto? |
| L5 | Governo de versões | O `VERSIONING.md` manda subir os 24 pacotes em bloco, ou a fixação exacta em `1.5.0` é um acidente de conveniência? |
| L6 | `esbuild` como peer `*` | `@dxjs/dev` aceita qualquer versão de esbuild. É intencional (o utilizador traz a sua) ou falta de intervalo? |

---

## 5. Como ler este documento

Este `soul.md` é uma síntese e **não substitui**:

- `inventory.md` e `dependencies.md` (Scout) — mapeamento da superfície e dependências com versões resolvidas
- `code-analysis.md` (Arqueólogo) — detalhe módulo a módulo, os 24 pacotes
- `domain.md` (Detective) — regras de negócio implícitas, máquinas de estado, ADRs retroativos
- `architecture.md` (Arquitecto) — diagramas C4 e matriz de impacto

Por decisão do utilizador em 2026-12-13, **não haverá ERD nem OpenAPI** neste projecto: não existe base de dados e o `@dxjs/openapi` consome especificações de terceiros em vez de as produzir.
