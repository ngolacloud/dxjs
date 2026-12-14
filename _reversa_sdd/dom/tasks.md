# `dom` — Tarefas de Implementação

> **Unit:** módulo `dom` · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Pré-requisitos

- [ ] `@dxjs/core` implementado, em especial `createRoot` com `Listener = null` (T-12 do `core`)
- [ ] Node ≥ 22 e `happy-dom` (ou browser real) para os testes
- [ ] Portão `gate:no-eval` activo
- [ ] Tecto de tamanho: **3200 B gzip** (`scripts/size.mjs:14-16`)

## Tarefas

- [ ] **T-01** — Implementar `scanContexts`: decidir por varrimento se cada interpolação cai em atributo ou texto
  - Origem: `packages/dom/src/dom.ts:78-100`
  - Pronto: marcador `__dxm_attr__` em atributo, `<!--dxm-->` em texto; estados dentro/fora de tag e dentro de aspas
  - Confiança: 🟢

- [ ] **T-02** — Compilar o template para um `<template>` e guardar em `WeakMap` por *call-site*
  - Origem: `dom.ts:66-124`
  - Pronto: duas instâncias do mesmo literal partilham o `<template>`; a entrada morre com o código
  - Confiança: 🟢

- [ ] **T-03** — Criar a **segunda** cache, para literais sob pai SVG, com invólucro `<svg>`
  - Origem: `dom.ts:66-124, 72-76`
  - Pronto: `` html`<path/>` `` sob `<svg>` nasce em `…/2000/svg`; sob `<foreignObject>` volta a HTML
  - Confiança: 🟢
  - ⚠️ Sem isto, **todos** os `icon()` do `@dxjs/ui` desenham vazio (foi a v1.4.0)

- [ ] **T-04** — Implementar o binding de texto
  - Origem: `dom.ts` (sink `textContent`/`createTextNode`)
  - Pronto: função actualiza, valor fica fixo; escape intrínseco
  - Confiança: 🟢

- [ ] **T-05** — Implementar `bindAttr`, **decidindo pelo nome antes de tocar no valor**
  - Origem: `dom.ts:140-193`
  - Pronto: `attr`, `.prop`, `?attr`, `@event`, `ref` resolvidos pelo prefixo; `ref` dispara **uma vez** (F11)
  - Confiança: 🟢

- [ ] **T-06** — Recusar HTML cru por `.prop`
  - Origem: `dom.ts:158-167`, `escape.ts:44-52`
  - Pronto: `innerHTML`, `outerHTML`, `srcdoc` ignorados **em silêncio** (R23, achado M2)
  - Confiança: 🟢

- [ ] **T-07** — Recusar `on*` sem `@` e remover o atributo
  - Origem: `dom.ts:177-182, 221-226`
  - Pronto: vale nos dois caminhos; em JSX apanha o `onclick` minúsculo vindo de um *spread* (R24, achado M1)
  - Confiança: 🟢

- [ ] **T-08** — Implementar `sanitizeUrl` e aplicá-lo a `href`/`src`/`action`
  - Origem: `escape.ts:22-61`, `dom.ts:184-193, 253-262`
  - Pronto: remove U+0000–U+0020 antes de testar o esquema; `javascript:`/`vbscript:` → `""`; `data:` só `image|audio|video|font` (R25, achado H1)
  - Confiança: 🟢
  - ⚠️ **Não «simplificar» a assimetria `probe` vs `value.trim()`** sem teste: ela falha **fechada** (F10)

- [ ] **T-09** — Lançar quando a interpolação não é o atributo inteiro
  - Origem: `dom.ts:443-447`
  - Pronto: mensagem exacta `"dxjs: an interpolation must be the entire attribute value"` (R26)
  - Confiança: 🟢

- [ ] **T-10** — Implementar a âncora como autoridade de posição
  - Origem: `dom.ts:336-341`
  - Pronto: `into()` lê `anchor.parentNode` **a cada operação**; um binding movido do fragmento para o host insere no sítio certo
  - Confiança: 🟢

- [ ] **T-11** — Implementar a `list()` não-keyed
  - Origem: `dom.ts:366-425`
  - Pronto: substituição directa, sem reaproveitamento por identidade
  - Confiança: 🟢

- [ ] **T-12** — Implementar a reconciliação com chave: `Map<K, Instance>`, remoção e reordenação
  - Origem: `dom.ts:366-425` (fluxograma no `design.md`)
  - Pronto: linhas mantidas conservam a identidade dos nós; as que saem são `dispose` + `removeChild`; a ordem final sai por `insertBefore(n, anchor)`
  - Confiança: 🟢

- [ ] **T-13** — Construir cada linha num `createRoot` próprio e **sem rastreio**
  - Origem: `dom.ts:366-425` · [ADR 0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md)
  - Pronto: as ligações da linha mantida sobrevivem à primeira mudança da lista; ler um signal ao construir uma linha **não** re-corre a lista
  - Confiança: 🟢
  - ⚠️ É **a** tarefa crítica deste módulo: os `@event` continuam a funcionar sem ela, o que esconde o defeito

- [ ] **T-14** — Descartar a lista: derrubar todas as linhas, **incluindo as acrescentadas depois da montagem**
  - Origem: commit `32869a8`
  - Pronto: nenhuma linha fica viva após o descarte do binding de topo
  - Confiança: 🟢

- [ ] **T-15** — Implementar as formas assíncronas, aceites **estruturalmente**
  - Origem: `packages/dom/src/async.ts:6-8, 38-60`
  - Pronto: aceita `{pending, data, error}` **e** acessor chamável com `.loading`/`.isLoading`, sem importar `transport`/`query`/`stream` (R29)
  - Confiança: 🟢

- [ ] **T-16** — Implementar `keepPrevious` e a regra do «pendente»
  - Origem: `async.ts:16-18, 33-37`
  - Pronto: nova busca sobre dados existentes **não** é pendente (R30)
  - Confiança: 🟢

- [ ] **T-17** — Implementar `escape`, fora do caminho vivo
  - Origem: `escape.ts:1-6`
  - Pronto: usado pelo SSR e por quem construa fragmentos à mão; o renderizador vivo não depende dele (R27)
  - Confiança: 🟢

- [ ] **T-18** — Fechar a superfície e passar os portões
  - Origem: `packages/dom/src/index.ts` · `scripts/size.mjs:14-16`
  - Pronto: `gate:no-eval` e `gate:size` verdes (tecto 3200 B)
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — Texto reactivo actualiza; valor nu fica fixo (RF-03)
- [ ] **TT-02** — `javascript:`, `vbscript:` e `java\tscript:` ficam em `""`; `data:image/png` passa (RF-06)
- [ ] **TT-03** — `.innerHTML` por `.prop` é ignorado em silêncio (RF-04)
- [ ] **TT-04** — `onclick=` sem `@` é removido, nos dois caminhos (RF-05)
- [ ] **TT-05** — `class="a ${b}"` lança a mensagem exacta (RF-07)
- [ ] **TT-06** — **Linhas mantidas continuam vivas** após adicionar, remover e reordenar — texto **e** atributos (RF-09)
- [ ] **TT-07** — Linha removida é disposta e nunca mais actualizada
- [ ] **TT-08** — Descartar a lista derruba todas as linhas, incluindo as pós-montagem
- [ ] **TT-09** — Listas aninhadas e lista dentro de slot reactivo
- [ ] **TT-10** — Caminho JSX e caminho não-keyed, com as mesmas garantias
- [ ] **TT-11** — Lista **hidratada** mantém as garantias
- [ ] **TT-12** — `` html`<path/>` `` sob `<svg>` nasce em SVG; sob `<foreignObject>` nasce em HTML (RF-12)
- [ ] **TT-13** — Ler um signal ao construir uma linha não re-corre a lista inteira (RF-10)
- [ ] **TT-14** — Binding movido do fragmento para o host insere na posição certa (RF-11)
- [ ] **TT-15** — As duas formas assíncronas são aceites sem importar outros pacotes (RF-13)
- [ ] **TT-16** — CSP estrita em browser real: nenhum `eval`, nenhum `on*` inline (`e2e/csp/`)

## Ordem Sugerida

1. **T-01 → T-02** — varrimento e compilação: tudo o resto depende da forma do `<template>`.
2. **T-04 → T-05** — os *sinks*, com a ordem «nome antes do valor» desde o início.
3. **T-06, T-07, T-08, T-09** — as quatro recusas. Escrever **TT-02 primeiro**: é a que protege contra XSS.
4. **T-10** — a âncora, antes de qualquer trabalho de lista.
5. **T-11 → T-12 → T-13 → T-14** — a lista, por esta ordem. **TT-06 antes de T-13**: é o teste que distingue a implementação certa da que parece funcionar.
6. **T-03** — o namespace SVG. Sai aqui porque toca na cache (T-02) e nas linhas (T-12).
7. **T-15, T-16, T-17** — assíncrono e `escape`, independentes.
8. **T-18** — fecho e portões.

**Bloqueios:** T-13 depende do `createRoot` do `core`. T-03 depende de T-02 **e** de
T-12 (as linhas também seguem o pai). T-18 só fecha no fim.

## Lacunas Pendentes (🔴)

| # | Lacuna | Decisão de quem |
|---|---|---|
| 🔴 1 | **JSX dentro de `<svg>` sai no espaço XHTML** e o atributo sai `viewbox`; `dom.ts:199` deita fora a marca. Medido a 2026-12-13 | Dono do produto |
| 🔴 2 | **Linha JSX dentro de `list()`** lança `TypeError: Cannot read properties of undefined (reading 'length')`. Medido | Dono do produto |
| 🟡 3 | A assimetria de açúcar entre JSX e `html` (F9) e o `ref` não reactivo (F11) estão só em comentário — deviam estar na documentação pública | Engenharia |
