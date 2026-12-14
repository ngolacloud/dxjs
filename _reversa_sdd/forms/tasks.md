# `forms` — Tarefas de Implementação

> **Unit:** módulo `forms` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` (signal, computed, `untrack`)
- [ ] Um validador: função própria, `zodValidate(schema)` ou um validador do `@dxjs/openapi`
- [ ] 🔴 **Decidir F130 e F131 antes de usar `refine` ou arrays de campos**

## Tarefas

- [ ] **T-01** — `createForm` com os sinais e os derivados
  - Origem: `index.ts:50-59`
  - Pronto: valores num sinal; `errors`, `isValid` e `dirty` computados (R259)
  - Confiança: 🟡 — **F133:** copiar o `initial` no construtor, para o `dirty` e o `reset` não dependerem do objecto do chamador

- [ ] **T-02** — `errors` e `isValid`
  - Origem: `index.ts:54-55`
  - Pronto: sem `validate` ⇒ `{}` e sempre válida (R261)
  - Confiança: 🟡 — **F135:** considerar modos de validação

- [ ] **T-03** — `dirty`
  - Origem: `index.ts:56-59`
  - Pronto: `Object.is` sobre as chaves do `initial` (R262)
  - Confiança: 🟡 — **F132:** considerar também as chaves presentes nos valores

- [ ] **T-04** — `touch` e `setValue`
  - Origem: `index.ts:64-72`
  - Pronto: tocado só cresce, escrita idempotente (R264); `setValue` substitui o objecto
  - Confiança: 🟢

- [ ] **T-05** — `field(name)`
  - Origem: `index.ts:76-80`
  - Pronto: `value`, `onInput` (`event.target.value` sem conversão, R263), `onBlur`
  - Confiança: 🟢

- [ ] **T-06** — `handleSubmit(onValid)`
  - Origem: `index.ts:82-87`
  - Pronto: `preventDefault`; marca tudo tocado **antes** (R265); decisão `untrack`ada (R266)
  - Confiança: 🟡 — **F132** as chaves marcadas · **F134** `isSubmitting` e bloqueio de duplo envio

- [ ] **T-07** — `reset()`
  - Origem: `index.ts:88-91`
  - Pronto: repõe valores e limpa tocados; os erros recalculam-se (R267)
  - Confiança: 🟡 — **F133:** repor a cópia, não o objecto do chamador

- [ ] **T-08** — `zodValidate(schema)`
  - Origem: `index.ts:97-119`
  - Pronto: só exige `safeParse`; primeira *issue* por campo (R268)
  - Confiança: 🔴 — **corrige F130** (*issue* sem caminho ⇒ erro de formulário, visível e bloqueante) e **F131** (caminho numérico ⇒ juntar o caminho, ou atribuir ao campo de topo)

## Tarefas de Teste

- [ ] **TT-01** — Valores, `setValue` e `dirty` *(existe)*
- [ ] **TT-02** — `validate` manda em `errors` e `isValid` *(existe)*
- [ ] **TT-03** — `field()`: escreve no `onInput`, marca no `onBlur` *(existe)*
- [ ] **TT-04** — `handleSubmit` bloqueia o inválido, marca tudo tocado, corre no válido *(existe)*
- [ ] **TT-05** — `zodValidate` mapeia a primeira *issue* de cada campo *(existe)*
- [ ] **TT-06** — `reset` repõe valores e limpa tocados *(existe)*
- [ ] **TT-07** — 🔴 *Issue* com `path: []` ⇒ a forma é **inválida** e o erro é mostrável (F130)
- [ ] **TT-08** — 🔴 *Issue* com `path: [0, "nome"]` ⇒ o erro é atribuído a um campo que a UI mostra (F131)
- [ ] **TT-09** — 🟡 Campo opcional fora do `initial` ⇒ fica sujo e tocado (F132)
- [ ] **TT-10** — 🟡 Mutar o objecto `initial` depois de criar a forma ⇒ `dirty` **não** muda e o `reset` repõe o valor original (F133)
- [ ] **TT-11** — 🟡 Dois `handleSubmit` seguidos ⇒ um só `onValid` em voo (F134)
- [ ] **TT-12** — 🟡 Dez teclas ⇒ número de validações controlado (F135)
- [ ] **TT-13** — `safeParse` a lançar ⇒ não derruba a forma
- [ ] **TT-14** — `result.success` verdadeiro **com** `error` presente ⇒ tratado
- [ ] **TT-15** — `values()` com chaves que o validador não conhece ⇒ sem erro inventado

## Ordem Sugerida

1. **T-08** com **TT-07 e TT-08 primeiro** — os dois 🔴 vivem na mesma linha do adaptador, e o
   primeiro faz a aplicação acreditar que o esquema aprovou.
2. **T-01 → T-07** com **TT-10** — a cópia do `initial`.
3. **T-03 → T-06** com **TT-09** — as chaves consideradas no `dirty` e no tocado.
4. **T-06** (estado) com **TT-11** — `isSubmitting`.
5. **T-02** com **TT-12…TT-15** — modos e os caminhos do adaptador que não têm teste.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F130 — `refine` sem caminho é engolido e a forma submete** (medido: `errors` vazio, `isValid` true, `onValid` chamado). É o motivo principal para usar `refine` | Chave reservada para erros de formulário (p. ex. `_form`), bloqueante e mostrável? |
| 🔴 2 | **F131 — caminho numérico bloqueia sem mostrar nada** (medido: `errors["0"]`, `error("linhas")` indefinido) | Juntar o caminho (`linhas.0.nome`), ou atribuir ao campo de topo? |
| 🟡 3 | **F132, F133, F134, F135** — campo fora do `initial`, `initial` por referência, sem `isSubmitting`, validação por tecla | Quais entram? |
