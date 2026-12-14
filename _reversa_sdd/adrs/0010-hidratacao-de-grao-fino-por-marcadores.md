# ADR 0010 — Hidratação de grão fino por marcadores, sem re-render

> **Status:** ACEITE · **retroactivo** (reconstruído a 2026-12-14; a base é `e8ee306`, 2026-11-06)
> **Decide:** como é que uma página vinda do servidor fica interactiva.
> **Código:** `packages/server/src/hydrate.ts`

## 1. Contexto

A hidratação convencional re-renderiza a árvore no cliente e compara-a com o HTML que
veio do servidor. Isso custa, no arranque, exactamente aquilo que o SSR poupou — e é
incompatível com um motor que não tem Virtual DOM para comparar (ADR 0002).

## 2. Decisão

O cliente **adopta o DOM existente**. O SSR emite marcadores que dizem onde estão os
buracos; a hidratação percorre esses marcadores e **liga apenas os bindings**. Não há
re-render, não há comparação de árvores, não se cria um único nó que já exista.

Isto só é possível porque há um nó reactivo por binding — é a dívida que o ADR 0002
paga aqui.

Há uma recusa explícita: um `.prop` com **HTML cru** é rejeitado na hidratação
(achado M2 da auditoria). Ver ADR 0004.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Re-render e comparação** | Precisa de Virtual DOM; deita fora o ganho do SSR no arranque. |
| **Hidratação por componente** | O grão seria o componente, não o binding: ligar um componente inteiro para mudar um texto. |
| **Sem hidratação (ilhas só no cliente)** | Perde o grão fino, que é o diferenciador declarado no `DESIGN.md` §8. |

## 4. Consequências

**Positivas** 🟢
- Arranque proporcional ao número de bindings, não ao tamanho da página.
- O DOM do servidor é o DOM final: sem salto visual, sem perda de foco ou *scroll*.

**Negativas** 🟢
- O HTML do SSR tem de carregar marcadores — bytes a mais na resposta.
- Marcação do servidor e leitor do cliente são **um contrato**: qualquer mudança num tem de ser feita no outro, ou a página fica muda sem erro visível.
- Caminhos que não sobrevivem: `unsafeHTML` em `.prop` (recusado) e tudo o que dependa de `ref` no servidor (ADR 0009).

## 5. Prova

`c702501` («hydrate reactive element & list children») · testes de lista hidratada no `32869a8` · cap. 6 de `code-analysis.md` (R55–R70) · máquina M9 de `state-machines.md`.

## 6. Confiança

🟢 CONFIRMADO quanto ao mecanismo. 🟡 INFERIDO quanto às alternativas.
