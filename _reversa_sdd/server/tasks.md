# `server` — Tarefas de Implementação

> **Unit:** módulo `server` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` (signals, posse) e `@dxjs/dom` (`TemplateResult`, `escape`, `sanitizeUrl`)
- [ ] Runtime com `ReadableStream`, `TextEncoder`, `AbortSignal` — Node ≥ 22 ou edge
- [ ] Tecto de tamanho: **3584 B gzip** (`scripts/size.mjs:19-27`)
- [ ] Decidir, **antes de T-14**, as três lacunas 🔴 (F20, F21, F23)

## Tarefas

- [ ] **T-01** — `scanContexts` com três contextos: atributo, filho, **rawtext**
  - Origem: `render.ts:27-66, 38-43`
  - Pronto: segue o nome da etiqueta depois de `<`; só sai de `rawtext` com a etiqueta de fecho; sem distinguir maiúsculas
  - Confiança: 🟢

- [ ] **T-02** — Recusar interpolação em `rawtext`
  - Origem: `render.ts:21-26, 181-183`
  - Pronto: `<script>${x}</script>` é **recusado**, não escapado (L1)
  - Confiança: 🟢
  - 📝 A razão fica no código: dentro de texto cru as entidades HTML **não** são descodificadas

- [ ] **T-03** — `appendAttr` por reescrita de cauda
  - Origem: `render.ts:127-163` (fluxograma no `design.md`)
  - Pronto: regex `/([.@?]?[A-Za-z_][\w:-]*)=("?)$/` sobre o fim do emitido
  - Confiança: 🟢

- [ ] **T-04** — Cortar `@event` e `ref` **antes de desembrulhar o valor**
  - Origem: `render.ts:140-144` · [ADR 0009](../adrs/0009-eventos-e-refs-sao-exclusivos-do-cliente.md)
  - Pronto: `renderToString` de `<button @click=${buy}>` **não** chama `buy()`
  - Confiança: 🟢
  - ⚠️ A ordem é tudo: nome primeiro, valor depois

- [ ] **T-05** — Cortar propriedades de HTML cru **por inteiro**
  - Origem: `render.ts:147-152`
  - Pronto: nem o valor nem um atributo inerte são emitidos (M2) — um atributo inerte reintroduziria o desacordo SSR↔hidratação
  - Confiança: 🟢

- [ ] **T-06** — Guardas restantes: `on*` sem `@`, URL saneado antes de escapado, booleanos
  - Origem: `render.ts:154-162`
  - Pronto: `null`/`false` omitem; `true` dá só o nome; `href`/`src`/`action` passam por `sanitizeUrl` **antes** do `escape` (M1, H1)
  - Confiança: 🟢

- [ ] **T-07** — Emitir marcadores de hidratação com `hydratable: true`
  - Origem: `render.ts:168-169, 186, 189`
  - Pronto: `<!--dx:i-->…<!--/dx:i-->` e `data-dxh-i`
  - Confiança: 🟢
  - 🔴 **Decidir:** hoje o `data-dxh-i` é emitido **mesmo quando o valor foi descartado** — é a raiz de F21/F22/F23

- [ ] **T-08** — `renderToString` e `renderToStringAsync`
  - Origem: `render.ts` (tabela das seis entradas)
  - Pronto: o síncrono mostra o *fallback*; o assíncrono aguarda cada `load()`
  - Confiança: 🟢

- [ ] **T-09** — `streamView`: buffer descarregado **só** em posições de filho
  - Origem: `render.ts:197-208, 317-337`
  - Pronto: um atributo **edita** o buffer ainda não emitido; uma ligação de atributo **nunca** atravessa um pedaço
  - Confiança: 🟢
  - ⚠️ É o que dispensa script inline e mantém a CSP estrita

- [ ] **T-10** — `loadBounded` com timeout, sinal e `settle`
  - Origem: `render.ts:234-267`
  - Pronto: timeout 30 000 ms; sinal já abortado **rejeita sem invocar `load()`**; o `settle` limpa timer **e** *listener*, sempre (M11, R64)
  - Confiança: 🟢

- [ ] **T-11** — Semântica `guarded`
  - Origem: `render.ts:269-284`
  - Pronto: com `errorBoundary` acima ⇒ re-lança; sem fronteira ⇒ *fallback* próprio no lugar (R65)
  - Confiança: 🟢

- [ ] **T-12** — Fronteira de erro com acumulação em buffer
  - Origem: `render.ts:94-103, 288-298`
  - Pronto: emissão **atómica**, «never a half-written child»; o *fallback* da fronteira é **função** do erro, o do Suspense é valor (R66)
  - Confiança: 🟢

- [ ] **T-13** — `oooChunks`: shell com `<dxs-slot>`, piscina de 8, `<template data-dxs-content=N>`
  - Origem: `render.ts:433-473` (fluxograma no `design.md`)
  - Pronto: o shell inteiro sai **antes** de qualquer `load()` resolver; `Promise.race` sobre a piscina; o `ref` auto-referenciado permite remover a própria promessa; Suspense aninhado volta a `waiting`
  - Confiança: 🟢

- [ ] **T-14** — Cliente de troca (`stream-client.ts`)
  - Origem: `stream-client.ts:1-11, 22-31, 55-66`
  - Pronto: `querySelector` + `replaceChildren` + `MutationObserver`, **sem script inline**; empacotado pelo consumidor, de mesma origem (R67)
  - Confiança: 🟢
  - 🔴 **Decidir F20 primeiro:** hoje o `<template>` é removido **mesmo quando o slot não é encontrado**, e o valor devolvido é ignorado ⇒ **perda silenciosa de conteúdo**

- [ ] **T-15** — `planParts` alinhando índices, com o `rawtext` como posição de filho
  - Origem: `render.ts:503-516`
  - Pronto: a hidratação não acha marcador nessas posições e **não liga nada** (R70)
  - Confiança: 🟢

- [ ] **T-16** — `hydrate`: `collectComments` + ligação por parte
  - Origem: `hydrate.ts:108-250`
  - Pronto: atributo ⇒ `[data-dxh-i]`, remover o marcador, ligar; filho ⇒ par `dx:i`/`/dx:i`; **marcador em falta ⇒ não liga nada**
  - Confiança: 🟢

- [ ] **T-17** — Adopção gerida dos filhos
  - Origem: `hydrate.ts:14-23, 118-155`
  - Pronto: estático mantém o HTML do servidor; função materializa fresco na primeira corrida; `list()` apaga o conteúdo do servidor **uma vez** e reconcilia por chave (R69)
  - Confiança: 🟢

- [ ] **T-18** — 🔴 Ramo de `ref` no `attachAttr`
  - Origem: `hydrate.ts:55-91`
  - Pronto: um `ref=${fn}` **dispara** depois do SSR e **não** fica como atributo `ref="(el) => …"` (F23)
  - Confiança: 🔴 — **depende de decisão**

- [ ] **T-19** — Preservar a marcação estática fora de intervalos geridos
  - Origem: `hydrate.ts:11-13`
  - Pronto: o `<ul>` pai de uma lista reactiva continua **o mesmo nó** (R61)
  - Confiança: 🟢

- [ ] **T-20** — Fechar superfície e portão de tamanho
  - Origem: `index.ts` · `scripts/size.mjs:19-27`
  - Pronto: `gate:size` verde a 3584 B, com o comentário de razão se o tecto subir
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — `<script>${x}</script>` é recusado (RF-04)
- [ ] **TT-02** — `renderToString` de `@click=${buy}` **não** chama `buy()` — nos **três** renderizadores (RF-05) — *o teste de regressão do `99e7d76`*
- [ ] **TT-03** — `.innerHTML` não emite nem valor nem atributo inerte (R57)
- [ ] **TT-04** — `href=${() => "javascript:…"}` sai vazio no servidor (R58)
- [ ] **TT-05** — Atributo `null`/`false` omitido; `true` só o nome
- [ ] **TT-06** — Uma ligação de atributo **nunca** atravessa a fronteira de um pedaço (RF-07)
- [ ] **TT-07** — `load()` que nunca resolve ⇒ degrada aos 30 s e o resto do documento sai (RF-08)
- [ ] **TT-08** — Sinal já abortado ⇒ rejeita **sem** invocar `load()` e sem `unhandledRejection` (RF-09)
- [ ] **TT-09** — Suspense que rejeita **com** fronteira acima ⇒ *fallback* da fronteira, atómico (RF-10, RF-11)
- [ ] **TT-10** — Suspense que rejeita **sem** fronteira ⇒ *fallback* próprio e documento continua
- [ ] **TT-11** — `renderToStreamOOO`: o shell sai antes de qualquer resolução; conteúdo chega em `<template data-dxs-content=N>` (RF-12)
- [ ] **TT-12** — Suspense aninhado no conteúdo OOO volta para a fila (RF-13)
- [ ] **TT-13** — Fronteira OOO expirada ⇒ o slot fica com o *fallback* do shell (R68)
- [ ] **TT-14** — Hidratação: `<ul>` pai continua o mesmo nó; linhas reconciliam por chave (RF-16, R61)
- [ ] **TT-15** — Marcador em falta ⇒ nada ligado, sem excepção (RF-15)
- [ ] **TT-16** — 🔴 `ref=${fn}` depois do SSR: afirmar se dispara (F23)
- [ ] **TT-17** — 🔴 `class="a ${b}"` no servidor: afirmar o comportamento face ao cliente (F21)
- [ ] **TT-18** — 🔴 `swapStreamTemplate` sem o slot no documento: afirmar se o conteúdo se perde (F20)
- [ ] **TT-19** — CSP estrita em Chromium, nos dois caminhos de streaming (`e2e/csp/`)

## Ordem Sugerida

1. **T-01 → T-02 → T-03 → T-04 → T-05 → T-06** — o renderizador de atributos **com as guardas desde o início**. **TT-02 antes de T-04**: é o teste que apanha a ordem errada.
2. **T-08** — as duas entradas de string, para ter algo testável cedo.
3. **T-09** — o buffer. **TT-06 antes**: a propriedade é fácil de perder numa refactorização.
4. **T-10 → T-11 → T-12** — limites e degradação. Esta é a tríade do M11.
5. **T-13 → T-14** — fora de ordem. **Parar antes de T-14 e decidir F20.**
6. **T-15 → T-16 → T-17 → T-19** — hidratação. **TT-14 antes de T-17.**
7. **T-07 e T-18** — os marcadores e o ramo de `ref`, depois das decisões 🔴.
8. **T-20** — fecho.

**Bloqueios:** T-07 e T-18 dependem das decisões F21/F23. T-14 depende de F20. T-16
depende de T-07 e T-15 (os marcadores têm de existir antes de se procurarem).

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F23 — `ref` depois do SSR nunca dispara** e o elemento fica com `ref="(el) => …"` no DOM. O mesmo template funciona em CSR puro | Acrescentar o ramo de `ref` na hidratação, ou declarar que `ref` não é suportado em páginas hidratadas? |
| 🔴 2 | **F21 — interpolação parcial de atributo:** o cliente lança, o servidor descarta em silêncio | Fazer o servidor lançar também (simetria), ou documentar a divergência? |
| 🔴 3 | **F20 — o cliente de streaming apaga o `<template>` mesmo sem achar o slot** e ignora o `false` devolvido ⇒ perda silenciosa | Guardar para nova tentativa, registar, ou aceitar a perda? |
| 🟡 4 | **F22** — `setAttribute("")` lança dentro de um efeito; **F24** — dois varrimentos a manter em paralelo; **F25** — `collectComments` O(n×m) | Agendar como melhorias; nenhuma exige decisão de produto |
