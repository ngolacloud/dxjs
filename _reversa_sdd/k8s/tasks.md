# `k8s` — Tarefas de Implementação

> **Unit:** módulo `k8s` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/dom`, `@dxjs/ui` (`dataTable`)
- [ ] Uma fonte de eventos **fora deste pacote** (o arquivo é agnóstico ao transporte, R256)
- [ ] Ler os 2 testes de auditoria da **L7** antes de mexer na guarda
- [ ] 🔴 **Decidir F124 e F125 antes de alimentar o arquivo com dados de um cluster real**

## Tarefas

- [ ] **T-01** — `Map` + sinal-ficha
  - Origem: `index.ts:53-60`
  - Pronto: `version.set([String(tick++)])` dá sempre valor novo (A98)
  - Confiança: 🟢

- [ ] **T-02** — `computed list` ordenada
  - Origem: `index.ts:61-67`
  - Pronto: `namespace` e depois `name`, com `""` em falta (R254)
  - Confiança: 🟡 — **F128:** não reordenar tudo a cada lote quando o `dataTable` já ordena

- [ ] **T-03** — `apply` com a semântica de *watch*
  - Origem: `index.ts:71-82`
  - Pronto: *upsert* em `ADDED`/`MODIFIED`, remoção em `DELETED` (R250); cursor do último evento (R251); malformado saltado (R252); um `bump` por lote (R255)
  - Confiança: 🔴 — **corrige F124:** validar também o que a lista desreferencia (`metadata.name`)
  - 🟡 **F129:** só fazer `bump` se algo foi mesmo aplicado

- [ ] **T-04** — `reset(items, rv?)`
  - Origem: `index.ts:85-90`
  - Pronto: substitui tudo (R253)
  - Confiança: 🔴 — **corrige F125:** a mesma guarda do `apply` · **F126:** `rv` ausente **não** pode apagar o cursor

- [ ] **T-05** — `get(uid)`
  - Origem: `index.ts:96`
  - Pronto: devolve o objecto
  - Confiança: 🟡 — **F127:** ler o sinal-ficha, para ser reactivo como os vizinhos

- [ ] **T-06** — `clear()`
  - Origem: `index.ts` (bloco do arquivo)
  - Pronto: esvazia e notifica
  - Confiança: 🟡 — **sem teste hoje**

- [ ] **T-07** — `resourceExplorer`
  - Origem: `index.ts:114-128`
  - Pronto: as 4 colunas ordenáveis com `—` em falta (R257); `rowKey: uid` (R258)
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — *Upsert* em `ADDED`/`MODIFIED`, remoção em `DELETED`, cursor `"11"`→`"12"`→`"13"` *(existe)*
- [ ] **TT-02** — `reset()` semeia, ordena por namespace e nome, cursor `"100"` *(existe)*
- [ ] **TT-03** — O explorador rende e actualiza ao vivo *(existe)*
- [ ] **TT-04** — Evento malformado no meio de um lote ⇒ saltado, válidos aplicados *(auditoria L7, existe)*
- [ ] **TT-05** — Evento malformado sozinho ⇒ no-op sem lançar *(auditoria L7, existe)*
- [ ] **TT-06** — 🔴 Objecto com `uid` e **sem `name`** ⇒ `list()` **não** lança (F124)
- [ ] **TT-07** — 🔴 `reset([{}])` ⇒ **não** lança (F125)
- [ ] **TT-08** — 🟡 `reset(items)` sem `rv` ⇒ o cursor anterior **mantém-se** (F126)
- [ ] **TT-09** — 🟡 Efeito sobre `get("u1")` + `MODIFIED` ⇒ o efeito **volta a correr** (F127)
- [ ] **TT-10** — 🟡 50 lotes sobre 4000 objectos ⇒ custo por lote **abaixo** dos 2,1 ms medidos (F128)
- [ ] **TT-11** — 🟡 Lote só de malformados ⇒ a lista **não** é recomputada (F129)
- [ ] **TT-12** — `clear()` ⇒ lista vazia e notificação
- [ ] **TT-13** — Colunas personalizadas e `pageSize` ⇒ chegam ao `dataTable`
- [ ] **TT-14** — Evento sem `resourceVersion` ⇒ o cursor fica onde estava (R251)

## Ordem Sugerida

1. **T-03 → T-04** com **TT-06 e TT-07 primeiro** — os dois 🔴 são a mesma falha de simetria:
   o LIST e o watch vêm da mesma API e só um tem guarda.
2. **T-04** (parte do cursor) com **TT-08** — não desarmar a retoma em silêncio.
3. **T-05** com **TT-09** — `get` reactivo como os vizinhos.
4. **T-02** com **TT-10** e **T-03** com **TT-11** — o custo da ordenação e o `bump` inútil.
5. **T-06, T-07** com **TT-12…TT-14**.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F124 — `uid` sem `name` rebenta na leitura, dentro de um `computed`** (medido). O teste da L7 fica a um passo de o apanhar | Validar `metadata.name` na guarda, ou tornar o comparador defensivo? |
| 🔴 2 | **F125 — `reset` sem guarda nenhuma** (medido: `reset([{}])` lança). O LIST vem da mesma API que o watch | Aplicar a mesma guarda do `apply`? |
| 🟡 3 | **F126 — `reset` sem `rv` apaga o cursor** (medido: `"1"` ⇒ `undefined`). O cursor é a razão de ser do arquivo | Se o valor é opcional, não devia poder apagar — confirma-se? |
| 🟡 4 | **F127, F128, F129** — `get` não reactivo, ordenação paga duas vezes, `bump` inútil | Quais entram? |
