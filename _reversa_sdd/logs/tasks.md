# `logs` — Tarefas de Implementação

> **Unit:** módulo `logs` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/dom`, `@dxjs/ui` (`virtualList`)
- [ ] CSS para as três classes da linha (o pacote só põe classes)
- [ ] 🔴 **Medir a ingestão com milhares de linhas antes de ligar a uma fonte ao vivo**

## Tarefas

- [ ] **T-01** — `createLogStore` com as omissões
  - Origem: `index.ts:24-31`
  - Pronto: tecto 10 000, ordem `time`, linha 22 px, janela 480 px (R274, R275)
  - Confiança: 🟢

- [ ] **T-02** — `append` com fusão e anel
  - Origem: `index.ts:66-73`
  - Pronto: fusão por `ts` no modo `time` (R273); corta as mais antigas (R274)
  - Confiança: 🔴 — **corrige F136:** inserção ordenada (ou *merge* do lote já ordenado) + *buffer* circular, em vez de concat + sort + duas cópias

- [ ] **T-03** — `RANK` e o filtro de nível
  - Origem: `index.ts:13-14`, `:87`
  - Pronto: «a partir de» (R270)
  - Confiança: 🔴 — **corrige F137:** nível desconhecido **não** pode sumir (tratar como `info`, como `error`, ou registar e mostrar)

- [ ] **T-04** — `sources()`
  - Origem: `index.ts:75-79`
  - Pronto: lista ordenada das fontes
  - Confiança: 🟡 — **F138:** acumular as fontes vistas, em vez de derivar do anel

- [ ] **T-05** — Filtro composto
  - Origem: `index.ts:81-91`
  - Pronto: nível ⇒ fontes ⇒ texto, o mais barato primeiro (A105); consulta aparada e insensível (R272)
  - Confiança: 🟡 — **F140:** tirar o ramo morto `active.size === 0`

- [ ] **T-06** — `view()` pelo `virtualList`
  - Origem: `index.ts:93-104`
  - Pronto: só a janela visível; texto por `textContent` (R277)
  - Confiança: 🟡 — **F139** dar identidade ao `LogLine` · **F141** seguimento do fim

- [ ] **T-07** — *Setters* e `clear()`
  - Origem: `index.ts:107-116`
  - Pronto: `[]`/`null` ⇒ todas (R271); `clear` não toca nos filtros (R276)
  - Confiança: 🟡 — **sem teste do `clear` nem do `setSources(null)`**

## Tarefas de Teste

- [ ] **TT-01** — Fusão de várias fontes por `ts` *(existe)*
- [ ] **TT-02** — Os três filtros, reactivamente, e a consulta limpa a restaurar *(existe)*
- [ ] **TT-03** — Anel a limitar *(existe — com 10 linhas e tecto 3)*
- [ ] **TT-04** — 5000 linhas ⇒ menos de 60 nós, primeira linha `log 0` *(existe)*
- [ ] **TT-05** — 🔴 1000, 2000, 4000 e 8000 linhas uma a uma ⇒ custo **linear** nos dois modos (F136)
- [ ] **TT-06** — 🔴 Linhas com `fatal`, `trace`, `critical` e `verbose` ⇒ **aparecem** (F137)
- [ ] **TT-07** — 🟡 `maxLines: 5` com `api` a sair do anel ⇒ `sources()` ainda a oferece (F138)
- [ ] **TT-08** — 🟡 Linhas novas ⇒ a vista acompanha o fim (F141)
- [ ] **TT-09** — 🟡 Anel a rodar ⇒ a reconciliação não desloca tudo (F139)
- [ ] **TT-10** — `order: "arrival"` ⇒ a ordem de chegada é mantida (R273)
- [ ] **TT-11** — `clear()` ⇒ linhas vazias, filtros intactos (R276)
- [ ] **TT-12** — `setSources(null)` depois de um conjunto ⇒ volta a «todas» (R271)
- [ ] **TT-13** — Lote vazio ⇒ no-op
- [ ] **TT-14** — Filtro com fontes activas e consulta ⇒ as três condições somam-se (A105)

## Ordem Sugerida

1. **T-02** com **TT-05 primeiro** — é o 🔴 que impede o pacote de cumprir o que o cabeçalho
   promete, e o teste actual (10 linhas) nunca o ia apanhar.
2. **T-03** com **TT-06** — uma linha `fatal` que some é o pior desfecho possível num
   visualizador de registos.
3. **T-04** com **TT-07** — a semântica que o comentário já promete.
4. **T-06** com **TT-08 e TT-09** — seguimento e identidade.
5. **T-05, T-07** com **TT-10…TT-14** — ramo morto e o que não tem teste.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F136 — ingestão quadrática** (medido: 8000 linhas ⇒ 1757 ms em `time` e 499 ms em `arrival`; 8× linhas ⇒ 65× tempo). A virtualização cumpre; a ingestão não deixa lá chegar | Inserção ordenada + *buffer* circular? |
| 🔴 2 | **F137 — nível desconhecido some** (medido: `fatal` e `trace` desaparecem de 4 linhas). `fatal` é a linha mais importante que o sistema emite | Tratar como `error`, ou como `info` com aviso? |
| 🟡 3 | **F138, F139, F140, F141** — `sources()` derivada do anel, `LogLine` sem identidade, ramo morto, sem seguimento do fim | Quais entram? O F141 é o mesmo do `@dxjs/terminal` (F120), no mesmo exemplo |
