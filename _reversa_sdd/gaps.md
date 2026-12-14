# Lacunas por resolver — dxjs

> **Gerado:** 2026-12-14 (Fase 5, Revisor) · **Nível:** Detalhado (categorizado por severidade)
> As perguntas formuladas estão em [`questions.md`](questions.md); aqui está o inventário.

Nenhuma lacuna foi respondida: a extracção correu sozinha durante a noite, a pedido do dono,
e as respostas ficam para a validação. **Nenhuma impede a reimplementação** — todas têm o
comportamento actual documentado e medido; o que falta é a decisão de o manter ou mudar.

> **Uma coisa desta lista não é lacuna nenhuma.** O **F148** (`ui`) foi medido ao vivo pelo
> Visor depois desta revisão: modal, drawer e `commandPalette` prometem fechar com Escape e
> nenhum fecha, porque o foco nunca entra no overlay. Causa isolada, correcção e testes já
> escritos em [`ui/tasks.md`](ui/tasks.md) (T-23, TT-19, TT-20). **Não precisa de resposta do
> dono — precisa de ser corrigido.** Fica registado aqui para não se perder entre os 🔴.

## Resumo

| Severidade | Quantidade | Significado |
|---|---:|---|
| **Crítico** | 15 | Falha silenciosa, perda de dados ou de garantia declarada |
| **Moderado** | 23 | Defeito real com sintoma visível ou contrato por alinhar |
| **Cosmético** | 1 | Divergência de documentação sem efeito observável |
| **Domínio** | 1 | Só o dono pode responder (não está no código) |
| **Documentação** | 20 | Inferências a confirmar nos artefactos globais |

---

## Crítico (15)

Falha sem aviso, ou anula uma garantia que o próprio código declara.

| # | Unit | Lacuna | Prova |
|---|---|---|---|
| 1 | `forms` | **F130** — `refine` sem caminho é engolido; a forma submete dados que o esquema reprovou | medido |
| 2 | `seiva` | **F90** — erro de programação apresentado como rede retentável | medido |
| 3 | `seiva` | **F91** — stream de eventos morre em silêncio; a UI mostra dados velhos indefinidamente | medido |
| 4 | `seiva` | **F89** — o `GrpcError` do próprio monorepo nunca é reconhecido | medido |
| 5 | `i18n` | **F143** — texto traduzido com números noutra convenção (facturação) | medido |
| 6 | `query` | **F98** — `clear()` no *logout* deixa dados do utilizador anterior no ecrã | medido |
| 7 | `query` | **F97** — o último observador reescreve a política e o *fetcher* dos outros | medido |
| 8 | `edge` | **F42** — o streaming do `@dxjs/server` desaparece em Node (anula o ADR 0011 neste caminho) | medido |
| 9 | `edge` | **F43** — um `%` solto no `grpc-message` **mata o processo** | medido |
| 10 | `edge` | **F44** — dois `Set-Cookie` colapsam num só (sessão + CSRF) | medido |
| 11 | `k8s` | **F124/F125** — a guarda L7 só valida o `uid`; o LIST inicial não tem guarda nenhuma | medido |
| 12 | `logs` | **F137** — uma linha `fatal` desaparece do visualizador | medido |
| 13 | `openapi` | **F67** — três formas de ReDoS passam o portão e congelam o separador | medido |
| 14 | `dev` | **F26/F28** — guarda L4 em metade das rotas; instalado como dependência serve o `node_modules` | 🟢 |
| 15 | `soap` | **F63** — pedido aninhado enviado como `[object Object]`, sem erro | 🟢 |

## Moderado (23)

| # | Unit | Lacuna |
|---|---|---|
| 16 | `logs` | **F136** — ingestão quadrática: 8000 linhas ⇒ 1757 ms (medido) |
| 17 | `terminal` | **F118** — o `\r` cria uma linha sem tecto, com custo quadrático (medido) |
| 18 | `devtools` | **F106** — o inspector é O(n²): 273× o caminho sem devtools (medido) |
| 19 | `devtools` | **F107** — o comentário público rende o código-fonte no ecrã (medido) |
| 20 | `jsx` | **F81** — SVG inexistente, nos tipos e no runtime (medido) |
| 21 | `jsx` | **F82** — lista chaveada não se escreve em JSX (medido) |
| 22 | `proto` | **F114** — a informação de *client streaming* desaparece do descritor (medido) |
| 23 | `canvas` | **F48** — a pré-visualização da ligação nunca é redesenhada (medido) |
| 24 | `canvas` | **F49** — duas escritas sem `batch` (medido) |
| 25 | `shell` | **F56** — realce desalinhado em turco, lituano e alemão (medido) |
| 26 | `forms` | **F131** — caminho numérico bloqueia sem mostrar nada (medido) |
| 27 | `i18n` | **F142** — `setLocale` sem validação; rebenta no formatador (medido) |
| 28 | `ui` | **F1** — o `searchTimer` do `dataTable` não é cancelado no teardown |
| 29 | `core` | **F12** — os `loader` correm antes das guardas |
| 30 | `core` | **F15** — o portão H4 não cobre a credencial do adaptador |
| 31 | `server` | **F20** — o cliente de streaming apaga o `<template>` mesmo sem encontrar o slot |
| 32 | `server` | **F21** — interpolação parcial de atributo: o cliente lança, o servidor cala-se |
| 33 | `server` | **F23** — `ref` nunca é religado na hidratação e vira atributo |
| 34 | `dev` | **F27** — módulo sem `accept()` põe o browser em ciclo de recarregamento |
| 35 | `dev` | **F29** — actualização a quente falhada é silenciosa |
| 36 | `stream` | **F34** — `AbortController` do `fromAsyncIterable` ligado a nada |
| 37 | `component` | **F14** — bloqueio sem `fallback` dá ecrã vazio, sem aviso |
| 38 | `dev` | **F31** — a omissão da `root` diverge entre o código e a sua documentação |

## Cosmético (1)

| # | Lacuna | Nota |
|---|---|---|
| 39 | `edge` **F147** (novo, achado nesta revisão) · `seiva` **F96** (alargado) | `@dxjs/edge` declara `@dxjs/core` e **nunca o importa** — nem em `src/`, nem em `test/`, nem no `dist/` publicado; no `@dxjs/seiva`, **duas** das três dependências declaradas desaparecem na compilação. Não é observável em execução; conta num kit que mede orçamentos pacote a pacote. 🟢 medido |

## Domínio (1)

| # | Lacuna | Porquê só o dono responde |
|---|---|---|
| 40 | **F2 / D-L1** — falta 4 de Janeiro (Dia dos Mártires da Repressão Colonial) no calendário pt-AO | O conjunto de feriados oficiais de Angola é informação externa ao código |

## Documentação (20)

Inferências dos artefactos globais a confirmar: `D-L2`, `D-L4` (`domain.md`) ·
`M-L1`–`M-L3` (`state-machines.md`) · `P-L1`–`P-L4` (`permissions.md`) ·
`I-L1`–`I-L4` (`integrations.md`) · `DP-L1`, `DP-L2` (`deployment.md`) ·
`SI-L1`, `SI-L2` (`spec-impact-matrix.md`) · e os nomes de estado que inventei para descrever
as três máquinas sem enum declarado no código.

---

## O que **não** é lacuna

Para não voltar a ser levantado:

- **Três hipóteses minhas foram refutadas por medição** e estão registadas como regressão a
  manter: colisão de `seq` no SSE depois de reconexão (`terminal`), ciclo de auto-disparo nos
  mutadores do `canvas`, e chaves de protótipo no `i18n` e no `edge`.
- **`@dxjs/charts` com dependência de terceiros** não é lacuna: é decisão escrita, com
  justificação técnica e isenção de orçamento declarada (`index.ts:9-11`).
- **Ausência de RBAC, de base de dados e de infra** não é lacuna: foi medido que não existem, e
  o `permissions.md` e o `deployment.md` documentam o que existe em vez disso.
- **ERD, OpenAPI e Data Master** foram **cortados a pedido do dono**, não omitidos.
