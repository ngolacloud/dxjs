# `ui` — Tarefas de Implementação

> **Unit:** módulo `ui` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core`, `@dxjs/dom` (com o namespace SVG — ADR 0016) e `@dxjs/component`
- [ ] `ui.css` servido pela aplicação; o kit **não** injecta estilo
- [ ] Tecto de tamanho: **34816 B gzip**, com `sideEffects: false`
- [ ] 🔴 Resposta do dono sobre o 4 de Janeiro (F2) antes de fechar `holidays.ts`

## Tarefas

### Base

- [ ] **T-01** — `base.ts`: `Tone`, `Size`, `Maybe`, `read`, `cx`, `nextId`, `resolveSize`, `sizeClass`
  - Origem: `base.ts:14-26`
  - Pronto: `TIERS` de seis escalões; número fora de 1–6 **fixado**; `sizeClass("md") === ""`
  - Confiança: 🟢

- [ ] **T-02** — `theme.ts`: controlador de tema
  - Origem: `theme.ts:25-30, 42-46`
  - Pronto: `"system"` **remove** `data-theme`; `toggle()` trata `"system"` como início de claro→escuro (R8)
  - Confiança: 🟢

- [ ] **T-03** — `labels.ts`: resolução em três níveis e interpolação por `{name}`
  - Origem: `labels.ts:13-24, 463-478`
  - Pronto: chamada → registo → inglês; função nua **é** o resolvedor; chave explícita vence `resolve()`; `replace` idempotente; **sem importar o `@dxjs/i18n`** (R11–R14)
  - Confiança: 🟢

### Dados

- [ ] **T-04** — `visibleRange` como função pura exportada
  - Origem: `virtual.ts:32-49`
  - Pronto: as quatro linhas da fórmula; guarda `count === 0 || rowHeight <= 0`; `overscan` 4
  - Confiança: 🟢

- [ ] **T-05** — `virtualList` escrevendo dimensões pelo **CSSOM**
  - Origem: `virtual.ts:1-6, 74-83`
  - Pronto: `element.style.height = …`, **nunca** atributo `style`; funciona sob CSP estrita
  - Confiança: 🟢
  - ⚠️ É a única excepção ao contrato «só classes». Confundi-la parte o componente **ou** a CSP

- [ ] **T-06** — Pipeline do `dataTable`: `filtered` → `sorted` → `paged`
  - Origem: `index.ts:288-317`
  - Pronto: três `computed`, cada um a ler só o anterior; cópia antes de ordenar; `Math.min(page(), pageCount()-1)` **na leitura**
  - Confiança: 🟢

- [ ] **T-07** — Busca com *debounce* de 150 ms, com `<input>` não-controlado
  - Origem: `index.ts:216-219, 270-287`
  - Pronto: o texto aparece já; só o signal é adiado; `0` desliga (M10)
  - Confiança: 🟢
  - 🔴 **Acrescentar `onCleanup(() => clearTimeout(searchTimer))`** — é o F1

- [ ] **T-08** — Alinhamento por tipo e leitura de célula
  - Origem: `index.ts:241-248`, `tables.ts:90-97`
  - Pronto: numérico à direita salvo `align` explícito (R6)
  - Confiança: 🟢
  - 🟡 **Implementar uma vez só** — hoje está duplicado (F4)

- [ ] **T-09** — Selecção, com as **duas** semânticas documentadas
  - Origem: `index.ts:228-231`, `tables.ts:74-75, 156-160`
  - Pronto: `dataTable` alterna a **página corrente**; `tableList` alterna **todas** as linhas (R7)
  - Confiança: 🟢

- [ ] **T-10** — `tableList`, com o contrato distinto do `dataTable`
  - Origem: `tables.ts:226`
  - Pronto: ordena, **não** filtra nem pagina, e exporta `sorted()` (F5) — **documentar a diferença**
  - Confiança: 🟢

### Exportação

- [ ] **T-11** — `exportCsv` com anti-injecção de fórmulas
  - Origem: `export.ts:24-31`
  - Pronto: `FORMULA_TRIGGER = /^[=+\-@\t\r]/` ⇒ prefixo de apóstrofo **antes** das aspas RFC-4180 (H3)
  - Confiança: 🟢
  - ⚠️ Aspas **não** impedem o Excel de avaliar `=…`

- [ ] **T-12** — `exportXls` (HTML)
  - Origem: `export.ts:46-50`
  - Pronto: funciona; 🟡 emite `style="mso-number-format:General"` — **ficheiro descarregado, não a página**
  - Confiança: 🟢

- [ ] **T-13** — `exportXlsx`: `sheetXml` + `colLetter` + `zipStore`
  - Origem: `export.ts:57-110+, 84-95`
  - Pronto: numérico em `<v>`, texto em `inlineStr` com `xml:space="preserve"`; 0→A, 25→Z, 26→AA; zip **STORE** com CRC-32 IEEE e *offsets* certos; LibreOffice e Excel abrem como livro nativo
  - Confiança: 🟢

### Tempo

- [ ] **T-14** — `easterSunday` (Meeus/Jones/Butcher) em UTC
  - Origem: `holidays.ts:20-37`
  - Pronto: aritmética de inteiros, sem deriva de fuso
  - Confiança: 🟢

- [ ] **T-15** — `easterPlus` e as festas móveis
  - Origem: `holidays.ts:38-40`
  - Pronto: −47 Carnaval, −2 Sexta-feira Santa, +1 Segunda de Páscoa
  - Confiança: 🟢

- [ ] **T-16** — `REGISTRY` de feriados e `holidaysFor`
  - Origem: `holidays.ts:50-98`
  - Pronto: provedores `pt-AO`, `en`, `pt-PT`; resolução exacto → prefixo → `"en"` → `[]` (R3, R4)
  - Confiança: 🔴 — **depende da resposta sobre o 4 de Janeiro (F2)**

- [ ] **T-17** — `holidayIndex` sem duplicados
  - Origem: `holidays.ts:101-105`
  - Pronto: só a primeira ocorrência de cada data (R5)
  - Confiança: 🟢

### Composição e aspecto

- [ ] **T-18** — `appShell` com `topbar` **e** `search`
  - Origem: `index.ts:88-91, 118-120` · [ADR 0015](../adrs/0015-composicao-em-vez-de-exclusao-nas-fatias-do-appshell.md)
  - Pronto: ambos desenhados, `topbar` **primeiro**; cada um sozinho comporta-se como antes
  - Confiança: 🟢

- [ ] **T-19** — `descriptionList` com colunas exactas
  - Origem: `desclist.ts:1-6, 33-39`
  - Pronto: `columns: 2|3` dá **exactamente** isso; 3 → 2 abaixo de 1100 px → 1 abaixo de 760 px; o componente só põe `is-cols-N`
  - Confiança: 🟢
  - ⚠️ O `auto-fit minmax()` dava quatro num cartão largo e uma num estreito

- [ ] **T-20** — `ui.css` com os pares de contraste WCAG AA
  - Origem: `6fad4fb` · [ADR 0014](../adrs/0014-contraste-medido-por-teste.md)
  - Pronto: estados nos tons 700 no tema claro (selos 4,8–5,9:1; branco sobre o preenchimento > 5:1); `--dx-mut` `#5b6b7f` (4,97:1); *placeholder* `--dx-gray-500` (4,76:1); `--dx-neg-hover` como *token*
  - Confiança: 🟢

- [ ] **T-21** — Os restantes 30 ficheiros do kit
  - Origem: tabela de estrutura do `design.md`
  - Pronto: cada componente **só** alterna classes; `icon()` desenha (depende do namespace SVG do `dom`)
  - Confiança: 🟢

- [ ] **T-22** — Fechar fachada e portões
  - Origem: `index.ts` · `scripts/size.mjs:36`
  - Pronto: `gate:size` verde a 34816 B com `sideEffects: false`
  - Confiança: 🟢
  - 🟡 **Considerar extrair `appshell.ts` e `datatable.ts`**, deixando o `index.ts` como fachada pura

- [x] **T-23** — 🔴 **Dar foco ao overlay ao abrir, prendê-lo e devolvê-lo (F148)**
  - Origem: `feedback.ts:53` (`modal`), `overlay.ts` (`drawer`), `command.ts` (`commandPalette`)
  - **Decidido pelo dono a 2026-12-14: o foco vai para o primeiro elemento focável do painel.**
    A alternativa (painel com `tabindex="-1"`) fica descartada
  - Pronto: ao passar `open` a verdadeiro, o foco move-se para o **primeiro elemento focável do
    painel**; Tab e Shift+Tab circulam **dentro** do painel; ao fechar, o foco volta ao elemento
    que o abriu
  - Pronto também: **painel sem nenhum elemento focável** — nesse caso, e só nesse, o foco vai
    para o painel, que recebe `tabindex="-1"`. Sem esta saída o `modal` só de texto continuaria
    a não fechar com Escape
  - Pronto também: os três comentários deixam de prometer o que não cumprem, ou passam a cumpri-lo
  - Modelo a copiar: a `commandPalette` do `@dxjs/shell`, que já dá foco ao input e por isso **fecha com Escape**
  - Confiança: 🟢 (causa medida ao vivo, não deduzida)
  - **Fazer TT-19 e TT-20 ANTES**: os testes actuais não separam o defeito
  - **Feito (2026-12-14):** `packages/ui/src/focus.ts` (`overlayFocus`), ligado ao `modal`, ao
    `drawer` e à `commandPalette`; testes em `packages/ui/test/overlay-focus.test.ts`. Provado
    por mutantes: sem a correcção falham os 11 testes; com a descartada (foco sempre no painel)
    falham 3, entre eles o TT-22. Medido num Chromium real, na galeria: foco no «×» (modal,
    drawer) e na pesquisa (paleta), Tab avança e fica dentro, Escape fecha, e o foco volta ao
    botão que abriu
  - **Achado ao medir:** o `ref` corre quando o painel ainda pertence ao documento inerte do
    `<template>` (o `activeElement` dele é sempre `null`); guardar o `document` nesse momento
    prendia o Tab no primeiro elemento e não devolvia o foco. O happy-dom não adopta nós entre
    documentos, por isso só o browser o mostrou; o teste de regressão simula essa troca

- [ ] **T-24** — 🟡 **Reconciliar a escala de controlos (F149)**
  - Origem: `ui.css` (`:root`, `.dx-sz-md`, `--dx-ctl-h-sm`)
  - Pronto: ou `.dx-sz-md` passa a 34px/13px, ou os dois comentários deixam de dizer que a classe é igual à omissão. **Uma das duas, não nenhuma**
  - Pronto também: `--dx-ctl-h-sm: 30px` reconciliado com `.dx-sz-sm: 27px`, ou documentado como alias de outra geração
  - Confiança: 🟢 (medido num botão real: 34,00 px vs 32,00 px)

- [ ] **T-25** — 🟡 **Dar fallback a `--dx-tick-pct` (F150)**
  - Origem: `ui.css` (uso) e `numinputs.ts` (escrita)
  - Pronto: a propriedade passa a `var(--dx-tick-pct, 0%)` ou equivalente, como as outras dezasseis
  - Confiança: 🟢

## Tarefas de Teste

- [ ] **TT-01** — `=1+1` exportado sai como `'=1+1` (RF-11) — *o teste do H3*
- [ ] **TT-02** — Encolher o filtro **nunca** deixa a tabela numa página vazia (RF-10)
- [ ] **TT-03** — Dez teclas em rajada ⇒ **um** passe de filtro; o texto esteve sempre visível (RF-09, R2)
- [ ] **TT-04** — 🔴 Desmontar o `dataTable` a meio da escrita **não** dispara `applyQuery` depois (F1)
- [ ] **TT-05** — `rowHeight = 0` ⇒ `{start:0, end:0}` (RF-03)
- [ ] **TT-06** — Feriados de pt-AO de um ano concreto, as 12 datas (R3)
- [ ] **TT-07** — *Locale* sem provedor ⇒ `[]` sem erro (R4)
- [ ] **TT-08** — Dois feriados na mesma data ⇒ fica a primeira (R5)
- [ ] **TT-09** — Páscoa de vários anos contra tabela de referência (RF-04)
- [ ] **TT-10** — `.xlsx` gerado abre no LibreOffice como livro nativo (RF-06)
- [ ] **TT-11** — `colLetter`: 0→A, 25→Z, 26→AA (RF-08)
- [ ] **TT-12** — Tema `"system"` **remove** `data-theme` (R8)
- [ ] **TT-13** — `appShell` com ambos: presentes **e** na ordem certa, por `compareDocumentPosition` — **não por contagem** (R10)
- [ ] **TT-14** — `descriptionList({columns:3})` dá três colunas acima de 1100 px (R9)
- [ ] **TT-15** — `contrast.test.ts`: cada par lido do `ui.css` acima do mínimo AA (RF-15)
- [ ] **TT-16** — Selecção: `dataTable` só a página, `tableList` todas (R7)
- [ ] **TT-17** — Nenhum `style=` inline em todo o `src`, salvo o CSSOM do `virtualList` (RF-01)
- [ ] **TT-18** — `icon()` desenha (regressão do namespace SVG, `5a9b725`)
- [x] **TT-19** — 🔴 **F148, o teste que falta:** abrir o `modal` por um botão **fora** dele e disparar o `keydown` de Escape **a partir do `document.activeElement`**, não da raiz. Hoje passa a vermelho. Os seis testes de Escape do pacote (`overlay.test.ts:89`, `command.test.ts:152`, `sheet.test.ts:59`, …) usam `key(root, "Escape")`, que contorna exactamente o passo partido
- [ ] **TT-21** — 🟡 **F149:** um botão sem classe e um com `dx-sz-md` têm a **mesma** altura medida
- [x] **TT-20** — 🔴 **F148, o invariante:** depois de `open` passar a verdadeiro, `root.contains(document.activeElement)` é verdadeiro no `modal`, no `drawer` e na `commandPalette`; depois de fechar, o foco está de volta no elemento que abriu
- [x] **TT-22** — 🔴 **F148, a decisão do dono:** depois de abrir, `document.activeElement` é o
  **primeiro** elemento focável na ordem do documento dentro do painel — não o painel. E num
  painel **sem** nenhum focável (um `modal` só de texto), o foco é o painel e
  `panel.tabIndex === -1`. Este é o teste que distingue as duas correcções: passa com a
  escolhida e falha com a descartada

## Ordem Sugerida

1. **T-01 → T-02 → T-03** — base, tema, rótulos: tudo o resto os usa.
2. **T-04 → T-05** — virtualização. **TT-05 antes de T-04.**
3. **T-06 → T-07 → T-08 → T-09** — o `dataTable`. **TT-02 e TT-04 antes de T-07**: a fuga do temporizador só aparece em teste de desmontagem.
4. **T-11 → T-13** — exportação. **TT-01 antes de T-11.**
5. **T-14 → T-17** — tempo. **Parar em T-16 à espera da resposta sobre F2.**
6. **T-18 → T-20** — composição e aspecto. **TT-13 e TT-15 antes.**
7. **T-10, T-21** — `tableList` e os restantes componentes.
8. **T-22** — fecho e portão.

8.5. **T-23** — foco e Escape nos overlays. **TT-19, TT-20 e TT-22 antes**, e podem entrar em
   qualquer altura: não dependem de nada do resto da lista. A forma da correcção já está
   decidida (primeiro elemento focável do painel), por isso nada aqui espera por resposta.

**Bloqueios:** T-16 depende de uma resposta do dono (F2). T-21 depende do namespace SVG
do `@dxjs/dom` (sem ele, nenhum `icon()` desenha). T-22 é o último.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F2 — 4 de Janeiro (Dia dos Mártires da Repressão Colonial)** não consta das 12 datas de pt-AO. Se for feriado nacional oficial, **o calendário da consola erra um dia por ano** | É feriado nacional? Qual é a fonte oficial a citar na spec? |
| 🔴 1b | **F148 — Escape não fecha modal, drawer nem commandPalette:** o foco nunca entra no overlay. Um utilizador de teclado fica preso. **Não é pergunta: é defeito medido** | Nenhuma. Confirmar só a forma da correcção: foco no primeiro focável, ou no painel com `tabindex="-1"`? |
| 🔴 2 | **F1 — `searchTimer` sem `onCleanup`:** um `setTimeout` pendente escreve em signals de um âmbito já disposto | Correcção simples; confirmar com teste de desmontagem antes de fechar |
| 🟡 3 | **F4/F5 — duplicação e divergência de contrato** entre `dataTable` e `tableList` | Unificar, ou documentar a diferença como intencional? |
| 🟡 4 | **Arquitectura:** `index.ts` é fachada **e** implementação de 6 componentes | Extrair `appshell.ts` e `datatable.ts`? |
