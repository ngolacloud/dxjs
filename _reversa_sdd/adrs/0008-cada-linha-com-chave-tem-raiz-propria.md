# ADR 0008 — Cada linha de `list()` com chave é dona das suas ligações

> **Status:** ACEITE · **retroactivo** (a decisão é a correcção `32869a8`, 2026-11-27, PR #8)
> **Decide:** quem possui os efeitos de uma linha de lista.
> **Código:** `packages/dom/src/dom.ts` (caminho da `list()`)

## 1. Contexto

Um efeito **descarta tudo o que possui a cada re-corrida** — é a invariante de posse
do ADR 0002. Cada linha de uma `list()` com chave nascia **dentro do efeito da lista**.
Consequência: a **primeira** mudança na lista matava as ligações reactivas das linhas
**que ficavam** — texto, atributos, `.prop`, `?attr`, slots aninhados.

O defeito foi invisível durante semanas por uma razão precisa: os *handlers* `@event`
são *listeners* nus do DOM, não são efeitos, e continuavam a funcionar. Uma linha
clicável que já não actualiza o texto parece uma lista «quase a funcionar».

## 2. Decisão

1. **Cada linha nasce na sua própria raiz** (`createRoot`), descartada apenas quando a
   sua chave sai da lista, ou quando a lista inteira é descartada.
2. O âmbito que construiu a lista fica como **rede de segurança**, porque uma raiz
   está, por definição, fora da árvore de posse.
3. A raiz constrói a linha **`untrack`**: ler um signal ao renderizar uma linha já não
   volta a correr a lista inteira.
4. Descartar uma lista de topo passa a remover também as linhas acrescentadas depois
   da montagem.

## 3. Alternativas consideradas 🟡

| Alternativa | Porque foi recusada |
|---|---|
| **Reconstruir todas as linhas a cada mudança** | É Virtual DOM por outro nome: deita fora o estado do DOM (foco, *scroll*, selecção) e o ganho do ADR 0002. |
| **Não descartar nada na re-corrida do efeito** | Parte a invariante de posse para todo o grafo, por causa de um caso. |
| **Marcar as linhas como «não possuídas»** | Seria um conceito novo no grafo — um terceiro regime entre possuído e raiz. `createRoot` já existia. |

## 4. Consequências

**Positivas** 🟢
- Linhas mantidas continuam vivas ao longo de adições, remoções e reordenações.
- Uma linha removida é descartada e nunca mais actualizada.
- Vale nos quatro caminhos: chave, sem chave, JSX e lista hidratada.

**Negativas** 🟢
- Uma raiz por linha é o preço: uma lista de 10 000 linhas abre 10 000 raízes.
- A rede de segurança é um acoplamento subtil (a raiz não está na árvore, mas o âmbito que a criou tem de se lembrar dela).

## 5. Prova

Testes do commit: linhas mantidas vivas depois de adicionar/remover/reordenar (texto e atributos), linhas removidas descartadas e nunca mais actualizadas, descarte da lista a derrubar todas as linhas, listas aninhadas, lista dentro de slot reactivo, caminho JSX, caminho sem chave, lista hidratada. 🟢

## 6. Confiança

🟢 CONFIRMADO — a mensagem do commit documenta o defeito, a causa e a correcção.
