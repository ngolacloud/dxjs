# ADR 0016 — Um template aninhado compila-se no espaço de nomes do pai

> **Status:** ACEITE · **retroactivo** (a decisão é a correcção `5a9b725`, 2026-11-27)
> **Decide:** em que contexto se compila um template interpolado dentro de outro.
> **Código:** `packages/dom/src/dom.ts`

## 1. Contexto

Um template interpolado sob um pai SVG era compilado **fora de contexto**, num
`<template>` simples. Consequência: `` html`<path …/>` `` produzia um elemento **HTML**
chamado `path`, que não desenha nada.

Todos os `icon()` do `@dxjs/ui` são construídos assim. Na v1.4.0, **todos os ícones do
kit** (incluindo as setas da paginação) saíam vazios. Um ícone vazio parece um ícone
que falta, não um defeito do motor — e foi por isso que chegou a uma release.

## 2. Decisão

Quando um filho é colocado sob um elemento SVG (e **não** sob `<foreignObject>`), o
seu template é compilado dentro de um invólucro `<svg>`, e os filhos do invólucro são
o conteúdo. A cache continua a ser **por *call-site***, como no caminho HTML.

A regra vale para os três casos: filhos reactivos, templates aninhados e linhas de
`list()` com chave — todos **seguem o pai**.

Mesmos literais estáticos, **nunca dados**: o portão `no-eval` e a história da CSP
ficam inalterados (ADR 0003).

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Marcar o template como SVG na chamada** (`svg\`…\``) | Põe o contexto a cargo de quem chama, num sítio onde ele já é conhecido pela estrutura. |
| **`createElementNS` em vez de `<template>`** | Deita fora a compilação por template e a cache por *call-site*. |
| **Detectar nomes de etiqueta SVG** (`path`, `circle`…) | Os nomes colidem (`<a>`, `<title>`, `<script>`, `<style>`) e dados nunca decidem estrutura. |

## 4. Consequências

**Positivas** 🟢
- Os `icon()` do `@dxjs/ui` voltam a desenhar; a paginação volta a ter setas.
- O contexto é herdado por estrutura, que é onde a informação está.

**Negativas** 🟢
- Custou 3072 → 3200 B gzip no `@dxjs/dom` (medido: 3114 B) — ADR 0005.
- Uma lacuna conhecida fica de fora: **JSX dentro de `<svg>` continua a sair no espaço de nomes XHTML**. Medido a 2026-12-13: `<svg><path/></svg>` por JSX dá `namespaceURI` xhtml (contra `…/2000/svg` no caminho `` html`` ``) e o atributo sai `viewbox`; o mesmo acontece a JSX dentro de um `<svg>` de `` html`` `` (`dom.ts:199` deita fora a marca). 🔴 **Por decidir pelo dono.**

## 5. Prova

`5a9b725` (mensagem com o defeito, a causa e o novo orçamento) · sondas do cap. 15 (`jsx`) de `code-analysis.md`, que medem a lacuna que fica.

## 6. Confiança

🟢 CONFIRMADO quanto à decisão e à lacuna que permanece.
