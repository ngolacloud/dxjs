# ADR 0005 — O tamanho de cada pacote é contrato, verificado por portão

> **Status:** ACEITE · **retroactivo** (reconstruído a 2026-12-14)
> **Decide:** como é que o projecto impede o crescimento silencioso do *bundle*.
> **Código:** `scripts/size.mjs` · **Contexto:** `DESIGN.md` §9

## 1. Contexto

Um framework que se vende por ser pequeno perde essa propriedade uma linha de cada
vez, e ninguém dá por isso: cada funcionalidade parece barata. A alternativa a medir
é acreditar.

## 2. Decisão

Cada pacote publicado tem um **tecto em bytes gzip**, declarado em
`scripts/size.mjs:12-44` e verificado por `npm run gate:size`, o último passo do
`npm run check`.

| Pacote | Tecto (B gzip) | Pacote | Tecto |
|---|---|---|---|
| `@dxjs/core` | 2048 | `@dxjs/transport` | 5120 |
| `@dxjs/dom` | 3200 | `@dxjs/canvas` | 3072 |
| `@dxjs/jsx` | 1024 | `@dxjs/edge` | 3072 |
| `@dxjs/component` | 2560 | `@dxjs/ui` | 34816 |
| `@dxjs/server` | 3584 | `@dxjs/query` · `@dxjs/forms` · `@dxjs/openapi` · `@dxjs/soap` · `@dxjs/seiva` | 2048 cada |
| `@dxjs/proto` | 1536 | | |

**Subir um tecto é um acto deliberado e documentado no próprio ficheiro**: cada
aumento leva um comentário com o valor antigo, a razão e o custo medido. Exemplos
lidos no código:

- `@dxjs/dom` 3072 → 3200: templates aninhados em `<svg>` (+~130 B) «without which `@dxjs/ui`'s `icon()` draws nothing».
- `@dxjs/server` 3072 → 3200 (H1/M1/M2, ~40 B) → 3456 (M11, ~270 B) → 3584 (L1, ~55 B), todas com a nota «deliberately not obfuscated».

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Medir o monólito, não o pacote** | Esconde qual o pacote que engordou e penaliza quem só importa um. |
| **Relatório informativo, sem falhar o CI** | Um aviso que não trava não trava nada. |
| **Ofuscar/minificar mais para caber** | Rejeitado por escrito, três vezes: «deliberately not obfuscated». Caber por ofuscação é esconder o custo, não pagá-lo. |
| **Sem tecto para o `@dxjs/ui`** | Teria sido defensável (é um kit, não o motor). Optou-se por 34816 B com a nota de que é *tree-shakeable* (`sideEffects: false`). |

## 4. Consequências

**Positivas** 🟢
- O custo de cada endurecimento de segurança é visível no *diff* e no histórico.
- Força a justificar funcionalidade em bytes, que é a moeda do consumidor.

**Negativas** 🟢
- Cada correcção que paga bytes exige tocar no `size.mjs` no mesmo commit — um passo a mais que, se esquecido, pinta o CI de vermelho por uma razão certa mas confusa.
- O tecto do `@dxjs/ui` (34816 B) é uma ordem de grandeza acima dos outros: o portão protege o motor, e o kit vive noutro regime.

## 5. Prova

`npm run gate:size` · os quatro comentários de aumento no `scripts/size.mjs` · commit `5a9b725` (que anuncia «3072 to 3200 B gzip (now 3114 B)»).

## 6. Confiança

🟢 CONFIRMADO.
