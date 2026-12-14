# ADR 0014 — O contraste do tema mede-se a partir do CSS, por teste

> **Status:** ACEITE · **retroactivo** (a decisão é a correcção `6fad4fb`, 2026-12-08)
> **Decide:** como é que o `@dxjs/ui` garante WCAG AA.
> **Código:** `packages/ui/src/ui.css` · `packages/ui/test/contrast.test.ts`

## 1. Contexto

O tema claro do kit tinha pares de cores abaixo do mínimo WCAG AA, medidos: selos de
estado a 3,1–4,4:1 (mínimo 4,5), `--dx-mut` a 4,34:1, *placeholder* a **2,56:1**. No
tema escuro o *placeholder* estava a 2,34:1. Nada disto aparece numa revisão de código:
são dois *tokens* que ninguém compara.

## 2. Decisão

1. Um teste (`packages/ui/test/contrast.test.ts`) **lê as cores do próprio `ui.css`** e
   calcula o rácio de cada par. Falha sem a correcção.
2. As cores de estado do tema claro passam aos tons 700: selos a 4,8–5,9:1 sobre o tom
   fraco, branco sobre o preenchimento acima de 5:1.
3. `--dx-mut` → `#5b6b7f` (4,97:1 na página); *placeholder* → `--dx-gray-500` (4,76:1);
   o *hover* do botão de perigo passa a *token* (`--dx-neg-hover`).
4. No tema escuro as cores de estado ficam **como estavam**, fixadas nos seus blocos:
   separar texto e preenchimento lá é outra mudança, noutro commit. O *placeholder*
   melhora à mesma (6,9:1).

Na mesma passada, `descriptionList({ columns: 2 | 3 })` passa a ter **exactamente**
essas colunas (3 → 2 abaixo de 1100 px; → 1 abaixo de 760 px). O `auto-fit minmax()`
dava quatro ou mais num cartão largo e uma num cartão estreito: a grelha automática
ignorava a intenção de quem chamou.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Revisão visual / auditoria manual** | Não escala e não regride: o valor volta a derivar no commit seguinte. |
| **Ferramenta externa de acessibilidade** (axe, Lighthouse) | Mede uma página renderizada, não o *token*. O teste daqui mede a fonte da verdade. |
| **Anotar os rácios num comentário do CSS** | Um comentário não falha. |
| **Corrigir o tema escuro no mesmo commit** | Recusado explicitamente: é outra mudança, com outra análise. |

## 4. Consequências

**Positivas** 🟢
- A acessibilidade passa a ser **medida, não declarada** (P12 do `domain.md`).
- Mudar um *token* de cor obriga a enfrentar o rácio.

**Negativas** 🟢
- O teste lê o CSS por análise textual: uma reescrita do `ui.css` (variáveis aninhadas, `color-mix()`) parte o leitor antes de partir o contraste.
- Só cobre os pares declarados: um par novo não medido continua invisível.

## 5. Prova

`6fad4fb` com os rácios antes/depois, par a par · `packages/ui/test/contrast.test.ts`, que «falha sem esta mudança».

## 6. Confiança

🟢 CONFIRMADO.
