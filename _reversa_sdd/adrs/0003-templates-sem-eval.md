# ADR 0003 — `html``` compila sem `eval`, e um portão de CI garante-o

> **Status:** ACEITE · **retroactivo** (reconstruído a 2026-12-14)
> **Decide:** como é que um literal com etiqueta vira DOM.
> **Código:** `packages/dom/src/dom.ts` · `scripts/no-eval-gate.mjs` · **Contexto:** `DESIGN.md` §5, §10

## 1. Contexto

Uma biblioteca de templates tem duas formas óbvias de ser rápida: compilar o template
para uma função (`new Function`) ou interpretá-lo. A primeira é mais rápida e **mata
a CSP estrita**: exige `unsafe-eval`. Numa consola de operações — o caso de uso
declarado do dxjs — a CSP estrita não é um extra, é o requisito.

## 2. Decisão

1. O template é compilado **uma vez por *call-site*** para um `<template>` do DOM, e
   clonado a cada instância. Em passo nenhum se compõe código a partir de dados.
2. As **partes estáticas vêm sempre de literais do código-fonte**; os dados só entram
   pelos buracos (R23) — é a invariante de proveniência (§4.3 do `domain.md`).
3. A proibição é verificada por um **portão de CI**, `npm run gate:no-eval`, que corre
   antes dos testes na cadeia `check` (`gate:no-eval && gate:jsx-types && test && gate:size`).

A mesma regra vale fora do `@dxjs/dom`: o `@dxjs/ui` interpola rótulos por
substituição de `{name}`, nunca por compilação (R12).

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **`new Function` / `eval` para compilar o template** | Exige `unsafe-eval` na CSP. Elimina o diferenciador do produto. |
| **Compilação num passo de build** (plugin, macro) | Amarra os consumidores a um *bundler*. O dxjs quer arrancar sem build (ver `docs/transport.html`, import map e instalação pela release). |
| **Documentar a proibição sem portão** | Uma regra sem portão é uma intenção. O repositório tem cinco portões e nenhum é opcional. |

## 4. Consequências

**Positivas** 🟢
- CSP `script-src 'self'` sem `unsafe-eval` nem `unsafe-inline` — provado por testes em `e2e/csp/` com Chromium real.
- A cache por *call-site* dá o desempenho que a compilação daria, sem o custo de segurança.

**Negativas** 🟢
- Estrutura **não** pode vir de dados: nenhum caminho aceita «HTML de template» vindo da rede. Quem precisa disso tem de usar `unsafeHTML` — e a hidratação recusa-o (M2).
- A cache por *call-site* tem de ser sensível ao contexto: foi essa a origem do defeito de SVG corrigido no ADR 0016.
- Cada endurecimento paga em bytes, e o orçamento torna-o visível (ADR 0005).

## 5. Prova

`npm run gate:no-eval` · `e2e/csp/csp.test.mjs` (Chromium e canal `chrome`) · cap. 3 de `code-analysis.md` (R23–R30).

## 6. Confiança

🟢 CONFIRMADO. 🟡 INFERIDO só quanto às alternativas.
