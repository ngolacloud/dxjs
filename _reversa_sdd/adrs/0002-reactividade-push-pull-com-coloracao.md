# ADR 0002 — Reactividade push-pull com coloração, sem Virtual DOM

> **Status:** ACEITE · **retroactivo** (reconstruído do código a 2026-12-14; a decisão é de 2026-11-05)
> **Decide:** como é que uma mudança de valor chega ao ecrã.
> **Código:** `packages/core/src/graph.ts` · **Contexto a montante:** `DESIGN.md` §4

## 1. Contexto

O primeiro commit do repositório (`e782d14`, 2026-11-05) é «fine-grained reactive
core». Antes de haver renderizador, componente ou router, havia o grafo. A escolha do
modelo de reactividade era, portanto, a decisão fundadora — tudo o resto é
consequência dela.

O problema a resolver: propagar uma escrita até ao DOM **sem** recalcular o que
ninguém observa e **sem** comparar árvores.

## 2. Decisão

Grafo push-pull com **coloração em três estados**: `CLEAN = 0`, `CHECK = 1`,
`DIRTY = 2` (`graph.ts:35-38`).

- A **escrita empurra cor**: observadores directos ficam `DIRTY` (`:163`),
  indirectos ficam `CHECK` (`:175`), e só se o nó era `CLEAN` (`wasClean`, `:171`) —
  é o que impede a propagação de voltar a percorrer uma subárvore já marcada.
- A **leitura puxa valor**: `updateIfNecessary` sai cedo se o nó é `CLEAN` (`:189`) e,
  perante `CHECK`, sobe aos `node.sources` para decidir (`:190`).
- Memoização por `Object.is`; `equals: false` desliga-a (R15).

Não há Virtual DOM. Não há *diffing*. Não há comparação de árvores em passo nenhum.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada (inferido do resultado) |
|---|---|
| **Virtual DOM com reconciliação** | Obrigaria a re-executar o componente a cada mudança e a comparar árvores. Incompatível com o objectivo de orçamento (`@dxjs/core` em 2048 B gzip) e com hidratação de grão fino. |
| **Push puro** (notificar e recalcular já) | Recalcula o que ninguém lê. O `memo` não lido passaria a custar. |
| **Pull puro** (recalcular na leitura, sem cor) | Sem cor não há como saber se vale a pena recalcular: toda a leitura percorreria o grafo inteiro. |
| **Coloração em dois estados** (`CLEAN`/`DIRTY`) | Obriga a tratar um descendente indirecto como sujo de certeza, recalculando por nada quando o pai, afinal, não mudou. É exactamente o que o `CHECK` evita. |

## 4. Consequências

**Positivas** 🟢
- Nenhum recálculo sem leitura — medido: um `memo` que ninguém lê não corre, por mais que a fonte mude (A1, A2 do cap. 2 da escavação).
- O custo de uma escrita é proporcional ao número de observadores, não ao tamanho da árvore.
- Torna possível a hidratação de grão fino (ADR 0010): se há um nó por binding, há onde pendurar o binding sem re-renderizar.

**Negativas / custo** 🟢
- O contrato de reactividade passa a ser a **aridade**: função é vivo, valor é estático (P4). É invisível no tipo e é a origem de defeitos como o `style` de objecto no JSX, que não é reactivo (cap. 15).
- Obriga à invariante de posse (ADR 0008): quem cria, possui; e quem possui, descarta.
- Ler um signal durante a renderização de uma linha re-corria a lista inteira até se envolver a construção em `untrack` (`32869a8`).

## 5. Prova

`packages/core/test/*.test.ts` · sondas de medição no cap. 2 de `_reversa_sdd/code-analysis.md` · máquina M1 de `_reversa_sdd/state-machines.md`.

## 6. Confiança

🟢 CONFIRMADO quanto ao mecanismo (constantes e transições lidas no código).
🟡 INFERIDO quanto às alternativas: nenhum documento do projecto as discute.
