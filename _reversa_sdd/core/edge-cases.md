# `core` — Casos Extremos

> **Unit:** módulo `core` · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

| # | Caso extremo | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | **Efeito lança a meio da recolha de dependências** | O conjunto de fontes fica **truncado** nas lidas até ao `throw`. Se o erro for tratado, o efeito pode ficar subscrito a menos fontes e não voltar a correr (F6, `graph.ts:218-230`) | 🟢 |
| EC-02 | **Efeito lança sem `onError`, durante um `flush` provocado por uma escrita** | A excepção sobe a quem chamou `signal.set()` — alguém que nem conhece o efeito (F7, `graph.ts:320-324`) | 🟢 |
| EC-03 | **Guardar uma função dentro de um signal com `s(fn)`** | Falha **silenciosa**: guarda-se o resultado de `fn(valorAnterior)`, não a função. O correcto é `s.set(fn)` (F8) | 🟢 |
| EC-04 | **Escrita aliasada dentro de `update`** | A validação de uma fonte escala **este** nó a `DIRTY`; o ciclo é interrompido. O tipo é alargado à mão porque o TypeScript não vê a mutação (`graph.ts:188-199`) | 🟢 |
| EC-05 | **Três efeitos na fila, o segundo lança** | Os **três** correm; só no fim é relançado o primeiro erro não tratado. Abortar aqui deixaria os seguintes `queued`+`DIRTY` **para sempre** (`graph.ts:286-325`) | 🟢 |
| EC-06 | **Ciclo de actualização sem ponto fixo** | Acima de `LOOP_LIMIT = 1 000 000` lança `"dxjs: potential infinite update loop"` (`graph.ts:285, 302`) | 🟢 |
| EC-07 | **`computed` cujo recálculo devolve valor igual** | Os observadores, já em `CHECK`, voltam a `CLEAN` sem correr: a cadeia pára ali (`graph.ts:236-240`) | 🟢 |
| EC-08 | **Efeito criado dentro de `batch`** | Enfileirado, **não** corrido: as dependências só são recolhidas no `flush`. Fora de `batch` corre já, de propósito (R19) | 🟢 |
| EC-09 | **`createRoot` chamado de dentro de um efeito** | O que nasce lá dentro **não** é descartado quando o efeito re-corre, e não subscreve o chamador. É a base do ADR 0008 | 🟢 |
| EC-10 | **`equals: false`** | A memoização desliga: **cada** escrita notifica, mesmo com o mesmo valor (R15) | 🟢 |
| EC-11 | **Efeito cujo retorno não é função** | Nada é guardado como *cleanup*; não há erro | 🟡 |
| EC-12 | **`inject` fora de qualquer `provide`** | Devolve o valor por omissão do contexto (`context.ts:16-47`) | 🟢 |
| EC-13 | **`provide` com `fn` assíncrona** | O valor é desempilhado no `finally` **antes** de a promessa assentar: o contexto não sobrevive ao `await`. O desenho assume construção síncrona (`context.ts:3-8`) | 🟡 |

## O que isto implica para quem reimplementa

1. **EC-05 é o caso que não se pode falhar.** Um escalonador que aborte no primeiro erro parece funcionar em todos os testes felizes e congela o grafo em produção.
2. **EC-02 e EC-03 são comportamento público, não defeito** — mas têm de estar na documentação do pacote, ou cada consumidor descobre-os sozinho.
3. **EC-13 é o limite do contexto:** `provide` só funciona porque um componente dxjs corre uma vez, sincronamente. Quem reimplementar com `async` quebra a propriedade sem aviso.
