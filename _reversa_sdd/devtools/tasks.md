# `devtools` — Tarefas de Implementação

> **Unit:** módulo `devtools` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` com `setInspector` e `withoutInspector`
- [ ] `@dxjs/dom`
- [ ] CSS próprio do painel (só classes, R228)
- [ ] 🔴 **Medir o custo do `publish` antes de ligar o inspector numa aplicação grande**

## Tarefas

- [ ] **T-01** — `createDevtools` com o mapa e o sinal criados **antes** do `setInspector`
  - Origem: `index.ts:40-43`
  - Pronto: o captador não se instrumenta a si próprio (R226)
  - Confiança: 🟢

- [ ] **T-02** — Os quatro eventos do inspector
  - Origem: `index.ts:44-74`
  - Pronto: `onCreate` com `kind`/`name`; `onUpdate` só para sinais e computados (R223); `onRun` a contar (R224); `onDispose` a marcar (R225)
  - Confiança: 🟢

- [ ] **T-03** — `publish()`
  - Origem: `index.ts:44-46`
  - Pronto: o instantâneo é reactivo
  - Confiança: 🔴 — **corrige F106:** publicar por lote num microtask, ou expor o `Map` com um contador de versão

- [ ] **T-04** — `live()`, `clear()`, `stop()`
  - Origem: `index.ts:77-85`
  - Pronto: `live` filtra descartados; `stop` repõe o custo zero (R229)
  - Confiança: 🟡 — **F108:** avisar quando outro inspector substitui este; **F110:** `clear` é a única libertação

- [ ] **T-05** — `formatValue`
  - Origem: `index.ts:96-105`
  - Pronto: `—`, `JSON.stringify` com corte aos 48, `String(v)` (R227)
  - Confiança: 🟢 — **sem teste hoje**

- [ ] **T-06** — `devtoolsPanel`
  - Origem: `index.ts:108-155`
  - Pronto: tabela com tipo, nome, valor, execuções e estado; CSP-safe (R228)
  - Confiança: 🟡 — **F111:** usar `list()` com o `id` como chave · **F112:** `type="button"` nos filtros

- [ ] **T-07** — Comentário público do `devtoolsPanel`
  - Origem: `index.ts:112`
  - Pronto: o exemplo documentado **rende mesmo um painel**
  - Confiança: 🔴 — **corrige F107:** apontar para `renderPanel`, que é a única forma que também resolve a auto-observação

- [ ] **T-08** — `renderPanel` com `withoutInspector`
  - Origem: `index.ts:158-164`
  - Pronto: construção **e** renderização dentro do embrulho (A89)
  - Confiança: 🟡 — **F109:** corrigir a justificação escrita («would loop» é falso; o efeito real é afogar com 168 nós)

## Tarefas de Teste

- [ ] **TT-01** — Sinais, computados e efeitos com tipo, nome, valor e execuções *(existe)*
- [ ] **TT-02** — `disposed` marcado e `live()` a filtrar *(existe)*
- [ ] **TT-03** — Nada capturado depois do `stop()` *(existe)*
- [ ] **TT-04** — Uma linha por nó, com valores e contagens a actualizar ao vivo *(existe)*
- [ ] **TT-05** — Os dois filtros (esconder descartados, por tipo) *(existe)*
- [ ] **TT-06** — 🔴 1000, 2000, 4000 e 8000 nós ⇒ o custo cresce **linearmente**, não ao quadrado (F106)
- [ ] **TT-07** — 🔴 O exemplo exacto do comentário ⇒ rende uma **tabela**, não texto (F107)
- [ ] **TT-08** — 🟡 Dois `createDevtools` em simultâneo ⇒ comportamento definido, ou aviso (F108)
- [ ] **TT-09** — 🟡 `a.stop()` ⇒ B **continua** a capturar (F108)
- [ ] **TT-10** — 🟡 Montagem sem `withoutInspector` ⇒ não faz ciclo, mas captura o painel (F109, regressão da refutação)
- [ ] **TT-11** — 🟡 Nó descartado ⇒ o `value` é libertado (F110)
- [ ] **TT-12** — 🟡 Escrita de sinal com o painel montado ⇒ só a linha afectada muda no DOM (F111)
- [ ] **TT-13** — 🟡 Filtro dentro de um `<form>` ⇒ **não** submete (F112)
- [ ] **TT-14** — `clear()` ⇒ esvazia e publica
- [ ] **TT-15** — `formatValue` com valor circular, `BigInt`, `undefined` e string de 100 caracteres (R227)

## Ordem Sugerida

1. **T-03** com **TT-06 primeiro** — sem isto, a ferramenta é inutilizável exactamente onde é
   precisa.
2. **T-07** com **TT-07** — uma linha de comentário que custa uma tarde a quem a segue.
3. **T-06** com **TT-12 e TT-13** — `list()` com chave e `type="button"`.
4. **T-04 → T-08** com **TT-08…TT-11** — coexistência, libertação e a justificação corrigida.
5. **T-05** com **TT-15** — os degraus do `formatValue`, hoje sem nenhum teste.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F106 — publicação O(n²)** (medido: 8000 nós ⇒ 261 ms, 273× o caminho sem devtools; 8× nós ⇒ 52× tempo) | Lote num microtask, ou `Map` + versão em vez de array novo? |
| 🔴 2 | **F107 — o comentário público documenta uma chamada que rende código-fonte** (medido) | Apontar para `renderPanel`? |
| 🟡 3 | **F108, F109, F110, F111, F112** — inspector único, justificação errada, retenção, tabela sem chave, botões sem `type` | Quais entram? |
