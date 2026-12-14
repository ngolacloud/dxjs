# `charts` — Tarefas de Implementação

> **Unit:** módulo `charts` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/dom`, `@dxjs/component`
- [ ] **`chart.js@^4.6.1`** — a única dependência de execução de terceiros do monorepo
- [ ] `charts.css` ligado: sem `.dx-chart-wrap` com altura **não há gráfico visível** (R181)
- [ ] Nenhum orçamento de tamanho a cumprir (R183)

## Tarefas

- [ ] **T-01** — `buildConfig` cartesiano
  - Origem: `config.ts:60-100`
  - Pronto: um dataset por série; `line` com `borderWidth 2`/`pointRadius 3/5`/`tension 0.25`/`fill false`; `bar` com `borderWidth 0`/`borderRadius 4`/`maxBarThickness 48`
  - Confiança: 🟢

- [ ] **T-02** — `buildConfig` circular
  - Origem: `config.ts:104-113`
  - Pronto: um dataset de `series[0]`, uma cor por fatia, `borderColor` e `borderWidth 2` (R179)
  - Confiança: 🟡 — **F75** avisar quando há mais de uma série · **F76** tirar o `#ffffff` para um *token* · **F80** estado vazio

- [ ] **T-03** — Paleta
  - Origem: `config.ts:64-66`, `:74`, `:81`
  - Pronto: `palette: []` cai no `DX_PALETTE` (R176); `s.color` vence (R177)
  - Confiança: 🟡 — **F74:** dobrar em «Other» ou avisar acima de 6

- [ ] **T-04** — Legenda, escalas e enquadramento
  - Origem: `config.ts:30-32`, `:119-133`
  - Pronto: legenda por `!cartesiano || ≥2 séries` (R178); escalas só no cartesiano (R180); `responsive` + `maintainAspectRatio: false` (R181)
  - Confiança: 🟢

- [ ] **T-05** — Animação
  - Origem: `config.ts` (bloco de opções)
  - Pronto: `animate === false` ⇒ `animation: false`; caso contrário `undefined`
  - Confiança: 🟢

- [ ] **T-06** — `Chart.register` com 13 peças
  - Origem: `chart.ts:38-52`
  - Pronto: só o que os 4 formatos precisam (R170)
  - Confiança: 🟡 — **F73:** corrigir o `sideEffects` do `package.json`, ou mover o registo

- [ ] **T-07** — `mountChart` com raiz própria
  - Origem: `chart.ts:55-82`
  - Pronto: efeito lê o `spec` (valor ou acessor, R172); 1.ª passagem cria, seguintes `update()` (R173); `onCleanup` destrói (R174)
  - Confiança: 🟢 — ⚠️ **sem nenhum teste hoje**
  - 🟡 **F79:** considerar remendar `options` em vez de substituir

- [ ] **T-08** — `chart()` com `data-dxc` e `onMount`
  - Origem: `chart.ts:85-104`
  - Pronto: devolve o `TemplateResult`; procura o canvas no `onMount` (R171)
  - Confiança: 🟡 — **F77:** procurar na raiz do componente, não no `document`, e **registar** quando não encontra · **F78:** medir SSR antes de usar

## Tarefas de Teste

- [ ] **TT-01** — `bar` multi-série ⇒ tipo, rótulos, 2 datasets, cores 0 e 1, `borderRadius 4`, legenda ligada *(existe)*
- [ ] **TT-02** — `line` de série única ⇒ legenda escondida, `borderWidth 2`, `fill false` *(existe)*
- [ ] **TT-03** — `doughnut` ⇒ 1 dataset, cor por fatia, intervalos brancos, `scales === undefined` *(existe)*
- [ ] **TT-04** — `stacked` liga as duas escalas; `palette` é respeitado *(existe)*
- [ ] **TT-05** — `chart()` fora de `mount` ⇒ canvas sem iniciar o Chart.js *(existe)*
- [ ] **TT-06** — 🟡 Sete séries ⇒ nenhuma cor repetida **ou** aviso explícito (F74)
- [ ] **TT-07** — 🟡 `pie` com duas séries ⇒ aviso, não descarte silencioso (F75)
- [ ] **TT-08** — 🟡 `series: []` num circular ⇒ estado vazio distinguível (F80)
- [ ] **TT-09** — 🔴 `mountChart` com um signal ⇒ 1.ª passagem **cria**, 2.ª chama **`update()`** com a mesma instância (R173)
- [ ] **TT-10** — 🔴 Limpeza ⇒ `destroy()` chamado **uma** vez (R174)
- [ ] **TT-11** — 🟡 `chart()` dentro de um *shadow root* ⇒ encontra o canvas, ou **regista** a falha (F77)
- [ ] **TT-12** — 🟡 SSR com dois gráficos e depois hidratação ⇒ os ids casam (F78)
- [ ] **TT-13** — 🟡 Opção escrita na instância viva ⇒ sobrevive a um `update()` (F79)
- [ ] **TT-14** — `palette: []` ⇒ `DX_PALETTE` (R176)
- [ ] **TT-15** — e2e de CSP: o gráfico desenha com `script-src 'self'; style-src 'self'` (a demonstração já existe)

## Ordem Sugerida

1. **T-01 → T-02 → T-03 → T-04 → T-05** — o mapeador puro, que já tem 4 testes.
2. **T-07** com **TT-09 e TT-10 primeiro** — é a única parte com estado e **a única sem
   cobertura**: é por aqui que vale a pena começar qualquer trabalho neste pacote.
3. **T-06** — registo e `sideEffects`.
4. **T-08** com **TT-11 e TT-12** — a ligação ao canvas, e a medição de SSR que falta.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **O laço reactivo do `mountChart` não tem um único teste** — construção, `update()` e `destroy()`. É a única parte com estado do pacote | Cobrir com um duplo de `Chart`? |
| 🟡 2 | **F78 — ids de SSR por medir.** Não há teste de SSR nem de hidratação no pacote | Medir antes de qualquer uso em SSR, ou derivar o id do contexto de hidratação? |
| 🟡 3 | **F73, F74, F75, F76, F77, F79, F80** — `sideEffects` falso, volta da paleta, descarte de séries, branco fixo, busca no `document`, `options` substituído, estado vazio | Quais entram? |
