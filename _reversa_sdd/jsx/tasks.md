# `jsx` — Tarefas de Implementação

> **Unit:** módulo `jsx` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/dom`
- [ ] `"jsx": "react-jsx"` + `"jsxImportSource": "@dxjs/jsx"` no `tsconfig` do consumidor (R184)
- [ ] esbuild (ou outro transformador) para a sintaxe: **o Node apaga tipos mas não transforma JSX**
- [ ] 🔴 **Decidir F81 e F82 antes de recomendar JSX para ícones ou listas**

## Tarefas

- [ ] **T-01** — `jsx`, `jsxs`, `jsxDEV`
  - Origem: `jsx-runtime.ts:21-25`, `jsx-dev-runtime.ts:11-13`
  - Pronto: `jsxs` é alias (R185); `jsxDEV` descarta os argumentos de dev
  - Confiança: 🟢

- [ ] **T-02** — `Fragment`
  - Origem: `dom.ts:46`, `:293`
  - Pronto: símbolo partilhado, filhos sem invólucro (R188)
  - Confiança: 🟢

- [ ] **T-03** — Componente a correr uma vez
  - Origem: `jsx-runtime.ts:161-164`, `dom.ts:294-295`
  - Pronto: dentro do *owner* activo (R187)
  - Confiança: 🟢

- [ ] **T-04** — Superfície de tipos dos 38 elementos
  - Origem: `jsx-runtime.ts:48-74`, `:174-223`
  - Pronto: 9 próprios, 29 comuns, `aria-*`/`data-*` livres (R195)
  - Confiança: 🟡 — **F84** apanhar etiqueta inexistente · **F85** abrir props de *web components*

- [ ] **T-05** — Manipuladores de eventos tipados
  - Origem: `jsx-runtime.ts:48-68`
  - Pronto: os 19 passam; `onclick` minúsculo recusado no runtime (R189)
  - Confiança: 🟡 — **F86:** acrescentar `onDrop`/`onWheel`/`onPaste`, ou abrir a forma `on${Capitalize<string>}`

- [ ] **T-06** — `style`
  - Origem: `dom.ts:240-246`, `jsx-runtime.ts:93`
  - Pronto: objecto **e** acessor, ambos reactivos e ambos tipados
  - Confiança: 🟡 — **corrige F83** nos dois sentidos

- [ ] **T-07** — SVG no caminho JSX
  - Origem: `dom.ts:297` vs `:108-125`; `dom.ts:199`
  - Pronto: `createElementNS` quando a etiqueta é SVG **ou** a flag `svg` chega do pai; o ramo `isElement` do `renderOne` **propaga** a flag; os tipos aceitam `d`, `viewBox`, `cx`/`cy`/`r`
  - Confiança: 🔴 — **corrige F81**; é o mesmo tema do ADR 0016, no outro caminho

- [ ] **T-08** — Linhas de `list()` escritas em JSX
  - Origem: `dom.ts:386`, `:459`, `:320-324`
  - Pronto: o `instantiate` aceita um descritor, ou `list()` recusa-o **nos tipos e com mensagem**
  - Confiança: 🔴 — **corrige F82**

- [ ] **T-09** — Portão de tipos
  - Origem: `test/types/ok.tsx`, `invalid.tsx`
  - Pronto: `ok.tsx` limpo; `invalid.tsx` falha nas 5 linhas marcadas (R194)
  - Confiança: 🟢 — acrescentar asserções para F84, F85, F86 e SVG

- [ ] **T-10** — Pôr a prova de ponta a ponta no `check`
  - Origem: `package.json:17`, `:25`, `:28`
  - Pronto: `test:jsx` (esbuild → happy-dom) corre no `npm run check`
  - Confiança: 🟡 — **corrige F87**; aplica-se também a `test:csp`, `test:hmr` e `typecheck:consumer`

## Tarefas de Teste

- [ ] **TT-01** — Atributo + filho de texto *(existe)*
- [ ] **TT-02** — Filho reactivo com a identidade do irmão preservada *(existe)*
- [ ] **TT-03** — Atributo reactivo *(existe)*
- [ ] **TT-04** — `onClick` sem atributo em linha *(existe)*
- [ ] **TT-05** — Componente a correr uma vez *(existe)*
- [ ] **TT-06** — `Fragment` sem invólucro *(existe)*
- [ ] **TT-07** — Lista chaveada com identidade preservada na reordenação *(existe, com linhas `html`)*
- [ ] **TT-08** — Interligação JSX ↔ `html` nos dois sentidos *(existe)*
- [ ] **TT-09** — `value` como propriedade viva *(existe)*
- [ ] **TT-10** — Disposer remove nós e ouvintes *(existe)*
- [ ] **TT-11** — 🔴 `<svg><path d="…"/></svg>` ⇒ `namespaceURI` `…/2000/svg` e `viewBox` preservado (F81)
- [ ] **TT-12** — 🔴 Descritor JSX **dentro** de um `<svg>` de `html\`…\`` ⇒ também em SVG (F81)
- [ ] **TT-13** — 🔴 Linha de `list()` em JSX ⇒ rende, **ou** erro claro em vez de `TypeError` (F82)
- [ ] **TT-14** — 🟡 `style` objecto com um signal ⇒ o atributo acompanha (F83)
- [ ] **TT-15** — 🟡 `style={() => "color:red"}` ⇒ compila **e** reage (F83)
- [ ] **TT-16** — 🟡 `<dvi />` ⇒ erro de tipos (F84)
- [ ] **TT-17** — 🟡 `<my-widget value="x" />` ⇒ compila (F85)
- [ ] **TT-18** — 🟡 `onDrop`, `onWheel`, `onPaste` ⇒ compilam (F86)
- [ ] **TT-19** — `key={7}` ⇒ não aparece no HTML e nada falha (R186)
- [ ] **TT-20** — `ref` ⇒ chamado **uma** vez com o elemento real (R192)
- [ ] **TT-21** — `className` ⇒ sai como `class` (R190)
- [ ] **TT-22** — `onclick` minúsculo por *spread* ⇒ nem evento nem atributo (R189)
- [ ] **TT-23** — `href={() => "javascript:…"}` ⇒ saneado (R191)

## Ordem Sugerida

1. **T-07** com **TT-11 e TT-12 primeiro** — SVG é o 🔴 mais visível, e o ADR 0016 já
   resolveu o mesmo tema no caminho `html`.
2. **T-08** com **TT-13** — a lista chaveada: sem ela, JSX não é uma linguagem completa aqui.
3. **T-06** com **TT-14 e TT-15** — `style` nos dois sentidos.
4. **T-04 → T-05 → T-09** com **TT-16…TT-18** — fechar os buracos de tipos.
5. **T-10** — pôr o e2e no `check`, para as correcções não voltarem a sair sem aviso.
6. **TT-19…TT-23** — cobrir a superfície que o F88 aponta como descoberta.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F81 — SVG inexistente em JSX** (medido: xhtml nos dois elementos, `viewbox` minúsculo, e a flag `svg` perdida no `renderOne`). `IntrinsicElements` já lista `svg` e `path`, o que convida ao erro | Levar o tratamento do ADR 0016 ao caminho JSX, ou tirar `svg`/`path` dos tipos? |
| 🔴 2 | **F82 — linha JSX em `list()` lança `TypeError`** (medido). Quem autora só em JSX não escreve uma lista chaveada | Aceitar descritores no `instantiate`, ou fechar o caminho com uma mensagem clara? |
| 🟡 3 | **F83, F84, F85, F86** — `style`, etiqueta errada, *web components*, eventos em falta | Quais entram? |
| 🟡 4 | **F87 — a prova de ponta a ponta está fora do `check`**, tal como `test:csp`, `test:hmr` e `typecheck:consumer` | Juntá-las ao `check`, ou ao menos ao CI? |
