# Perguntas para validação — dxjs

> **Gerado:** 2026-12-14 (Fase 5, Revisor) · **Para:** angolar
> **Como responder:** escreva por baixo de cada pergunta, ou responda no chat pelo número.
> Nada aqui exige decisão imediata: **o dxjs está publicado e a correr**; isto é a lista do que
> uma reimplementação ou uma correcção precisa de saber.

São **39 lacunas 🔴** — 38 achados medidos contra o código, mais uma pergunta de domínio. Estão
agrupadas por aquilo que a resposta decide, não por pacote.

---

## Grupo A — «A aplicação acredita que está tudo bem quando não está»

As cinco mais sérias, porque nenhuma falha de forma visível.

### A1 · `@dxjs/forms` — um `refine` sem caminho é engolido e a forma submete (F130)

**Medido:** com uma *issue* `{path: [], message: "as palavras-passe não coincidem"}`, `errors`
fica `{}`, `isValid` é `true` e o `handleSubmit` **chamou** o `onValid`. A validação entre
campos é o motivo principal para usar um `refine`.

**Pergunta:** quer uma chave reservada para erros de formulário (por exemplo `_form`), que
bloqueie a submissão e possa ser mostrada acima dos campos?

**Resposta:**

### A2 · `@dxjs/seiva` — um erro de programação é marcado como «seguro de repetir» (F90)

**Medido:** `new TypeError("cfg.toUpperCase is not a function")` sai `kind: "network"`,
`retryable: true`. Uma camada de retentativa repete um defeito determinístico até desistir.

**Pergunta:** distinguir por `cause`, pela mensagem do `fetch`, ou embrulhar o erro já no
adaptador?

**Resposta:**

### A3 · `@dxjs/seiva` — a stream de eventos morre em silêncio (F91)

**Medido:** quando a stream rebenta a meio, as invalidações param, a stream **não é reaberta**
e o *handle* devolvido só tem `stop`. O pacote vende «the UI stays consistent with the backend
without polling».

**Pergunta:** expor `onError`/estado, reconectar como o SSE do `@dxjs/transport` já faz, ou as
duas coisas?

**Resposta:**

### A4 · `@dxjs/i18n` — texto no fallback, números no locale do motor (F143)

**Medido** com `locale: "xx-YY"` e `fallbackLocale: "pt-AO"`: o texto sai em português, mas
`n(1234.5)` dá `"1,234.5"` em vez de `"1 234,5"` e `currency` dá `"AOA 1,234.50"` em vez de
`"1 234,50 Kz"`. **Em facturação é um erro de três ordens de grandeza.**

**Pergunta:** passar `[locale, fallbackLocale]` ao `Intl`, que aceita lista? (resolve numa linha)

**Resposta:**

### A5 · `@dxjs/query` — `clear()` deixa a UI com dados do utilizador anterior (F98)

**Medido:** depois de `clear()`, um `invalidate` já não chega aos handles vivos e `q.data()`
continua a mostrar o valor velho, para sempre. O uso óbvio do `clear()` é o *logout*.

**Pergunta:** reatar os handles ao novo `Map`, ou marcá-los como inválidos?

**Resposta:**

---

## Grupo B — Desempenho medido que torna o pacote inútil onde é preciso

### B1 · `@dxjs/logs` — ingestão quadrática (F136)

**Medido:** 8000 linhas uma a uma custam **1757 ms** (modo `time`) / 499 ms (`arrival`); 8×
linhas ⇒ 65× tempo. A virtualização cumpre a sua parte; **a ingestão não deixa lá chegar**.

**Pergunta:** inserção ordenada + *buffer* circular?

**Resposta:**

### B2 · `@dxjs/terminal` — o `\r` cria uma linha sem tecto, com custo quadrático (F118)

**Medido:** 2000 pedaços `\rA descarregar N%` com `maxLines: 10` dão **1** linha de **36 890**
caracteres; 16 000 pedaços custam **2352 ms** contra 124 ms com `\n`. É o padrão de qualquer
`docker pull`.

**Pergunta:** tratar `\r` como «limpa a linha pendente» (uma linha de código)?

**Resposta:**

### B3 · `@dxjs/devtools` — o inspector é O(n²) (F106)

**Medido:** 8000 nós ⇒ **261 ms**, **273×** o caminho sem devtools. É numa aplicação grande que
se liga um inspector.

**Pergunta:** publicar por lote num microtask, ou expor o `Map` e um contador de versão?

**Resposta:**

### B4 · `@dxjs/openapi` — o portão anti-ReDoS não cobre três formas conhecidas (F67)

**Medido:** `((a+))+$` e `(a|a)*$` com **26 caracteres** não terminaram em 10 segundos; o padrão
do OWASP passa de 1,8 ms (n=20) a 462 ms (n=32). **O tecto de 2048 caracteres é irrelevante.**

**Pergunta:** limitar o **tempo** de execução (fatiar, `Worker`, motor linear) em vez de tentar
classificar o padrão?

**Resposta:**

---

## Grupo C — O que se perde entre pacotes

### C1 · A fronteira dos códigos de erro (F89 + F114) — **a lacuna D-L3**

**Medido:** o `@dxjs/edge` produz `GrpcError` com `code: number`; a tabela do `@dxjs/seiva` tem
chaves em **texto**. Com o código 7, 14, 5 ou 16 sai sempre `kind: "unknown"` e não retentável.
O teste que existe fabrica `{code: "unavailable"}` — **uma forma que nenhum adaptador do repo
produz**. Do outro lado, o `@dxjs/proto` perde por completo a informação de *client streaming*.

**Pergunta:** qual é a forma canónica de um erro de transporte no dxjs — código numérico,
string, ou os dois aceites na fronteira?

**Resposta:**

### C2 · `@dxjs/edge` — o streaming do `@dxjs/server` desaparece em Node (F42)

**Medido:** um handler que emite, espera 400 ms e emite deu **primeiro byte aos 442 ms** de
443 ms. Isto **anula o ADR 0011 neste caminho**, e é o caminho que o `@dxjs/dev` usa.

**Pergunta:** encaminhar o `ReadableStream` para o `res`? Há alguma razão para bufferizar?

**Resposta:**

### C3 · `@dxjs/jsx` — SVG não existe, nos tipos nem no runtime (F81)

**Medido:** `<svg><path/></svg>` sai em `…/1999/xhtml` nos dois elementos, com `viewbox`
minúsculo; e um descritor JSX **dentro** de um `<svg>` de `html\`…\`` também sai em xhtml, porque
o `renderOne` deita fora a flag `svg`. O `IntrinsicElements` **lista** `svg` e `path`.

**Pergunta:** levar o tratamento do ADR 0016 ao caminho JSX, ou tirar `svg`/`path` dos tipos?

**Resposta:**

### C4 · `@dxjs/jsx` — uma lista chaveada não se escreve em JSX (F82)

**Medido:** uma linha de `list()` que devolva `jsx("li", …)` faz o `render` lançar `TypeError`.
Quem autora só em JSX tem de descer a `html\`…\`` para as linhas.

**Pergunta:** aceitar descritores no `instantiate`, ou fechar o caminho com uma mensagem clara?

**Resposta:**

### C5 · `@dxjs/soap` — um pedido aninhado vira `[object Object]` (F63)

A assimetria é o ponto: a **resposta** tem codec substituível, o **pedido** não.

**Pergunta:** restringir o tipo do `Req` a valores planos, ou abrir um codec de pedido?

**Resposta:**

---

## Grupo D — Guardas pela metade

### D1 · `@dxjs/k8s` — a guarda L7 valida o `uid` e mais nada (F124 + F125)

**Medido:** um objecto com `uid` e sem `name` entra pelo `apply` e faz o `list()` lançar
**dentro de um `computed`**, durante a renderização; e `reset([{}])` lança à primeira. **O LIST
inicial vem da mesma API e do mesmo servidor que o watch, e só um tem guarda.**

**Pergunta:** aplicar a mesma guarda nos dois caminhos, incluindo os campos que a lista
desreferencia?

**Resposta:**

### D2 · `@dxjs/logs` — uma linha `fatal` desaparece (F137)

**Medido:** de quatro linhas com `info`, `fatal`, `trace` e `error`, o `lines()` devolve duas.
`fatal` é a linha mais importante que um sistema emite.

**Pergunta:** tratar um nível desconhecido como `error`, ou como `info` com aviso?

**Resposta:**

### D3 · `@dxjs/dev` — a guarda L4 ficou em metade das rotas (F26, F28)

O `/@app/` não re-verifica o caminho real; e instalado como dependência, o servidor recusa a
própria aplicação e serve o `node_modules`.

**Pergunta:** fechar as duas no dev server, ou declarar que o dev server é só para uso local?

**Resposta:**

### D4 · `@dxjs/transport` — o portão H4 protege `options.auth` mas não a credencial do adaptador (F15)

**Pergunta:** alargar o portão ao caminho do adaptador?

**Resposta:**

---

## Grupo E — Contratos escritos que o código não cumpre

| # | Achado | Pergunta | Resposta |
|---|---|---|---|
| E1 | **F107** — o comentário do `devtoolsPanel` documenta uma chamada que rende o código-fonte no ecrã (medido) | Apontar para `renderPanel`? | |
| E2 | **F31** — a omissão da `root` diverge entre o código e a sua própria documentação | Qual vale? | |
| E3 | **F21** — interpolação parcial de atributo: o cliente lança, o servidor cala-se | Alinhar em qual dos dois? | |
| E4 | **F23** — `ref` nunca é religado na hidratação, e vira atributo no DOM | É contrato ou defeito? | |
| E5 | **F56** — o realce da paleta aponta para os caracteres errados em turco/alemão (medido: «İta» em vez de «İst») | Casar sobre o texto original, ou normalizar antes? | |
| E6 | **F48** — a pré-visualização da ligação do `canvas` nunca é redesenhada (medido: 0 redesenhos) | Passar `mode`/`from`/`cursor` a signal? | |
| E7 | **F97** — na `query`, o último observador reescreve a política dos outros (medido) | Comparar e avisar, ignorar, ou incluir as opções na chave? | |
| E8 | **F131** — caminho numérico bloqueia a submissão sem mostrar nada (medido) | Juntar o caminho (`linhas.0.nome`), ou atribuir ao topo? | |
| E9 | **F142** — `setLocale` aceita `"pt_AO"` e só rebenta no formatador (medido) | Validar com `Intl.getCanonicalLocales`? Recusar e manter o anterior? | |
| E10 | **F12** — os `loader` do router correm **antes** das guardas | É intencional? | |
| E11 | **F14/F27/F29/F34/F20** — bloqueio sem `fallback` dá ecrã vazio; módulo sem `accept()` entra em ciclo de recarregamento; actualização a quente falhada é silenciosa; dois `AbortController` ligados a nada; o cliente de streaming apaga o `<template>` mesmo sem encontrar o slot | Quais entram? | |
| E12 | **F43/F44** — no `@dxjs/edge`, um `%` solto no `grpc-message` mata o processo e dois `Set-Cookie` colapsam num só (ambos medidos) | Confirmar as duas correcções? | |
| E13 | **F49** — `removeNode` e `load` do `canvas` escrevem dois signals sem `batch` (medido: efeito duas vezes) | Alinhar com a disciplina do `@dxjs/stream`? | |
| E14 | **F1** — o `searchTimer` do `dataTable` não é cancelado no teardown | Confirmar a correcção? | |

---

## Grupo F — Domínio (a única que o código não pode responder)

### F1 · Falta 4 de Janeiro no calendário pt-AO? (achado F2, lacuna D-L1)

O calendário de feriados de `pt-AO` do `@dxjs/ui` não inclui **4 de Janeiro (Dia dos Mártires
da Repressão Colonial)**. Não consigo determinar pelo código se é omissão ou decisão: o
conjunto de feriados oficiais de Angola é informação externa.

**Pergunta:** é para acrescentar? E há mais algum em falta na lista actual?

**Resposta:**

---

## Lacunas de documentação (não bloqueiam código)

| # | Lacuna | O que falta saber |
|---|---|---|
| D-L2 | `domain.md` — não há modelo de autorização nenhum no repo | Confirmar que é mesmo por desenho (a biblioteca não autentica) |
| D-L4 | `domain.md` — limites de domínio por confirmar | — |
| M-L1…M-L3 | `state-machines.md` — três máquinas inferidas de código sem enum declarado | Confirmar os nomes de estado que inventei para as descrever |
| P-L1…P-L4 | `permissions.md` — quatro capacidades sem portão identificado | — |
| I-L1…I-L4 | `integrations.md` — quatro integrações cujo contrato só existe do lado do consumidor | — |
| DP-L1/DP-L2 | `deployment.md` — o que o consumidor tem de fornecer (não há infra no repo) | — |
| SI-L1/SI-L2 | `spec-impact-matrix.md` — alcance de duas mudanças por medir | — |

---

## Adenda do Visor (2026-12-14, depois da revisão)

O Visor correu as aplicações de prova num browser real. Produziu **um achado novo** e **quatro
hipóteses refutadas**. A decisão que daqui saía já foi tomada:

> **F148 — o Escape não fecha o modal, o drawer nem a paleta de comandos do `@dxjs/ui`.**
> Medido em Chromium 158: o clique no fundo fecha, o Escape não. A causa está isolada — o foco
> nunca entra no overlay, por isso o `keydown` nasce fora da raiz que o ouve. Com o foco
> forçado para dentro, o Escape passa a fechar. Um utilizador de teclado fica preso.
>
> **DECIDIDO a 2026-12-14:** o foco vai para o **primeiro elemento focável do painel**. A
> alternativa — painel inteiro com `tabindex="-1"` — fica descartada. Única ressalva, que a
> decisão não cobria: num painel **sem** nenhum elemento focável o foco tem de ir para o
> painel, senão um `modal` só de texto continua a não fechar com Escape. Registado como
> excepção em T-23 e coberto pelo TT-22.
>
> Detalhe em [`ui/requirements.md`](ui/requirements.md#f148); correcção e testes em
> [`ui/tasks.md`](ui/tasks.md) (T-23, TT-19, TT-20, TT-22).

### Lacunas de interface levantadas 🔴

Não são perguntas, são ausências — registadas para que a documentação não aparente cobrir o que
não cobre:

| # | Lacuna |
|---|---|
| V-L1 | **Nenhuma tela do repositório mostra o caminho infeliz:** carregamento, vazio, erro de rede, ligação caída, reconexão |
| V-L2 | `canvas` e `forms` **desenham interface e não têm uma única imagem** — nenhum exemplo os põe num ecrã |
| V-L3 | Nenhuma aplicação de prova tem **rota, URL por vista ou histórico**; recarregar volta sempre ao início (não há router no monorepo) |
