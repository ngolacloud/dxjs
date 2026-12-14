# `component` — Tarefas de Implementação

> **Unit:** módulo `component` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` com `createRoot`, `onCleanup` e contexto (T-12 e T-14 do `core`)
- [ ] `@dxjs/dom` com `render` e bindings
- [ ] Tecto de tamanho: **2560 B gzip** (`scripts/size.mjs:18`)

## Tarefas

- [ ] **T-01** — `component()` como auxiliar de tipagem que devolve a função tal como entrou
  - Origem: `packages/component/src/index.ts:20-22`
  - Pronto: zero *runtime overhead*; não embrulha nada
  - Confiança: 🟢

- [ ] **T-02** — `mount()`: `createRoot` → recolher `onMount` → correr o componente **uma vez** no `try/finally` → `render` → `onCleanup(disposeView)` → correr os `onMount`
  - Origem: `index.ts:1-14` (fluxograma no `design.md`)
  - Pronto: a função do componente é chamada **uma** vez; o `dispose` é idempotente
  - Confiança: 🟢

- [ ] **T-03** — `onMount` fora de um `mount` corre já, com o *cleanup* no âmbito corrente
  - Origem: `index.ts:28-34`
  - Pronto: não lança fora de rota de montagem
  - Confiança: 🟢

- [ ] **T-04** — Achatar a árvore de rotas em profundidade, uma entrada por folha
  - Origem: `router.ts:127-141`
  - Pronto: cada folha carrega padrão completo **e** cadeia de ascendentes
  - Confiança: 🟢

- [ ] **T-05** — Compilar o padrão **escapando metacaracteres** nos segmentos literais
  - Origem: `router.ts:143-162`
  - Pronto: `seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")`; `:param` → `([^/]+)`; `*` → `(.*)` com nome `rest`
  - Confiança: 🟢
  - ⚠️ Sem o escape, um ponto literal numa rota casa qualquer caracter

- [ ] **T-06** — `safeDecode` para os parâmetros
  - Origem: `router.ts:31-39`
  - Pronto: `decodeURIComponent("%E0%A4")` lança `URIError` ⇒ devolve o segmento por decodificar (R32, achado L3)
  - Confiança: 🟢

- [ ] **T-07** — `buildLevels`: construir os níveis com os parâmetros decodificados e **correr os loaders**
  - Origem: `router.ts:186-205`
  - Pronto: `loader` síncrono entra directo; assíncrono entra em `ctx.data()` ao resolver; rejeição ⇒ `undefined` (R34)
  - Confiança: 🟢
  - 🔴 **Antes de implementar, decidir a ordem loader↔guarda** (ver F12 nas Lacunas)

- [ ] **T-08** — Calcular a identidade de remontagem por nível
  - Origem: `router.ts:196-199, 258-262`
  - Pronto: `key = route.path + "|" + params introduzidos NESSE nível`; navegar entre irmãos remonta só a folha
  - Confiança: 🟢

- [ ] **T-09** — Correr as guardas de raiz para folha; a primeira a decidir ganha
  - Origem: `router.ts:211-226`
  - Pronto: `false` bloqueia, *string* redirecciona e termina, `true`/ausente continua (R33)
  - Confiança: 🟢

- [ ] **T-10** — Implementar o `fallback` com a guarda anti-ciclo
  - Origem: `router.ts:227-231`
  - Pronto: só navega se `pathname !== options.fallback`; sem `fallback`, `matchesSig.set([])`
  - Confiança: 🟢

- [ ] **T-11** — `mountLevel` com testemunho de geração
  - Origem: `router.ts:244-281`
  - Pronto: `gen++` a cada troca, `token` capturado, `place` só monta se `token === gen`
  - Confiança: 🟢

- [ ] **T-12** — `Outlet` lendo a profundidade do `RouterContext`
  - Origem: `router.ts:306-345`
  - Pronto: fora de um componente roteado, não monta nada (R35)
  - Confiança: 🟢
  - 🟡 **Considerar extrair o tronco comum com T-11** (F13: ~35 linhas duplicadas)

- [ ] **T-13** — `navigate` sobre a History API, com `replace` opcional
  - Origem: `router.ts`
  - Pronto: `pushState`/`replaceState` e re-resolução; `popstate` ligado
  - Confiança: 🟢

- [ ] **T-14** — `defineElement` idempotente, com signals no construtor e *light DOM*
  - Origem: `element.ts:37-38, 49-54, 5-8, 60-62`
  - Pronto: redefinir não faz nada (R36); um `attributeChangedCallback` durante o *upgrade* não lança (R37); monta na luz (R38)
  - Confiança: 🟢

- [ ] **T-15** — Fechar superfície e passar o portão de tamanho
  - Origem: `index.ts` · `scripts/size.mjs:18`
  - Pronto: `gate:size` verde a 2560 B
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — O componente é chamado **uma** vez por muitas mudanças de signal (RF-01)
- [ ] **TT-02** — `dispose` chamado duas vezes não lança (RF-02)
- [ ] **TT-03** — Ordem construir → render → `onMount` (RF-03)
- [ ] **TT-04** — Navegar entre irmãos remonta só a folha; o signal do layout sobrevive (RF-07) — **o teste que define o router**
- [ ] **TT-05** — Guarda `false` com `fallback` ⇒ navega para o `fallback` (RF-09)
- [ ] **TT-06** — Guarda `false` **no próprio** `fallback` ⇒ sem ciclo, ecrã vazio (RF-09, RF-10)
- [ ] **TT-07** — `%E0%A4` no caminho não derruba o router (RF-11)
- [ ] **TT-08** — `loader` que rejeita ⇒ `ctx.data()` indefinido e navegação acontece (R34)
- [ ] **TT-09** — Duas navegações, a primeira mais lenta ⇒ só a segunda monta (RF-12)
- [ ] **TT-10** — Ponto literal numa rota **não** casa qualquer caracter (T-05)
- [ ] **TT-11** — `Outlet` fora de rota não monta (RF-13)
- [ ] **TT-12** — `defineElement` duas vezes não faz nada; atributo no *upgrade* não lança (RF-14)
- [ ] **TT-13** — 🔴 **Teste da ordem loader↔guarda:** afirmar, explicitamente, se o `loader` de uma rota bloqueada corre ou não. Hoje corre (F12)

## Ordem Sugerida

1. **T-01 → T-02 → T-03** — montagem; é o que `ui` e `charts` precisam e não depende do router.
2. **T-04 → T-05 → T-06** — achatamento, padrão e decodificação. **TT-10 antes de T-05.**
3. **T-07** — `buildLevels`. **Parar aqui e obter a decisão sobre F12** antes de fixar a ordem.
4. **T-08 → T-09 → T-10** — identidade, guardas, `fallback`. **TT-04 antes de T-08.**
5. **T-11, T-12** — montagem de nível e `Outlet`. Se a decisão for extrair o tronco comum (F13), fazer agora, não depois.
6. **T-13** — navegação.
7. **T-14, T-15** — elementos personalizados e fecho.

**Bloqueios:** T-07 está bloqueada por uma decisão de produto (F12). T-08 depende de
T-04. T-11/T-12 dependem de T-08.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **Os `loader` correm antes das guardas** (`router.ts:205-226`). Uma rota bloqueada já disparou a sua busca de dados: ruído de rede, efeitos colaterais e um 403 no registo por uma navegação que não aconteceu | Mantém-se a ordem actual (mais rápida no caminho feliz) ou passam as guardas a correr primeiro? |
| 🟡 2 | `mountLevel` e `Outlet` duplicam ~35 linhas (F13) | Extrair agora ou deixar para `/reversa-refactor`? |
| 🟡 3 | Bloqueio sem `fallback` dá ecrã vazio (F14) | Documentar que `fallback` é obrigatório com guardas, ou avisar em runtime? |
