# F5 — Submeter dados validados

> **Units:** `forms` · `openapi` · `ui` · `i18n` · **Gerado:** 2026-12-14

## História

> **Como** utilizador a preencher um formulário,
> **quero** ver o que está errado no campo certo, e só depois de tentar,
> **para** corrigir sem adivinhar.

> **Como** programador,
> **quero** que o validador venha do mesmo documento que descreve a API,
> **para** não escrever as regras duas vezes.

## Fluxo

```mermaid
sequenceDiagram
  participant U as Utilizador
  participant V as Vista (@dxjs/ui)
  participant F as @dxjs/forms
  participant O as @dxjs/openapi
  participant I as @dxjs/i18n
  participant T as Transport
  O-->>F: validator(id) — (values) => {campo: mensagem}
  U->>V: escreve num campo
  V->>F: field(name).onInput
  F->>F: errors = computed(validate(values()))
  U->>V: sai do campo
  V->>F: onBlur → touched
  V->>I: t("form.required") · n() · currency()
  U->>V: submete
  V->>F: handleSubmit(onValid)
  F->>F: marca tudo tocado, decide com untrack
  F->>T: onValid(values) → chamada à API
  T-->>F: 422 → SeivaError com fields
```

O encaixe `@dxjs/openapi` ↔ `@dxjs/forms` é **por forma, não por dependência**: nenhum dos dois
importa o outro. 🟢

## Critérios de Aceitação

```gherkin
Dado um campo obrigatório vazio
Quando se valida
Então o erro é "is required" (vazio conta como ausente)

Dado um campo que falha o tipo e o enum
Quando se valida
Então há uma só mensagem, a primeira

Dado um erro num campo ainda não tocado
Quando se renderiza
Então a UI pode escondê-lo até ao blur ou à submissão

Dado uma submissão inválida
Quando se tenta
Então tudo fica tocado e todos os erros aparecem

Dado pt-AO
Quando se formata um valor monetário
Então vem com o símbolo Kz

Dado um refine de zod sem caminho (palavras-passe que não coincidem)
Quando se valida
Então 🔴 hoje a forma declara-se válida e submete (F130)

Dado um erro com caminho numérico
Quando se valida
Então 🔴 hoje a forma fica inválida e nenhum campo mostra nada (F131)

Dado um pattern vindo do openapi.json
Quando se valida o campo
Então 🔴 hoje três formas conhecidas congelam o separador (F67)

Dado setLocale com um locale mal escrito
Quando se formata um número no formulário
Então 🔴 hoje lança RangeError a meio da renderização (F142)

Dado um locale desconhecido com fallback pt-AO
Quando se mostra um total
Então 🔴 hoje o texto está em português e o número em convenção inglesa (F143)
```

## Regras envolvidas

R259–R268 (`forms`) · R159–R169 (`openapi`) · R1–R14 (`ui`) · R278–R285 (`i18n`) ·
`state-machines.md` M8

## Notas

Dos cinco 🔴 deste fluxo, **três são «a aplicação acredita que está tudo bem quando não
está»**: o F130 chama o `onValid` com dados que o esquema reprovou, o F131 bloqueia sem dizer
porquê, e o F143 mostra números noutra convenção num ecrã que parece traduzido. Num formulário
de facturação em Kwanzas, o F143 é um erro de três ordens de grandeza.
