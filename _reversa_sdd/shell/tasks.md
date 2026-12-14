# `shell` — Tarefas de Implementação

> **Unit:** módulo `shell` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/dom`, `@dxjs/canvas`
- [ ] CSS para `.dx-cmdk-hl` e para os toasts (o pacote só põe classes)
- [ ] Um atalho de teclado próprio: **o pacote não regista nada no `document`**

## Tarefas

- [ ] **T-01** — `fuzzyMatch` com a pontuação completa
  - Origem: `index.ts:51-91`
  - Pronto: +1 / +3 / +5 / −`min(3, salto × 0,5)`, +10 por substring e +10 em fronteira; o **início conta como fronteira** (R137)
  - Confiança: 🟢 — **alvos medidos:** 41, 38 e `null`

- [ ] **T-02** — `highlightSegments`
  - Origem: `index.ts:103-127`
  - Pronto: `<mark class="dx-cmdk-hl">` por classe, texto pelo *sink* escapado (R143)
  - Confiança: 🔴 — **corrige F56:** casar posições sobre o texto **original** (percorrer com os mesmos índices que foram produzidos, ou normalizar antes de comparar)

- [ ] **T-03** — `results()` com ranking sobre `title + keywords`
  - Origem: `index.ts:134-144`
  - Pronto: `sort` estável (R139); consulta vazia ⇒ todos (R140)
  - Confiança: 🟡 — **F59:** passar a derivado com cache

- [ ] **T-04** — `moveSelection` e reposição do realce
  - Origem: `index.ts:146-154`
  - Pronto: limitado ao intervalo; zero resultados ⇒ nada (R141)
  - Confiança: 🟢

- [ ] **T-05** — `runActive` fecha antes de correr
  - Origem: `index.ts:155-162`
  - Pronto: R142
  - Confiança: 🟢

- [ ] **T-06** — Render da paleta, CSP-safe
  - Origem: `index.ts:180-212`
  - Pronto: classes e `@event`, nenhum `style=` nem `on*` (R143)
  - Confiança: 🟡 — **F57:** focar o `input` no `show()`, armadilha de foco e devolução no `hide()`; **F58:** `role="combobox"`, `aria-controls`, `aria-activedescendant`

- [ ] **T-07** — `notify` idempotente pela `key`
  - Origem: `index.ts:249-259`
  - Pronto: substituição **no sítio**, sem segundo toast (R144)
  - Confiança: 🟢

- [ ] **T-08** — Lista de toasts com `list()` e chave
  - Origem: `index.ts:266-273`
  - Pronto: a identidade dos nós sobrevive (R145)
  - Confiança: 🟢

- [ ] **T-09** — `dismiss` / `clear`
  - Origem: `index.ts:246-283`
  - Pronto: remoção explícita
  - Confiança: 🟡 — **F61:** decidir tecto e/ou expiração

- [ ] **T-10** — `topologyGraph` em grelha
  - Origem: `index.ts:305-333`
  - Pronto: `perColumn` 4, `colGap` 220, `rowGap` 110, nós 160×64 (R146); ligações inválidas saltadas (R147)
  - Confiança: 🟡 — **F60:** id duplicado deve degradar, não lançar · **F62:** validar `perColumn ≥ 1`

## Tarefas de Teste

- [ ] **TT-01** — `"term"` ⇒ 41 em `"Terminal"`, 38 em `"Open Terminal"`, `null` em `"Trace memory"` (RF-01)
- [ ] **TT-02** — Consulta vazia ⇒ `score 0` e nenhuma posição (R136)
- [ ] **TT-03** — Fronteiras `espaço - / _ : .` e o início do texto ⇒ +5 (R137)
- [ ] **TT-04** — Dois comandos com o mesmo score ⇒ ordem de declaração (R139)
- [ ] **TT-05** — Consulta que só casa nas keywords ⇒ título sem marcas (R138)
- [ ] **TT-06** — 🔴 `"İstanbul"` com `"ist"` ⇒ o realce cobre **`İst`** (F56)
- [ ] **TT-07** — 🔴 Um título com `ß` ⇒ o realce não desliza (F56)
- [ ] **TT-08** — Consulta nova ⇒ realce no primeiro item (R141)
- [ ] **TT-09** — Zero resultados ⇒ `moveSelection` não altera nada (R141)
- [ ] **TT-10** — `runActive` ⇒ a paleta já está fechada quando a acção corre (R142)
- [ ] **TT-11** — Render ⇒ nenhum `style=` nem atributo `on*` (R143)
- [ ] **TT-12** — 🟡 `show()` ⇒ o `input` fica focado e o `Escape` fecha sem clicar (F57)
- [ ] **TT-13** — 🟡 Setas ⇒ `aria-activedescendant` acompanha a opção (F58)
- [ ] **TT-14** — Dois `notify` com a mesma key ⇒ **um** toast, com o segundo conteúdo (R144)
- [ ] **TT-15** — Actualização de um toast ⇒ o nó do DOM é o mesmo (R145)
- [ ] **TT-16** — Ligação com extremo desconhecido ⇒ saltada, sem erro (R147)
- [ ] **TT-17** — 🟡 Dois serviços com o mesmo id ⇒ degrada, não lança (F60)
- [ ] **TT-18** — 🟡 `perColumn: 0` ⇒ coordenadas finitas (F62)
- [ ] **TT-19** — 🟡 Muitos `notify` distintos ⇒ a pilha não cresce sem fim (F61)
- [ ] **TT-20** — 🟡 Uma tecla premida ⇒ `results()` calculado **uma** vez (F59)

## Ordem Sugerida

1. **T-01** com **TT-01…TT-04** — a pontuação é a base de tudo o resto.
2. **T-02** com **TT-06 e TT-07 primeiro** — o realce é o defeito 🔴.
3. **T-03 → T-04 → T-05** — ranking e navegação.
4. **T-06** — render, com as duas correcções de acessibilidade.
5. **T-07 → T-08 → T-09** — toasts.
6. **T-10** — topologia, por último: depende do `@dxjs/canvas`.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F56 — realce desalinhado** (medido: `"İstanbul"`/`"ist"` ⇒ `[0,2,3]` marca «İta»; 8 vs 9 caracteres). Silencioso, na porta de entrada da aplicação | Casar sobre o texto original, ou normalizar antes? |
| 🟡 2 | **F57/F58 — foco e ARIA da paleta.** Hoje é preciso clicar no campo antes de escrever | Focar no `show()` e ligar `combobox`↔`listbox`? |
| 🟡 3 | **F59 — `results()` sem memo** (2–3 cálculos por tecla); **F60** id duplicado lança; **F61** toasts sem tecto; **F62** `perColumn: 0` ⇒ `Infinity` | Quais entram? |
