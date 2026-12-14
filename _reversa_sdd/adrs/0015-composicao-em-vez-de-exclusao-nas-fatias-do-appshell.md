# ADR 0015 — As fatias do `appShell` compõem-se; não são alternativas

> **Status:** ACEITE · **retroactivo** (a decisão é a correcção `c8b3c07`, 2026-12-13, PR #20 — o commit mais recente do repositório)
> **Decide:** como se comportam duas opções do mesmo contentor quando ambas são passadas.
> **Código:** `packages/ui/src/index.ts:88-91, 118-120`

## 1. Contexto

No `appShell`, `search` e `topbar` eram **exclusivos**: o `search` ganhava e o `topbar`
só aparecia na ausência dele — em silêncio, sem aviso nem erro.

Uma consola que precise de manter algo no ecrã (selector de ambiente, indicador de
ligação, nome do inquilino) **e** oferecer procura não tinha opção senão abandonar o
`appShell` e remontar a barra à mão. Foi o que a consola do **Delonix UI** fez a
2026-12-13 — e é o que torna esta decisão interessante: foi um consumidor real que
provou o custo.

## 2. Decisão

Desenham-se **os dois**: o `topbar` primeiro, o campo de procura a seguir.

Cada um sozinho comporta-se exactamente como antes, e nenhum deles também — por isso
**nenhum chamador existente muda**: passar os dois não fazia nada de útil até aqui.

Princípio que daqui se generaliza: **duas opções do mesmo contentor compõem-se; a
exclusão silenciosa é um defeito, não um desenho.** 🟡

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Manter a exclusão e documentá-la** | Documentar uma surpresa não a deixa de ser surpresa. O consumidor já tinha pago o custo. |
| **Lançar erro quando ambos são passados** | Parte chamadores que hoje passam os dois (ainda que sem efeito) e não resolve o problema de ninguém. |
| **Um terceiro parâmetro de ordenação** | Superfície nova para um caso que tem uma resposta óbvia: a barra primeiro, a procura a seguir. |
| **Deixar o consumidor remontar a barra** | É o estado que se está a corrigir. |

## 4. Consequências

**Positivas** 🟢
- Uma consola pode ter barra **e** procura sem abandonar o `appShell`.
- Retrocompatível por construção.

**Negativas** 🟢
- A ordem (`topbar` antes da procura) passa a ser contrato: mudá-la é mudança de comportamento.
- Outras opções do kit podem ter a mesma exclusão silenciosa, por auditar.

## 5. Prova

Dois testes, e **o primeiro foi visto a falhar contra o comportamento antigo**
(`✖ appShell renders the topbar and the search field together`): um afirma que ambos
estão presentes **e** a ordem entre eles, por `compareDocumentPosition`, **não por
contagem**; o outro guarda o caso de só haver `topbar`. 🟢

## 6. Confiança

🟢 CONFIRMADO quanto à decisão. 🟡 INFERIDO quanto ao princípio geral: é esta a única
ocorrência documentada.
