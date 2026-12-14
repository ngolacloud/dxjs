# `core` — Tarefas de Implementação

> **Unit:** módulo `core` · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA
> Sequência para reimplementar o motor a partir do legado, sem acesso ao código original.

## Pré-requisitos

- [ ] Node ≥ 22 (o projecto corre os `.ts` por *type-stripping*, ver [ADR 0006](../adrs/0006-typescript-corrido-nativamente-pelo-node.md))
- [ ] Nenhuma dependência a instalar: o `core` não tem nenhuma
- [ ] Portão de tamanho configurado: tecto de **2048 B gzip** (`scripts/size.mjs:13`)
- [ ] Portão `no-eval` configurado: nenhum `eval`/`new Function` é admissível

## Tarefas

- [ ] **T-01** — Definir a estrutura do nó e os três estados de coloração
  - Origem no legado: `packages/core/src/graph.ts:35-38, 126`
  - Critério de pronto: `CLEAN = 0`, `CHECK = 1`, `DIRTY = 2`; nó nasce `CLEAN`
  - Confiança: 🟢

- [ ] **T-02** — Implementar `signal`, com igualdade por `Object.is` e `equals: false`
  - Origem no legado: `graph.ts:111-116, 28-31, 155-162`
  - Critério de pronto: escrita com valor igual **não** marca ninguém (R16); `equals: false` faz cada escrita notificar (R15)
  - Confiança: 🟢

- [ ] **T-03** — Implementar a forma de chamada actualizadora e o `set` literal
  - Origem no legado: `graph.ts:334-352`
  - Critério de pronto: `s(v => v+1)` deriva do anterior; `s.set(fn)` guarda a **função** (R17)
  - Confiança: 🟢

- [ ] **T-04** — Implementar `markStale` (fase *push*) com a guarda `wasClean`
  - Origem no legado: `graph.ts:163-173`
  - Critério de pronto: observadores directos ficam `DIRTY`, indirectos `CHECK`, e **um nó já marcado não volta a espalhar**
  - Confiança: 🟢

- [ ] **T-05** — Implementar `updateIfNecessary` (fase *pull*)
  - Origem no legado: `graph.ts:188-199`
  - Critério de pronto: sai cedo em `CLEAN`; em `CHECK` percorre as fontes; interrompe o ciclo se **este** nó escalar a `DIRTY` por escrita aliasada
  - Confiança: 🟢

- [ ] **T-06** — Implementar `update` (recomputação) com desligamento de fontes antigas
  - Origem no legado: `graph.ts:218-240` (fluxograma no `design.md`)
  - Critério de pronto: valor igual ⇒ ninguém re-corre; valor diferente ⇒ observadores escalam a `DIRTY` **por atribuição directa**, sem re-propagar
  - Confiança: 🟢

- [ ] **T-07** — Implementar `computed` preguiçoso e memoizado
  - Origem no legado: `graph.ts:111-116`
  - Critério de pronto: um `computed` que ninguém lê **não corre** quando a fonte muda
  - Confiança: 🟢

- [ ] **T-08** — Implementar `effect` e a árvore de posse (`CurrentScope`, `onCleanup`, `dispose`)
  - Origem no legado: `graph.ts` (posse) · `graph.ts:218-230` (*cleanup* antes de re-correr)
  - Critério de pronto: cada re-corrida descarta tudo o que o efeito possui; o descarte é em cascata
  - Confiança: 🟢

- [ ] **T-09** — Implementar `flush` com isolamento por efeito e `LOOP_LIMIT`
  - Origem no legado: `graph.ts:285-325`
  - Critério de pronto: três efeitos na fila e o segundo a lançar ⇒ **os três correm** e o erro é relançado no fim; acima de 1 000 000 de iterações lança `"dxjs: potential infinite update loop"`
  - Confiança: 🟢
  - ⚠️ Sem isto, um efeito que rebenta deixa a fila com `queued = true` e `DIRTY` **para sempre**: congelamento permanente

- [ ] **T-10** — Implementar `batch` e a regra do efeito criado lá dentro
  - Origem no legado: `graph.ts:366-375`
  - Critério de pronto: dentro de `batch` o efeito novo é **enfileirado**; fora, corre já para recolher dependências (R19)
  - Confiança: 🟢

- [ ] **T-11** — Implementar `untrack` e `peek`
  - Origem no legado: `graph.ts:351, 389-398`
  - Critério de pronto: leitura sem criar dependência, em ambos os casos (R18)
  - Confiança: 🟢

- [ ] **T-12** — Implementar `createRoot`
  - Origem no legado: `graph.ts:418-430`
  - Critério de pronto: fica **fora** da árvore de posse **e** põe `Listener = null` — construir lá dentro não subscreve o chamador (R21)
  - Confiança: 🟢
  - 🔗 O `@dxjs/dom` depende disto para as linhas de lista ([ADR 0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md))

- [ ] **T-13** — Implementar `onError` como fronteira por dono
  - Origem no legado: `graph.ts:246-262, 410-416`
  - Critério de pronto: a subida é pela árvore de owners; os *handlers* correm *untracked*; sem *handler*, relança (R20)
  - Confiança: 🟢

- [ ] **T-14** — Implementar `createContext`/`provide`/`inject`
  - Origem no legado: `packages/core/src/context.ts:3-8, 16-47`
  - Critério de pronto: pilha por contexto num `Map` de **âmbito de módulo**; `provide` corre `fn` sincronamente e desempilha no `finally`; `inject` lê o topo ou o valor por omissão
  - Confiança: 🟢

- [ ] **T-15** — Implementar a instrumentação opcional de custo zero
  - Origem no legado: `graph.ts:66-96, 132-135`
  - Critério de pronto: **sem** inspector, nenhum `InspectNode` é alocado e o caminho quente é uma verificação de `null`; `withoutInspector` esconde a subárvore por herança de `ignored` (R22)
  - Confiança: 🟢

- [ ] **T-16** — Fechar a superfície pública do `index.ts` e passar o portão de tamanho
  - Origem no legado: `packages/core/src/index.ts` · `scripts/size.mjs:13`
  - Critério de pronto: `npm run gate:size` verde com tecto 2048 B gzip
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — Caminho feliz: signal lido num efeito, escrita diferente ⇒ efeito corre **uma** vez
- [ ] **TT-02** — Escrita com valor igual ⇒ efeito **não** corre (R16)
- [ ] **TT-03** — `computed` não lido não é recalculado quando a fonte muda (RF-03)
- [ ] **TT-04** — `computed` que devolve valor igual **não** faz os efeitos a jusante correrem (RF-04)
- [ ] **TT-05** — Isolamento no `flush`: três efeitos, o segundo lança, os três correm e o erro vem no fim (RF-06) — **o teste mais importante deste módulo**
- [ ] **TT-06** — Nó criado em `createRoot` sobrevive à re-corrida do efeito que o criou (RF-07)
- [ ] **TT-07** — Construir dentro de `createRoot` não subscreve o chamador (R21)
- [ ] **TT-08** — `onError` do dono apanha; sem *handler*, o erro sobe ao chamador (R20, F7)
- [ ] **TT-09** — Efeito criado dentro de `batch` está enfileirado e ainda não correu (R19)
- [ ] **TT-10** — `s(fn)` actualiza; `s.set(fn)` guarda a função (R17, F8)
- [ ] **TT-11** — `peek`/`untrack` não criam dependência (R18)
- [ ] **TT-12** — Ciclo sem ponto fixo lança a mensagem de ciclo infinito (RF-10)
- [ ] **TT-13** — Sem inspector, nenhuma alocação de instrumentação (R22)
- [ ] **TT-14** — Dependências truncadas: efeito que lança a meio e **trata** o erro — documentar o comportamento observado (F6)

## Tarefas de Migração de Dados

Não aplicável: o `core` não tem persistência. 🟢

## Ordem Sugerida

1. **T-01 → T-02 → T-04 → T-05 → T-06** — o núcleo da coloração. Sem estes cinco nada mais faz sentido; T-04 e T-05 são o par que define a semântica.
2. **T-07, T-08** — derivação e posse, que assentam na coloração.
3. **T-09** — o escalonador. Fazer **TT-05 antes** da implementação: é o teste que apanha o congelamento permanente.
4. **T-10, T-11, T-12** — `batch`, `untrack`, `createRoot`. O T-12 bloqueia o `@dxjs/dom`.
5. **T-13, T-14** — erro e contexto; independentes entre si.
6. **T-15, T-16** — instrumentação e fecho da superfície, por último (o T-16 mede o total).

**Bloqueios:** T-12 bloqueia toda a `list()` com chave do `@dxjs/dom`. T-09 bloqueia
qualquer teste de efeito que envolva erro. T-16 só fecha quando tudo o resto estiver
dentro do orçamento.

## Lacunas Pendentes (🔴)

Nenhuma lacuna de comportamento neste módulo. Os três limites conhecidos (F6, F7, F8)
são 🟡 e estão descritos no `design.md` §Riscos — **a decisão a tomar não é técnica, é
de documentação**: F7 (escrever num signal pode lançar) e F8 (`s(fn)` é actualizador)
deviam constar da documentação pública do pacote.
