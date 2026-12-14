# Análise de Código — dxjs

> Gerada pelo **Arqueólogo** (Reversa 1.3.7). Nível: `detalhado`. Organização das specs: `module`.
> Um capítulo por workspace `@dxjs/*`, pela ordem de peso de código.
> Escala: 🟢 CONFIRMADO (lido no ficheiro e na linha citada) · 🟡 INFERIDO · 🔴 LACUNA

| Módulo | Linhas | Estado da escavação |
|---|---:|---|
| `ui` | 6 603 | ✅ 2026-12-13 |
| `transport` | 1 277 | ✅ 2026-12-13 |
| `server` | 858 | ✅ 2026-12-13 |
| `dom` | 776 | ✅ 2026-12-13 |
| `dev` | 565 | ✅ 2026-12-14 |
| `stream` | 551 | ✅ 2026-12-14 |
| `core` | 500 | ✅ 2026-12-13 |
| `component` | 497 | ✅ 2026-12-13 |
| `edge` | 452 | ✅ 2026-12-14 |
| `canvas` | 449 | ✅ 2026-12-14 |
| `shell` | 334 | ✅ 2026-12-14 |
| `soap` | 297 | ✅ 2026-12-14 |
| `openapi` | 268 | ✅ 2026-12-14 |
| `charts` | 262 | ✅ 2026-12-14 |
| `jsx` | 248 | ✅ 2026-12-14 |
| `seiva` | 236 | ✅ 2026-12-14 |
| `query` | 222 | ✅ 2026-12-14 |
| `devtools` | 164 | ✅ 2026-12-14 |
| `proto` | 155 | ✅ 2026-12-14 |
| `terminal` | 145 | ✅ 2026-12-14 |
| `k8s` | 130 | ✅ 2026-12-14 |
| `forms` | 119 | ✅ 2026-12-14 |
| `logs` | 119 | ✅ 2026-12-14 |
| `i18n` | 115 | ✅ 2026-12-14 |

---

# 1. Módulo `ui` — `@dxjs/ui`

**Caminho:** `packages/ui` · **38 ficheiros**, 6 603 linhas de `src` (43 % do código do monorepo), 37 ficheiros de teste.
**Depende de:** `@dxjs/core`, `@dxjs/dom`, `@dxjs/component`. **É usado por:** `@dxjs/k8s`, `@dxjs/logs`. 🟢
**Complexidade:** alta.

## 1.1 Propósito e contrato de desenho

Kit de componentes com estilo para a consola NgolaCloud/Seiva. O contrato que atravessa os 38 ficheiros está escrito no cabeçalho do `index.ts` e é verificável em cada um deles: **os componentes só alternam classes CSS**; o aspecto vive no `ui.css` servido. Daí decorre tudo o resto — nada de `style=` inline, nada de `eval`, saída escapada pelos *sinks* seguros do `@dxjs/dom`, teardown determinístico pela árvore de owners do `@dxjs/core`. 🟢 `packages/ui/src/index.ts:1-6`

A excepção é deliberada e documentada: o `virtualList` **escreve dimensões pelo CSSOM** (`element.style.height = …`), porque uma CSP estrita restringe o atributo `style` em HTML mas **não** a manipulação de estilo por JavaScript. 🟢 `virtual.ts:1-6`, `virtual.ts:74-83` Esta distinção é a peça mais subtil do módulo e qualquer revisão futura que a confunda parte o componente ou a CSP.

## 1.2 Estrutura interna

| Camada | Ficheiros | Papel |
|---|---|---|
| Base | `base.ts` (41), `theme.ts` (48) | tipos partilhados (`Tone`, `Size`, `Maybe`), helpers (`read`, `cx`, `nextId`, `sizeClass`), controlador de tema |
| Fachada | `index.ts` (457) | re-exporta 29 módulos com `export *` **e** define `appShell`, `statCard`, `statGrid`, `card`, `pill`, `dataTable` |
| Tradução | `labels.ts` (476) | dicionário de rótulos, `setUiLabels`, `uiLabel`, `uiWeekdayNames` |
| Dados | `tables.ts`, `export.ts`, `virtual.ts`, `pagination.ts`, `searchfilter.ts`, `desclist.ts`, `metrics.ts`, `sparkline.ts` | grelhas, exportação, virtualização, KPIs |
| Tempo | `calendar.ts`, `holidays.ts`, `pickers.ts`, `timepicker.ts`, `gantt.ts`, `planner.ts` | calendário, feriados, selectores |
| Sobreposições | `overlay.ts`, `popover.ts`, `sheet.ts`, `command.ts`, `disclosure.ts`, `feedback.ts` | modais, gavetas, paleta de comandos, toasts |
| Navegação | `nav.ts`, `mobilenav.ts`, `layout.ts`, `tree.ts`, `touch.ts` | navegação desktop e móvel |
| Restantes | `controls.ts`, `numinputs.ts`, `upload.ts`, `media.ts`, `map.ts`, `rating.ts`, `kanban.ts`, `taskpanel.ts`, `icons.ts` | controlos e widgets |

🟡 **Observação de arquitectura:** o `index.ts` acumula dois papéis — é a fachada de re-exportação **e** o ficheiro de implementação de 6 componentes centrais, incluindo o `dataTable`, que é o mais complexo do kit. Um `appshell.ts` e um `datatable.ts` deixariam o `index.ts` como fachada pura. Fica registado para o `/reversa-refactor`, não é defeito.

## 1.3 Algoritmos não triviais

### A1. Janela de virtualização — `visibleRange`

Matemática pura de janela, **exportada de propósito para ser testável sem motor de layout**: 🟢 `virtual.ts:32-49`

```
first   = floor(scrollTop / rowHeight)
visible = ceil(viewportHeight / rowHeight)
start   = max(0, first - overscan)
end     = min(count, first + visible + overscan)
```

Guarda de entrada: `count === 0 || rowHeight <= 0` devolve `{start: 0, end: 0}` em vez de dividir por zero. 🟢 `virtual.ts:43` O `overscan` por omissão é 4 linhas acima e abaixo. Com altura de linha fixa (v1 declarada), 100 000 linhas mantêm uma mão-cheia de nós no DOM.

### A2. Computus de Páscoa — `easterSunday`

Algoritmo **Meeus/Jones/Butcher** (gregoriano anónimo), inteiro em aritmética de inteiros, devolvido em UTC para não sofrer deriva de fuso. 🟢 `holidays.ts:20-37` Sobre ele assenta `easterPlus(year, offset)`, que dá as festas móveis: −47 Carnaval, −2 Sexta-feira Santa, +1 Segunda-feira de Páscoa. 🟢 `holidays.ts:38-40`

### A3. Escritor de `.xlsx` sem dependências

Gera **OOXML mínimo mas real**: `sheetXml` escreve as células (numéricas como `<v>`, texto como `inlineStr` com `xml:space="preserve"`), `colLetter` converte índice em letra de coluna (0→A, 25→Z, 26→AA, por divisão sucessiva com ajuste `-1`), e `zipStore` monta um zip **STORE** (sem compressão) com CRC-32 IEEE correcto e *offsets* certos, para que o LibreOffice e o Excel abram o ficheiro como livro nativo. 🟢 `export.ts:57-110+` A tabela de CRC-32 é construída uma vez, num IIFE de módulo. 🟢 `export.ts:84-95`

### A4. Pipeline do `dataTable`: filtrar → ordenar → paginar

Três `computed` encadeados, cada um a ler só o anterior: 🟢 `index.ts:288-317`

- `filtered`: busca sem distinção de maiúsculas sobre **todas** as colunas (`columns.some(... includes(q))`) — custo O(n·m).
- `sorted`: cópia antes de ordenar (`[...rows].sort`), numérico por subtracção e texto por `localeCompare`, direcção por `dir = sortDesc() ? -1 : 1`.
- `paged`: `Math.min(page(), pageCount() - 1)` — **o número da página é fixado ao máximo a cada leitura**, logo encolher o conjunto filtrado nunca deixa a tabela numa página vazia.

### A5. Normalização de tamanho

`Size` aceita o nome do escalão (`xs`…`xxl`) **ou** o alias numérico 1–6. `resolveSize` faz `TIERS[min(6, max(1, s)) - 1] ?? "md"` — um número fora de 1–6 é fixado em vez de rebentar — e `sizeClass` devolve `""` para `md`, para que a regra base do CSS se aplique sem classe. 🟢 `base.ts:14-26`

## 1.4 Regras de negócio embutidas

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R1 | **Anti-injecção de fórmulas em CSV (CWE-1236).** Um valor começado por `= + - @ TAB CR` é prefixado com apóstrofo antes das aspas RFC-4180, porque aspas não impedem o Excel de avaliar `=…`. | `export.ts:24-31` | 🟢 |
| R2 | **Busca com *debounce* de 150 ms** no `dataTable`, para que uma rajada de teclas coalesça num só passe do filtro O(n·m); `0` desliga. O `<input>` é não-controlado, logo o texto aparece já — só o signal `query` é adiado. Atribuída à auditoria como **M10**. | `index.ts:216-219`, `index.ts:270-287` | 🟢 |
| R3 | **Calendário de feriados de Angola** com 12 datas: Ano Novo, Início da Luta Armada (4 Fev), Carnaval, Dia Internacional da Mulher, Libertação da África Austral (23 Mar), Sexta-feira Santa, Paz e Reconciliação (4 Abr), Dia do Trabalhador, Fundador da Nação (17 Set), Finados, Independência Nacional (11 Nov), Natal e da Família. | `holidays.ts:52-65` | 🟢 |
| R4 | **Resolução de locale dos feriados:** locale exacto → prefixo de língua → `"en"`; se nada casar devolve `[]` sem erro. | `holidays.ts:92-98` | 🟢 |
| R5 | **Índice de feriados sem duplicados:** `holidayIndex` só escreve a primeira ocorrência de cada data (`if (!m.has(h.date))`), logo dois feriados no mesmo dia não se sobrepõem. | `holidays.ts:101-105` | 🟢 |
| R6 | **Numérico implica alinhamento à direita**, salvo `align` explícito — em `dataTable` e em `tableList`, com a mesma função duplicada nos dois ficheiros. | `index.ts:244-248`, `tables.ts:93-97` | 🟢 |
| R7 | **Selecção:** no `dataTable` a caixa do cabeçalho alterna **a página corrente**; no `tableList` alterna **todas as linhas**. Comportamento diferente, documentado nos dois sítios. | `index.ts:228-231`, `tables.ts:74-75`, `tables.ts:156-160` | 🟢 |
| R8 | **Tema:** `"system"` **remove** o atributo `data-theme` para que a preferência do sistema operativo ganhe; `toggle()` trata `"system"` como início de claro→escuro. | `theme.ts:25-30`, `theme.ts:42-46` | 🟢 |
| R9 | **Grelha da `descriptionList` degrada por largura:** 3 colunas → 2 abaixo de 1100 px → 1 abaixo de 760 px; a decisão vive no CSS, o componente só põe `is-cols-N`. | `desclist.ts:1-6`, `desclist.ts:33-39` | 🟢 |
| R10 | **`topbar` e `search` não são alternativas** no `appShell`: o `topbar` é desenhado antes da busca e, sozinho, ocupa o lugar dela. Corrigido em `c8b3c07` (PR #20), o commit mais recente do repositório. | `index.ts:88-91`, `index.ts:118-120` | 🟢 |
| R11 | **Resolução de rótulos em três níveis:** `labels` da chamada → registo (`setUiLabels`) → inglês por omissão. Uma função nua **é** o resolvedor; num objecto, a chave escrita por extenso ganha ao `resolve()` — explícito vence genérico. | `labels.ts:463-478` | 🟢 |
| R12 | **Interpolação por substituição de `{name}`**, nunca por compilação de template: sem `eval`, sem `new Function` — é o que a mantém sob CSP estrita. A reaplicação do `replace` sobre a resposta de um resolvedor é idempotente. | `labels.ts:17-19`, `labels.ts:470-476` | 🟢 |
| R13 | **Mudar de língua a meio da sessão não exige remontar:** o registo é um signal do `@dxjs/core` e os componentes leem os rótulos dentro de *thunks*, logo cada binding que leu um rótulo re-deriva sozinho. | `labels.ts:13-15` | 🟢 |
| R14 | **Custo zero quando não se traduz:** o `labels.ts` **não** importa o `@dxjs/i18n`; o pacote mantém as suas três dependências. A ponte para o `@dxjs/i18n` é uma linha escrita pela aplicação. | `labels.ts:21-24` | 🟢 |

## 1.5 Achados para triagem 🟡🔴

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F1 | **O `searchTimer` do `dataTable` não é cancelado no teardown.** Não há `onCleanup(() => clearTimeout(searchTimer))`; um `setTimeout` pendente dispara `applyQuery` depois de o componente ser desmontado. | `index.ts:280-287` | Escreve em signals de um scope já disposto. Candidato a bug real, a confirmar com teste de desmontagem a meio da escrita. 🔴 |
| F2 | **Falta 4 de Janeiro no calendário pt-AO?** A lista tem 12 datas e não inclui o Dia dos Mártires da Repressão Colonial. | `holidays.ts:52-65` | Se for feriado nacional oficial, o calendário da consola erra um dia por ano. **Pergunta ao humano**, não é afirmação. 🔴 |
| F3 | **`toXls` emite `style="mso-number-format:General"`** — um atributo `style` inline no HTML exportado. | `export.ts:46-50` | Não viola a CSP da aplicação (é um ficheiro descarregado, não a página), e o portão `no-eval` só procura `on*=`, `eval(`, `new Function`, `document.write` e `.innerHTML =`. Registar para que ninguém o leia como violação. 🟡 |
| F4 | **Alinhamento e leitura de célula duplicados** entre `index.ts` (`cellValue`, `alignClass`) e `tables.ts` (`listCell`, `listAlign`): mesma lógica, duas cópias. | `index.ts:241-248`, `tables.ts:90-97` | Divergem em silêncio quando uma só for corrigida. Material para `/reversa-refactor`. 🟡 |
| F5 | **`tableList` ordena mas não filtra nem pagina**, e exporta `sorted()`; o `dataTable` exporta a vista filtrada+ordenada. | `tables.ts:226`, `index.ts:226` | Diferença de contrato entre os dois componentes de tabela, a documentar na spec. 🟡 |
| F149 | **O tamanho «md» por omissão e a classe `.dx-sz-md` dão controlos diferentes.** O `:root` define `--dx-ctl-h: 34px` / `--dx-ctl-pad-x: 13px`; `.dx-sz-md` define `32px` / `12px`. Dois comentários afirmam o contrário («md is the default (no class)», «md = the :root default»). **Medido** num botão real: 34,00 px sem classe, 32,00 px com `dx-sz-md`. | `ui.css` (`:root` e `.dx-sz-md`) (medido) | Pela API não se alcança — `sizeClass()` devolve `""` para `"md"` e nunca emite a classe (`base.ts:23-26`). Mas o `ui.css` é contrato público e a console de prova já escreve classes à mão: dois botões lado a lado, um com a classe e outro sem, ficam 2 px desalinhados. O alias legado `--dx-ctl-h-sm: 30px` também não bate com `.dx-sz-sm: 27px`. 🟡 |
| F150 | **`--dx-tick-pct` é a única das 17 variáveis de execução sem valor de recurso.** As outras dezasseis são usadas como `var(--dx-x, <fallback>)`; esta não. | `ui.css` (uso) vs `numinputs.ts` (escrita) (medido) | Se o `numinputs.ts` não correr — SSR antes da hidratação, erro a meio do módulo — a propriedade que a usa fica inválida e o traço da escala não desenha. As outras degradam-se para um valor razoável. 🟡 |
| F148 | **Escape não fecha o `modal`, o `drawer` nem a `commandPalette`.** Os três põem o `@keydown` na raiz do backdrop, que não é focável, e nenhum chama `focus()` ao abrir: num browser o evento nasce no `activeElement` (o botão que abriu, fora da raiz) e nunca sobe por ela. Os três comentários prometem «Esc + backdrop click call onClose». | `feedback.ts:51-70`, `overlay.ts`, `command.ts:39,102` | **Medido ao vivo** em Chromium 158 pelo Visor, não deduzido: clique no fundo fecha, Escape não; com o foco forçado para `.dx-modal-x` o Escape passa a fechar. Contraprova: a `commandPalette` do `@dxjs/shell` fecha, porque dá foco ao input. Os 6 testes de Escape do pacote usam `key(root,"Escape")` e contornam o passo partido; o `modal` nem esse tem. Utilizador de teclado fica preso. **Correcção decidida pelo dono a 2026-12-14: foco no primeiro elemento focável do painel** (painel sem focável nenhum é a excepção, e aí recebe `tabindex="-1"`). 🔴 |

## 1.6 Metadados e constantes de domínio

| Constante | Valor | Local |
|---|---|---|
| `TIERS` | `["xs","sm","md","lg","xl","xxl"]` | `base.ts:14` |
| `FORMULA_TRIGGER` | `/^[=+\-@\t\r]/` | `export.ts:29` |
| `FORMAT_LABELS` | `{csv: exportCsv, xls: exportXls, xlsx: exportXlsx}` | `tables.ts:13` |
| `DAY` | `86400000` (ms) | `holidays.ts:18` |
| `REGISTRY` | provedores de feriados: `pt-AO`, `en`, `pt-PT` | `holidays.ts:50-85` |
| `CRC_TABLE` | tabela CRC-32 IEEE, 256 entradas, construída uma vez | `export.ts:84-95` |
| *debounce* da busca | 150 ms (0 desliga) | `index.ts:218` |
| `pageSize` por omissão | 10 | `index.ts:267` |
| `overscan` por omissão | 4 linhas | `virtual.ts:57` |

Não há *feature flags* nem parâmetros por ambiente neste módulo: tudo é configuração por chamada, com valores por omissão no código. 🟢

---

# 2. Módulo `core` — `@dxjs/core`

**Caminho:** `packages/core` · 3 ficheiros, 500 linhas (`graph.ts` 430, `context.ts` 47, `index.ts` 23), 4 ficheiros de teste.
**Depende de:** nada. **É usado por:** 18 dos 24 pacotes. 🟢 **Complexidade:** alta (densidade, não tamanho).

## 2.1 O modelo: push-pull com coloração

Sistema reactivo **push-pull** ao estilo Solid/«reactively»: a escrita num signal **empurra** invalidação (marca observadores), os valores são **puxados** preguiçosamente, e a validação usa uma coloração de três estados para que um efeito só volte a correr quando o **valor** de uma dependência mudou de facto — é isto que o torna *glitch-free*. 🟢 `graph.ts:1-10`

| Estado | Valor | Significado |
|---|---:|---|
| `CLEAN` | 0 | validado, nada a fazer |
| `CHECK` | 1 | *pode* ter mudado — é preciso validar as fontes |
| `DIRTY` | 2 | mudou de certeza — recalcular |

As regras duras estão escritas no cabeçalho e são verificáveis no ficheiro: sem `eval`/`new Function`, sem globais no `window` (o `Listener`, o `CurrentScope`, a `queue` e o `batchDepth` são todos de âmbito de módulo), teardown determinístico e **nenhuma sequenciação por `setTimeout`**. 🟢 `graph.ts:8-10`, `graph.ts:98-103`

## 2.2 Algoritmos

### A6. Invalidação (fase push) — `markStale`

```
se node.state < state:
    wasClean = (state era CLEAN)
    node.state = state
    se wasClean:
        se é efeito        → enqueue(node)
        senão              → propaga CHECK aos observadores
```

A guarda `wasClean` é o que impede a propagação exponencial: um nó já marcado não volta a espalhar. 🟢 `graph.ts:163-173`

### A7. Validação (fase pull) — `updateIfNecessary`

Em `CHECK`, percorre as fontes e valida cada *computed*; se a validação de uma fonte escalar **este** nó para `DIRTY` — o que acontece por escrita aliasada dentro de `update` —, interrompe o ciclo. O código alarga deliberadamente o tipo (`(node.state as State) === DIRTY`) porque o estreitamento de fluxo do TypeScript não consegue ver essa mutação à distância. 🟢 `graph.ts:188-199`

### A8. Recomputação — `update`

```mermaid
flowchart TD
    A["update(node)"] --> B["cleanupNode(node, false)<br/>corre cleanups e desliga fontes antigas"]
    B --> C["guarda Listener/CurrentScope<br/>e aponta os dois a node"]
    C --> D["result = node.fn()"]
    D -- "lançou" --> E["dispõe os filhos criados antes do throw<br/>← um erro TRATADO não deixa efeitos órfãos"]
    E --> F{"há onError na subida da árvore?"}
    F -- "sim" --> G["corre os handlers untracked"]
    F -- "não" --> H["re-lança ao chamador"]
    D -- "correu" --> I{"é efeito?"}
    I -- "sim" --> J["se devolveu função → guarda como cleanup"]
    I -- "não" --> K{"!init ou valor diferente?"}
    K -- "sim" --> L["grava valor, init = true<br/>escala observadores DIRECTAMENTE a DIRTY"]
    K -- "não" --> M["nada: o valor não mudou → ninguém re-corre"]
```

O ponto fino está em L: os observadores já estão em `CHECK` desde a fase push, por isso a escalada para `DIRTY` é feita por atribuição directa, **sem** re-propagar nem reagendar. 🟢 `graph.ts:236-240`

### A9. Escalonador — `flush` com isolamento por efeito

Cada efeito corre dentro do seu próprio `try/catch`; a fila é drenada **até ao fim** e só depois o **primeiro** erro não tratado é relançado. O comentário explica porquê, e é uma lição que vale ouro: se um efeito que rebenta abortasse o `flush`, os efeitos atrás dele ficariam com `queued = true` e `DIRTY` para sempre, e cada `markStale`/`enqueue` futuro passaria a não fazer nada — **congelamento permanente**. 🟢 `graph.ts:286-325`

Tecto de segurança: `LOOP_LIMIT = 1 000 000` iterações, acima do qual lança `"dxjs: potential infinite update loop"`. 🟢 `graph.ts:285`, `graph.ts:302`

### A10. Injecção de dependências por âmbito de construção

`provide(ctx, value, fn)` empurra o valor numa pilha por contexto (um `Map` de âmbito de módulo, nunca no `window`), corre `fn` **sincronamente** e tira da pilha no `finally`; `inject` lê o topo, ou o valor por omissão. 🟢 `context.ts:16-47` Funciona porque um componente dxjs **corre uma só vez**: o contexto é resolvido durante essa construção síncrona, e o valor capturado fica estável para a vida do componente. 🟢 `context.ts:3-8`

## 2.3 Regras de comportamento

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R15 | **Igualdade por `Object.is`** por omissão; `equals: false` desliga a memoização e faz cada escrita notificar. | `graph.ts:111-116`, `:28-31` | 🟢 |
| R16 | **Uma escrita só notifica se o valor mudou:** `writeNode` devolve o valor antigo e não marca ninguém quando `equals` diz que é igual. | `graph.ts:155-162` | 🟢 |
| R17 | **A forma de chamada do signal trata função como actualizador:** `s(v => v+1)` deriva do anterior. Para guardar uma função **dentro** do signal é preciso `s.set(fn)`, que nunca a interpreta. | `graph.ts:334-352` | 🟢 |
| R18 | **`peek()` lê sem criar dependência**; `untrack(fn)` faz o mesmo para um bloco. | `graph.ts:351`, `:389-398` | 🟢 |
| R19 | **Um efeito criado dentro de um `batch` é enfileirado, não corrido** — as suas dependências só são recolhidas no `flush`. Fora de batch corre já, de propósito, «to collect deps». | `graph.ts:366-375` | 🟢 |
| R20 | **Fronteira de erro é por dono, não por tipo:** `onError` regista no scope corrente e a subida é pela árvore de owners (`parent`), correndo os handlers *untracked*. Sem handler, o erro é relançado. | `graph.ts:246-262`, `:410-416` | 🟢 |
| R21 | **`createRoot` também desliga o rastreio:** põe `Listener = null` ao entrar. É por isso que construir algo dentro de um root não subscreve o chamador — propriedade de que o `@dxjs/dom` depende para as linhas de lista. | `graph.ts:418-430` | 🟢 |
| R22 | **Instrumentação de custo zero:** sem inspector instalado nenhum nó aloca `InspectNode`; o caminho quente é uma verificação de `null`. O `withoutInspector` esconde uma subárvore inteira por herança do `ignored`. | `graph.ts:66-96`, `:132-135` | 🟢 |

## 2.4 Achados 🟡🔴

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F6 | **Conjunto de dependências truncado quando um efeito lança.** Uma corrida parcial só registou as fontes lidas até ao `throw`; o próprio código assume o limite e remete para «report L6». | `graph.ts:218-230` | Um efeito que trata o erro pode ficar subscrito a menos fontes do que devia e não voltar a correr. Limite conhecido, não defeito novo. 🟡 |
| F7 | **O erro de um efeito sobe ao autor da escrita.** Como o `flush` relança o primeiro erro não tratado, quem chamou `signal.set()` recebe uma excepção vinda de um efeito que nem conhece. | `graph.ts:320-324` | É desenho deliberado (igual ao Solid), mas tem de constar da spec: escrever num signal pode lançar. 🟡 |
| F8 | **`s(fn)` como actualizador é uma armadilha de API** para quem queira guardar uma função num signal. Está documentado no tipo, não no runtime. | `graph.ts:18-22`, `:344-348` | Falha silenciosa: guarda-se o resultado em vez da função. Candidato a nota na spec. 🟡 |

---

# 3. Módulo `dom` — `@dxjs/dom`

**Caminho:** `packages/dom` · 4 ficheiros, 776 linhas (`dom.ts` 486, `async.ts` 222, `escape.ts` 61, `index.ts` 7), 8 ficheiros de teste.
**Depende de:** `@dxjs/core`. **É usado por:** 10 pacotes. 🟢 **Complexidade:** alta.

## 3.1 O contrato de segurança, em cinco linhas

`html` é um *tagged template* compilado **uma vez** para um `<template>`. Esse é **o único `innerHTML` do motor**, e corre sobre literais de código do programador — nunca sobre dados — por isso não é vector de XSS nem viola a CSP. Os valores em tempo de execução entram só por *sinks* seguros: 🟢 `dom.ts:1-13`

| Forma | Sink | Escapa? |
|---|---|---|
| filho de texto | `textContent` / `createTextNode` | intrinsecamente |
| `attr=${}` | `setAttribute` | intrinsecamente |
| `.prop=${}` | propriedade do elemento | — (recusa propriedades de HTML cru) |
| `?attr=${}` | `toggleAttribute` | booleano |
| `@event=${}` | `addEventListener` | **nunca** um `on*=` inline |

## 3.2 Algoritmos

### A11. Decidir contexto por varrimento — `scanContexts`

Máquina de estados minúscula (dentro/fora de tag, dentro de aspas) que, para cada interpolação, decide se ela cai num atributo ou em texto. O resultado escolhe o marcador: `__dxm_attr__` (texto) ou `<!--dxm-->` (comentário). 🟢 `dom.ts:78-100`

### A12. Compilação com cache por call-site

`WeakMap<TemplateStringsArray, HTMLTemplateElement>` — a identidade do array de literais **é** a chave, logo cada local de chamada compila uma vez e a entrada morre com o código. Há **duas** caches, porque o mesmo literal parseado sob um pai SVG precisa de ser embrulhado em `<svg>` para nascer no namespace certo. 🟢 `dom.ts:66-124`

### A13. Reconciliador de lista com chave

```mermaid
flowchart TD
    A["effect: arr = items()"] --> B["para cada item: k = key(item, i)"]
    B --> C{"rows.has(k)?"}
    C -- "sim" --> D["reaproveita a Instance — nós mantêm identidade"]
    C -- "não" --> E["buildRow: createRoot próprio"]
    D --> F["ordered.push(row)"]
    E --> F
    F --> G["remove as chaves que já não aparecem<br/>dispose + removeChild"]
    G --> H["reordena: insertBefore(n, anchor) por ordem"]
```

Duas subtilezas que explicam porque é assim e não mais simples: 🟢 `dom.ts:366-425`

1. **Cada linha vive no seu próprio `createRoot`.** Se as ligações da linha fossem criadas directamente dentro do efeito da lista, pertenceriam a esse efeito — e um efeito dispõe tudo o que possui sempre que volta a correr, por isso a primeira alteração à lista mataria as ligações das linhas que ficam.
2. **O `createRoot` corre o `render` sem rastreio** (põe `Listener = null`, R21), logo ler um signal ao construir uma linha não subscreve a lista inteira.

### A14. A âncora é a autoridade de posição

Um binding de filho é instanciado dentro do `DocumentFragment` do template e **depois** movido para o host pelo `render`/`mount` — o `parent` original fica obsoleto. A solução é ler `anchor.parentNode` a cada operação (`into()`), porque a âncora viaja sempre com os irmãos. 🟢 `dom.ts:336-341`

### A15. Saneamento de esquema de URL

```
probe = valor sem caracteres de controlo (U+0000–U+0020), em minúsculas
se probe casa /^(javascript|vbscript):/  → ""
se probe começa por "data:" e value.trim() não casa /^data:(image|audio|video|font)\//  → ""
senão → valor intacto
```

A remoção dos caracteres escondidos é o que apanha `java\tscript:` e quebras de linha antes do esquema. `data:` de media continua permitido para que `<img src=data:image/…>` funcione sob `img-src 'self' data:`. 🟢 `escape.ts:22-61`

## 3.3 Regras de segurança embutidas

| # | Regra | Localização | Auditoria |
|---|---|---|---|
| R23 | **`.prop` nunca é um sink de HTML cru:** `innerHTML`, `outerHTML` e `srcdoc` são recusados em silêncio. | `dom.ts:158-167`, `escape.ts:44-52` | M2 🟢 |
| R24 | **Um nome `on*` sem o prefixo `@` é recusado**, e o atributo é removido — o único caminho de evento é `addEventListener`. Vale nos dois caminhos, `html` e JSX (onde apanha o `onclick` minúsculo vindo de um *spread*). | `dom.ts:177-182`, `:221-226` | M1 🟢 |
| R25 | **Atributos que carregam URL passam por `sanitizeUrl`** nos dois caminhos e também no renderizador de string do SSR. | `dom.ts:184-193`, `:253-262` | H1 🟢 |
| R26 | **A interpolação tem de ser o atributo inteiro:** `class="a ${b}"` lança `"dxjs: an interpolation must be the entire attribute value"` em vez de concatenar às cegas. | `dom.ts:443-447` | 🟢 |
| R27 | **`escape` não serve o renderizador vivo** — serve o SSR e quem construa fragmentos à mão. O motor vivo não depende dele porque os sinks já escapam. | `escape.ts:1-6` | 🟢 |
| R28 | **Namespace SVG resolvido pelo pai**, com excepção explícita do `<foreignObject>`, cujos filhos voltam a ser HTML. | `dom.ts:72-76` | 🟢 |
| R29 | **O `@dxjs/dom` aceita as formas async estruturalmente** (`pending`/`data`/`error`, ou acessor chamável com `.loading`/`.isLoading`) **para não depender** de `@dxjs/transport`, `query` ou `stream` — evitar o ciclo de dependências é requisito explícito. | `async.ts:6-8`, `:38-60` | 🟢 |
| R30 | **«Pendente» significa primeiro valor:** uma nova busca sobre dados já existentes **não** é pendente — é disso que o `keepPrevious` vive. | `async.ts:16-18`, `:33-37` | 🟢 |

## 3.4 Achados 🟡

| # | Achado | Evidência |
|---|---|---|
| F9 | **O caminho JSX tem açúcar que o caminho `html` não tem:** objecto em `style` (escrito pelo CSSOM), `className`, e o conjunto `AS_PROPERTY` (`value`, `checked`, `selected`, `indeterminate`) ligado como propriedade viva. Em `html` o autor tem de escrever `.value=${}` à mão. Assimetria a documentar na spec, não defeito. 🟡 | `dom.ts:205-212`, `:232-251` |
| F10 | **`sanitizeUrl` testa o esquema no valor limpo e o `data:` no valor original** (`probe` vs `value.trim()`). A assimetria **falha fechada** — `data:\timage/png` é bloqueado em vez de passar —, mas é um ponto a não «simplificar» sem teste. 🟡 | `escape.ts:56-60` |
| F11 | **`bindAttr` com `ref` não é reactivo** e dispara uma vez; nos dois caminhos o contrato é o mesmo, mas só está escrito em comentário. 🟡 | `dom.ts:140-147` |

---

# 4. Módulo `component` — `@dxjs/component`

**Caminho:** `packages/component` · 3 ficheiros, 497 linhas (`router.ts` 347, `element.ts` 77, `index.ts` 73), 6 ficheiros de teste.
**Depende de:** `@dxjs/core`, `@dxjs/dom`. **É usado por:** `@dxjs/ui`, `@dxjs/charts`. 🟢 **Complexidade:** alta (o router).

## 4.1 O que é um componente aqui

Uma função `(props) => TemplateResult`, corrida **uma só vez** dentro de um dono reactivo. A reactividade vive nos signals, não em re-correr a função. 🟢 `index.ts:1-14` O `component()` é um puro auxiliar de tipagem — devolve a função tal como entrou. 🟢 `index.ts:20-22`

```mermaid
flowchart TD
    A["mount(comp, host, props)"] --> B["createRoot(dispose)"]
    B --> C["currentMounts = [] ← recolhe os onMount"]
    C --> D["view = comp(props) — UMA vez, no try/finally"]
    D --> E["disposeView = render(view, host)"]
    E --> F["onCleanup(disposeView)"]
    F --> G["corre cada callback de onMount<br/>o que devolver função vira cleanup"]
    G --> H["devolve dispose (idempotente)"]
```

`onMount` fora de um `mount` corre **já**, e o seu cleanup vai para o `onCleanup` do scope corrente. 🟢 `index.ts:28-34`

## 4.2 Algoritmos do router

### A16. Achatar a árvore e compilar o padrão

A árvore de rotas é achatada em profundidade, **uma entrada por folha**, carregando o padrão completo e a cadeia de ascendentes. 🟢 `router.ts:127-141` A compilação do padrão escapa os metacaracteres de expressão regular nos segmentos literais (`seg.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")`), transforma `:param` em `([^/]+)` e `*` em `(.*)` com o nome `rest`. 🟢 `router.ts:143-162`

### A17. Identidade de remontagem por nível

```
key(nível) = route.path + "|" + valores dos parâmetros introduzidos NESSE nível
```

É esta chave que preserva os *layouts* partilhados: navegar entre irmãos muda a chave da folha e deixa a do pai intacta, por isso só a folha é remontada e os signals do layout sobrevivem. 🟢 `router.ts:196-199`, `:258-262`

### A18. Resolução, guardas e fallback

```mermaid
flowchart TD
    A["resolve()"] --> B["lê location.pathname/search"]
    B --> C["para cada folha compilada: re.exec(pathname)"]
    C -- "não casa" --> C
    C -- "casa" --> D["buildLevels: params decodificados por safeDecode<br/>+ CORRE OS LOADERS"]
    D --> E["guardas de raiz → folha"]
    E --> F{"veredicto"}
    F -- "false" --> G["blocked → sai do ciclo → fallback"]
    F -- "string" --> H["navigate(redirect, replace) e termina"]
    F -- "true/sem guarda" --> I["matchesSig.set(levels)"]
    G --> J{"há fallback e pathname ≠ fallback?"}
    J -- "sim" --> K["navigate(fallback, replace)"]
    J -- "não" --> L["matchesSig.set([]) — ecrã vazio"]
```

A condição `pathname !== options.fallback` existe para não entrar em ciclo de redireccionamento quando é o próprio fallback a falhar. 🟢 `router.ts:227-231`

### A19. Carregamento preguiçoso com testemunho de geração

Cada troca de nível incrementa `gen` e captura o valor em `token`; quando a promessa do `load()` resolve, `place` só monta se `token === gen`. É o que impede uma navegação lenta de montar por cima de uma mais recente. 🟢 `router.ts:263-275`

## 4.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R31 | **As guardas são só de experiência de utilizador:** decidem o que *mostrar*. A autorização é sempre do backend — lição SEC-007 da auditoria do StillJS, escrita no cabeçalho do ficheiro. | `router.ts:15-16` | 🟢 |
| R32 | **Um escape malformado no caminho não derruba o router:** `decodeURIComponent("%E0%A4")` lança `URIError`, logo `safeDecode` devolve o segmento por decodificar. | `router.ts:31-39` | L3 🟢 |
| R33 | **A primeira guarda a bloquear ou redirigir ganha**, por ordem de raiz para folha. | `router.ts:211-226` | 🟢 |
| R34 | **O `loader` pode ser síncrono ou assíncrono:** se devolver algo com `.then`, o valor entra em `ctx.data()` quando resolver, e uma rejeição põe `undefined` — nunca rebenta a navegação. | `router.ts:186-194` | 🟢 |
| R35 | **O `Outlet` só funciona dentro de um componente roteado:** lê a profundidade do `RouterContext` e, sem contexto, não monta nada. | `router.ts:306-313` | 🟢 |
| R36 | **`defineElement` é idempotente:** redefinir a mesma etiqueta, ou uma já registada por outro código, não faz nada. | `element.ts:37-38` | 🟢 |
| R37 | **Os signals do elemento personalizado nascem no construtor**, porque o `attributeChangedCallback` pode disparar durante o *upgrade*, antes do `connectedCallback`. | `element.ts:49-54` | 🟢 |
| R38 | **Luz por omissão, sombra a pedido:** o elemento monta no *light DOM* para que o `ui.css` da aplicação se aplique e continue seguro sob CSP estrita. | `element.ts:5-8`, `:60-62` | 🟢 |

## 4.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F12 | **Os `loader` correm ANTES das guardas.** O `buildLevels` executa cada `loader(ctx)` enquanto constrói os níveis, e só depois o `resolve` percorre as guardas. Uma rota bloqueada já disparou a sua busca de dados. | `router.ts:205-226` (ordem), `:186-194` (loader) | O pedido parte mesmo quando a guarda diz não: ruído de rede, efeitos colaterais, e um 403 no log por uma navegação que nem chegou a acontecer. Guardas são de UX por desenho (R31), mas esta ordem merece decisão explícita. 🔴 |
| F13 | **`mountLevel` e `Outlet` são quase o mesmo código** — cerca de 35 linhas duplicadas, incluindo o testemunho de geração e o `onCleanup`. | `router.ts:244-281` e `:306-345` | Uma correcção num sítio e não no outro passa despercebida. Material para `/reversa-refactor`. 🟡 |
| F14 | **Bloqueio sem `fallback` dá ecrã vazio:** `matchesSig.set([])` e nada é montado, sem aviso nem rota de erro. | `router.ts:227-232` | Comportamento legítimo, mas tem de estar na spec: `fallback` deixa de ser opcional em qualquer aplicação com guardas. 🟡 |

---

# 5. Módulo `transport` — `@dxjs/transport`

**Caminho:** `packages/transport` · 10 ficheiros, 1 277 linhas, 13 ficheiros de teste.
**Depende de:** `@dxjs/core`. **É usado por:** `edge`, `openapi`, `proto`, `soap`, `seiva`. 🟢 **Complexidade:** alta.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `adapters.ts` | 297 | REST, Connect, SSE, in-memory, embedded, `composeTransport` |
| `rest.ts` | 191 | cliente REST tipado sobre `fetch` |
| `sse.ts` | 186 | `createLiveSource`: uma ligação SSE multiplexada por tópicos |
| `port.ts` | 145 | **a porta** (ADR 0001): `Transport`, `MethodDescriptor`, `CallCtx`, `TransportCaps`, interceptores |
| `ws.ts` | 130 | adaptador WebSocket (stream e bidi) |
| `live.ts` | 98 | `liveSignal` com negociação de capacidade |
| `resource.ts` | 89 | valor assíncrono reactivo atado ao dono |
| `connect.ts` | 69 | cliente Connect (gRPC-web) unário |
| `retry.ts` | 44 | primitivas de resiliência partilhadas |
| `index.ts` | 28 | superfície pública |

## 5.1 A porta, e porque existe

É o módulo onde vive o **único ADR do repositório**. Tudo o que busca dados — `resource`, `@dxjs/query`, os *submit* do `@dxjs/forms`, um futuro codegen — depende **só** de `Transport`, nunca de `fetch` nem de um protocolo. REST, Connect/gRPC-web, gRPC nativo, SOAP e in-process são **adaptadores** da mesma porta; autenticação, repetição e tracing são **interceptores** sobre a porta, logo funcionam igual em qualquer adaptador. 🟢 `port.ts:1-7`, `docs/adr/0001-transport-port-and-adapters.md`

```
Transport
  ├── unary(method, req, ctx) → Promise<Res>
  ├── serverStream(method, req, ctx) → AsyncIterable<Res>
  └── caps: { serverStream, bidi, binary, inProcess }
```

A aplicação **nunca lê `wire`** — esse campo é o único ponto onde o protocolo aparece, e quem o lê são os adaptadores. 🟢 `port.ts:15-17`

| Adaptador | `serverStream` | `bidi` | `binary` | `inProcess` | Notas |
|---|:--:|:--:|:--:|:--:|---|
| `restAdapter` | ✗ | ✗ | ✗ | ✗ | lança `unimplemented` no stream |
| `connectAdapter` | ✗ | ✗ | ✗ | ✗ | unário por agora |
| `sseAdapter` | ✓ | ✗ | ✗ | ✗ | só stream; compõe-se com o REST |
| `wsAdapter` | ✓ | ✓ | ✗ | ✗ | credencial em frame, não em cabeçalho |
| `inMemoryAdapter` | ✓ | ✗ | ✓ | ✓ | duplo de teste da porta |
| `embeddedAdapter` | ✓ | ✗ | ✓ | ✓ | delega no `invoke` do hospedeiro (Seiva) |

## 5.2 Algoritmos

### A20. Repetição com portão de idempotência (REST)

```
canRetry   = opts.idempotent ?? (método idempotente OU existe cabeçalho Idempotency-Key)
maxRetries = canRetry ? retries : 0
```

Idempotentes: `GET`, `HEAD`, `PUT`, `DELETE`, `OPTIONS`. 🟢 `rest.ts:102-106` Repetíveis por estado: `>= 500`, `429`, `408` — um 4xx que não seja esses **nunca** é repetido. 🟢 `rest.ts:97-100` O raciocínio está escrito no cabeçalho: uma tentativa falhada **pode ter chegado ao servidor e produzido efeito** antes de a resposta se perder, por isso repetir um `POST`/`PATCH` arrisca escrita dupla. 🟢 `rest.ts:12-17`

### A21. Composição de sinais de cancelamento

`attemptSignal(outer, timeout)` devolve `AbortSignal.any([outer, AbortSignal.timeout(timeout)])` — ou só um deles, ou nenhum. A distinção é fina e deliberada: **o cancelamento do chamador é final** (nunca repete, nunca é engolido), enquanto **o timeout por tentativa é repetível**. 🟢 `retry.ts:21-27`, `rest.ts:146-148`, `:168-170`

### A22. O bearer não sai da origem de confiança (H4)

```mermaid
flowchart TD
    A["token = options.auth()"] --> B{"isTrustedOrigin(base, url)?"}
    B -- "URL relativa" --> C["verdadeiro: é a origem da app"]
    B -- "absoluta e base absoluta" --> D["compara target.origin com new URL(base).origin"]
    B -- "absoluta sem base absoluta" --> E["falso: não há origem de confiança"]
    C --> F["headers.authorization = Bearer …"]
    D -- "igual" --> F
    D -- "diferente" --> G["NÃO anexa o bearer"]
    E --> G
```

🟢 `rest.ts:81-94`, `:135-137`

### A23. SSE multiplexado com retoma por cursor

Uma só `EventSource` por URL carrega todos os tópicos; o servidor empurra um delta quando algo muda, sem sondagem. 🟢 `sse.ts:1-8` O problema difícil está documentado no cabeçalho: a `EventSource` nativa reconecta sozinha e reenvia o `Last-Event-ID`, **mas** quando desiste (`readyState === CLOSED`) é preciso abrir uma nova — e o browser **proíbe** definir o `Last-Event-ID` à mão. A solução é levar o cursor no URL (`?lastEventId=…`) para um servidor que saiba retomar. 🟢 `sse.ts:9-18`, `:100-104`

Três guardas em camadas:

| Guarda | Mecanismo | Linha |
|---|---|---|
| Não contar duas vezes numa retoma inclusiva | cada tópico guarda o `topicLastId` que dobrou e ignora a redelivery | `sse.ts:143-147` |
| Não martelar um servidor em baixo | *backoff* exponencial `base * 2^n`, tecto `maxReconnectDelay`, desistência ao fim de `maxReconnectAttempts` | `sse.ts:91-99` |
| Não reconectar o que já está a reconectar | só age quando `readyState === CLOSED`; em `CONNECTING` deixa a nativa trabalhar | `sse.ts:110-121` |

Um `open` limpo repõe o contador a zero, para que uma falha posterior comece o *backoff* de novo. 🟢 `sse.ts:106-109`

### A24. Leitor de frames SSE por `fetch` (o outro caminho)

O `sseAdapter` não usa `EventSource` — lê o corpo com `fetch` em streaming, o que lhe permite cabeçalhos e autenticação próprios. 🟢 `adapters.ts:127-131`

```mermaid
flowchart TD
    A["reader.read()"] --> B["buf += decode(value, stream: true)<br/>normaliza \\r\\n → \\n"]
    B --> C{"existe \\n\\n no buffer?"}
    C -- "sim" --> D["corta o frame"]
    D --> E["por linha: data: acumula · id: → lastId · retry: → clampRetry"]
    E --> F{"houve data:?"}
    F -- "não" --> C
    F -- "sim" --> G["tenta JSON.parse; falhando, devolve a string crua"]
    G --> H["yield"]
    H --> C
    C -- "não" --> I{"buf > maxBufferBytes (1 MiB)?"}
    I -- "sim" --> J["lança: frame excedeu N bytes sem fronteira (M7)"]
    I -- "não" --> A
```

No fim de cada ligação, se `reconnect` estiver ligado: `ceil = min(retryMs * 2^attempt, maxRetryMs)` e `delay = minRetryMs + random() * (ceil - minRetryMs)` — **full jitter**, para descorrelacionar clientes que reconectam ao mesmo tempo. 🟢 `adapters.ts:233-239`

### A25. `resource`: geração e aborto

```
run():  my = ++gen · aborta o controller anterior · novo AbortController
        então/erro:  if (my !== gen || outer.aborted) return   ← resposta velha não escreve
dispose: gen++ e aborta
```

🟢 `resource.ts:40-82` O `outer` cancela o recurso inteiro (refetch, desmontagem); o timeout por tentativa cancela **uma** tentativa e é repetido enquanto houver orçamento. 🟢 `resource.ts:50-53`

### A26. `liveSignal`: negociação de capacidade

```mermaid
flowchart TD
    A["liveSignal(transport, m, req, opts)"] --> B{"transport.caps.serverStream?"}
    B -- "sim" --> C["for await do serverStream<br/>cada valor: untrack(value.set(v))"]
    B -- "não" --> D["poll imediato + setInterval(pollMs, omissão 2000)"]
    C --> E["guarda de geração: if (my !== gen) return"]
    D --> E
    E --> F["effect(() => { readReq(); untrack(start) })<br/>← re-subscreve quando o req reactivo muda"]
    F --> G["onCleanup(stop): aborta e limpa o intervalo"]
```

🟢 `live.ts:54-92` Uma única API serve stream nativo e sondagem; a aplicação não sabe qual está a correr.

### A27. Interceptores e descritores

`withInterceptors(base, ...mw)` usa `reduceRight`, logo **o primeiro da lista é o mais exterior** e corre primeiro à entrada. 🟢 `port.ts:111-115` O construtor `method({id: "accounts.create"})` parte o id pelo **último** ponto: serviço `accounts`, método `create`, `kind` por omissão `"unary"`. 🟢 `port.ts:86-105`

## 5.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R39 | **Quem busca dados depende só da porta**, nunca de `fetch` nem de um protocolo; auth, retry e tracing são interceptores sobre a porta. | `port.ts:1-7` | 🟢 |
| R40 | **Repetição só com idempotência:** `GET`/`HEAD`/`PUT`/`DELETE`/`OPTIONS`, ou `Idempotency-Key` presente, ou `idempotent: true` explícito. Caso contrário o orçamento é zero. | `rest.ts:102-106`, `:142-144` | 🟢 |
| R41 | **4xx não é repetido** (excepto `429` e `408`); `>= 500` é. | `rest.ts:97-100` | 🟢 |
| R42 | **O aborto do chamador é final:** nunca repete, nunca é engolido. | `rest.ts:166-167` | 🟢 |
| R43 | **O bearer só viaja para a origem de confiança** (`baseUrl`); sem `baseUrl` absoluto, um URL absoluto é tratado como não confiável. | `rest.ts:81-94`, `:135-137` | H4 🟢 |
| R44 | **O `resource` é de leitura por omissão** (`idempotent ?? true`); `idempotent: false` suprime a repetição por inteiro, mas o timeout por tentativa continua a valer — ele só cancela, nunca re-executa. | `resource.ts:30-36` | M8 🟢 |
| R45 | **Resposta atrasada nunca sobrescreve estado mais novo:** guarda de geração no `resource` e no `liveSignal`. | `resource.ts:55,60`, `live.ts:65,76` | 🟢 |
| R46 | **O `retry:` do servidor é respeitado mas fixado** entre `minRetryMs` (250) e `maxRetryMs` (30 000): um `retry: 0` não vira ciclo quente. | `adapters.ts:196-201` | M6 🟢 |
| R47 | **Frame SSE sem fronteira é limitado a 1 MiB**; acima disso o stream é abortado em vez de esgotar a memória. | `adapters.ts:213-220` | M7 🟢 |
| R48 | **Reconexão com *full jitter***, com piso garantido por `minRetryMs`. | `adapters.ts:233-239` | 🟢 |
| R49 | **No WebSocket a credencial vai sempre, como primeiro frame** (`{type: "authorization", …}`), porque o browser não deixa pôr cabeçalho no handshake. O servidor **tem** de autenticar esse frame e não emitir nada antes de validar. | `ws.ts:23-29` | M9 🟢 |
| R50 | **Sem stream nativo, `liveSignal` sonda** de 2 000 em 2 000 ms. | `live.ts:20-21`, `:82` | 🟢 |
| R51 | **Retoma inclusiva não duplica:** cada tópico ignora o evento cujo `lastEventId` já dobrou. | `sse.ts:143-147` | 🟢 |
| R52 | **Só `CLOSED` abre ligação nova;** em `CONNECTING` a `EventSource` nativa está a tratar do assunto e envia o `Last-Event-ID` sozinha. | `sse.ts:110-121` | 🟢 |
| R53 | **Omissões do descritor no `restAdapter`:** verbo `GET` se `idempotent`, senão `POST`; caminho `/{service}/{method}`; corpo só em verbos que não sejam `GET`/`HEAD`/`DELETE`. | `adapters.ts:41-55` | 🟢 |
| R54 | **`composeTransport` junta protocolos:** unário de um adaptador, stream de outro (REST + SSE é o par previsto). | `adapters.ts:245-251` | 🟢 |

## 5.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F15 | **O portão H4 protege `options.auth`, mas não a credencial que passa pelo adaptador.** No `rest.ts` a ordem é: anexar o bearer **se** a origem for de confiança → `Object.assign(headers, options.headers())` → `Object.assign(headers, opts.headers)`. O `restAdapter` constrói `authorization` a partir de `ctx.auth` e entrega-o em `opts.headers`, que é fundido **sem** passar pela verificação. Um `wire.http.path` absoluto para outra origem levaria o bearer consigo. | `rest.ts:135-139` (ordem) e `adapters.ts:45-53` (origem do cabeçalho) | A exploração depende de quem escreve os descritores — normalmente codegen de confiança —, por isso **não** lhe chamo vulnerabilidade: chamo-lhe guarda incompleta. O mesmo vale para `options.headers()`. Merece teste e decisão. 🔴 |
| F16 | **Duas retomas diferentes para o mesmo problema:** o `sseAdapter` manda `last-event-id` como **cabeçalho** (pode, porque usa `fetch`); o `createLiveSource` manda `?lastEventId=` como **parâmetro** (tem de, porque usa `EventSource`). Um servidor que só saiba um dos dois perde eventos pelo outro caminho, em silêncio. | `adapters.ts:169-170` vs `sse.ts:100-104` | A spec do backend tem de exigir os dois. Não é defeito de código, é requisito de integração por escrever. 🟡 |
| F17 | **O `backoffDelay` do `resource` não recebe o sinal.** No `rest.ts` a espera é interrompível (`backoffDelay(backoff, n, opts.signal)`); no `resource.ts` é chamada sem sinal, logo o `setTimeout` fica pendente até ao fim mesmo depois de desmontar. A guarda de geração impede a escrita, mas o temporizador sobrevive. | `resource.ts:62` vs `rest.ts:161`,`:172` | Assimetria entre dois caminhos que o mesmo ficheiro `retry.ts` serve — e o parâmetro existe precisamente para isto. Irmão do F1 no `ui`. 🟡 |
| F18 | **A sondagem do `liveSignal` não leva sinal de aborto:** `transport.unary(m, r, { ...opts.ctx })` não inclui `controller.signal`, ao contrário do caminho de stream. Um `stop()` limpa o intervalo mas deixa o pedido em voo terminar. | `live.ts:75` vs `:61` | A guarda de geração protege o estado; o pedido continua a gastar rede e pode chegar depois do desmonte. 🟡 |
| F19 | **`unary` do adaptador in-process aceita um `AsyncIterable` em silêncio:** `(await find(m)(req, ctx)) as Res` não distingue um manipulador que devolva stream. | `adapters.ts:288-291`, `:267-270` | Um erro de configuração do duplo de teste passa por valor válido em vez de falhar cedo. 🟡 |

---

# 6. Módulo `server` — `@dxjs/server`

**Caminho:** `packages/server` · 4 ficheiros, 858 linhas, 9 ficheiros de teste.
**Depende de:** `@dxjs/core`, `@dxjs/dom`. **É usado por:** nenhum pacote (é consumido pelas aplicações). 🟢 **Complexidade:** alta.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `render.ts` | 521 | renderização para string, streaming em ordem e fora de ordem, Suspense, fronteiras de erro, `planParts` |
| `hydrate.ts` | 250 | hidratação de grão fino sobre o HTML do servidor |
| `stream-client.ts` | 67 | o lado browser do streaming fora de ordem |
| `index.ts` | 20 | superfície pública |

## 6.1 Seis entradas, três estratégias

| Entrada | Devolve | Suspense | Ordem |
|---|---|---|---|
| `renderToString` | `string` | mostra o *fallback* | — |
| `renderToStringAsync` | `Promise<string>` | aguarda cada um | documento |
| `renderToChunks` | `AsyncGenerator<string>` | aguarda cada um | documento |
| `renderToStream` | `ReadableStream<Uint8Array>` | aguarda cada um | documento |
| `renderToChunksOOO` | `AsyncGenerator<string>` | resolve em paralelo | **chegada** |
| `renderToStreamOOO` | `ReadableStream<Uint8Array>` | resolve em paralelo | **chegada** |

Só APIs da Web padrão: corre em Node e em qualquer runtime de *edge*. 🟢 `render.ts:1-6`

## 6.2 Algoritmos

### A29. Varrimento de contexto com estado de *raw text*

O `scanContexts` do servidor é mais rico que o do cliente: além de «atributo» e «filho», reconhece **`rawtext`** — uma interpolação que cai dentro de `<script>` ou `<style>`. 🟢 `render.ts:27-66`

A razão está escrita e é a melhor explicação de segurança do repositório: dentro de um elemento de texto cru **as entidades HTML não são descodificadas**, logo `escape()` nem impede uma fuga por `</script>` nem trava injecção de CSS/JS. Como **não existe escape genérico seguro de dados não confiáveis para dentro de CSS ou JS**, a interpolação é **recusada** — a mesma postura dos `on*` inline (M1) e das propriedades de HTML cru (M2). 🟢 `render.ts:21-26` (auditoria L1)

A máquina de estados segue o nome da etiqueta depois de `<` e só sai do modo `rawtext` com a etiqueta de fecho correspondente, sem distinguir maiúsculas. 🟢 `render.ts:38-43`

### A30. Escrita de atributos por reescrita de cauda

O servidor não tem DOM: escreve texto. Quando chega uma interpolação em posição de atributo, o `appendAttr` aplica `/([.@?]?[A-Za-z_][\w:-]*)=("?)$/` ao **fim** do que já foi emitido, para descobrir que atributo está a ser preenchido, e reescreve essa cauda. 🟢 `render.ts:127-163`

```mermaid
flowchart TD
    A["appendAttr(out, value)"] --> B{"a cauda casa nome=?"}
    B -- "não" --> C["devolve out intacto — valor DESCARTADO em silêncio (F21)"]
    B -- "sim" --> D{"prefixo"}
    D -- "@ ou ref" --> E["corta o atributo: eventos e refs são do cliente.<br/>Descartado ANTES de desembrulhar, para nunca correr o handler no servidor"]
    D -- "?" --> F["v verdadeiro → escreve o nome; falso → nada"]
    D -- "." --> G{"isUnsafeProp?"}
    G -- "sim" --> H["corta por inteiro (nem atributo inerte) — manteria o desacordo SSR↔hidratação (M2)"]
    G -- "não" --> I["escreve nome=\"escape(v)\""]
    D -- "on* sem @" --> J["corta (M1)"]
    D -- "normal" --> K{"v é null/false?"}
    K -- "sim" --> L["omite o atributo"]
    K -- "não" --> M{"v === true?"}
    M -- "sim" --> N["atributo booleano, só o nome"]
    M -- "não" --> O["isUrlAttr → sanitizeUrl, depois escape (H1)"]
```

### A31. Streaming em ordem, sem script de troca

O `streamView` acumula texto num buffer e **só descarrega em posições de filho** — que são os únicos pontos de corte seguros: um atributo **edita o buffer ainda não emitido** (`:332`), e só uma posição de filho descarrega (`:326-329`). 🟢 `render.ts:317-337` A garantia está escrita por extenso — «an attribute binding never crosses a chunk boundary — the buffer is flushed only [at child positions]». 🟢 `render.ts:197-208` É esta escolha que dispensa qualquer script inline de troca e mantém o streaming em ordem compatível com CSP estrita.

### A32. `loadBounded`: nenhum limite de Suspense pendura a resposta

```mermaid
flowchart TD
    A["loadBounded(load, o)"] --> B{"sem timeout e sem signal?"}
    B -- "sim" --> C["Promise.resolve().then(load) — caminho directo"]
    B -- "não" --> D{"signal já abortado?"}
    D -- "sim" --> E["rejeita SEM invocar load()<br/>← senão a promessa sem handler dava unhandledRejection"]
    D -- "não" --> F["p = Promise.resolve().then(load)"]
    F --> G["timer = setTimeout(rejeitar, timeout 30 000 ms)"]
    G --> H["signal.addEventListener(abort, rejeitar)"]
    H --> I["settle: limpa o timer E remove o listener, sempre"]
    I --> J["resolve ou rejeita"]
```

🟢 `render.ts:238-267` O `settle` garante que um `load()` que nunca resolve **não deixa nada vivo no event loop** depois de o timeout disparar. 🟢 `render.ts:234-237`

### A33. Semântica `guarded`: degradar sem truncar

Esta é a decisão mais fina do módulo. 🟢 `render.ts:269-275`

| Situação | Comportamento | Porquê |
|---|---|---|
| Suspense falha **com** `errorBoundary` acima | **re-lança** | a fronteira envolvente, que tem a subárvore em buffer, desenha o seu *fallback* de forma atómica |
| Suspense falha **sem** fronteira acima | mostra o **seu próprio** *fallback* no lugar | é a única maneira de o stream em ordem ainda emitir o resto do documento, em vez de o truncar no ponto da falha |

A fronteira de erro **acumula a subárvore em `parts[]`** antes de emitir, precisamente para que um erro a meio produza só o *fallback* e nunca meio filho escrito — «atomically, never a half-written child», diz o próprio tipo. 🟢 `render.ts:288-298`, `:94-95`

### A34. Streaming fora de ordem, com piscina de concorrência

```mermaid
flowchart TD
    A["oooChunks(view, o)"] --> B["1) renderTemplateCollecting:<br/>cada Suspense vira &lt;dxs-slot data-dxs=N&gt;fallback&lt;/dxs-slot&gt;"]
    B --> C["descarrega o shell INTEIRO já"]
    C --> D["waiting = fila de fronteiras · pool = Set de promessas"]
    D --> E["fill(): arranca até concurrency (8) em voo"]
    E --> F["await Promise.race(pool)"]
    F --> G["pool.delete(settled.ref)"]
    G --> H{"resolveu?"}
    H -- "sim" --> I["renderCollecting do conteúdo<br/>← pode conter Suspense ANINHADO → vai para waiting"]
    I --> J["yield &lt;template data-dxs-content=N&gt;…&lt;/template&gt;"]
    H -- "não (timeout/erro/abort)" --> K["não emite nada: o slot fica com o fallback do shell"]
    J --> L["fill() outra vez"]
    K --> L
    L --> F
```

🟢 `render.ts:433-473` O truque do `ref` auto-referenciado (`let ref!: Promise<Settled>` atribuído antes de o corpo assíncrono correr) existe para poder remover a própria promessa da piscina quando ela ganha a corrida. 🟢 `render.ts:445-455`

### A35. Hidratação de grão fino

```mermaid
flowchart TD
    A["hydrate(view, host)"] --> B["parts = planParts(view.strings)"]
    B --> C["collectComments(host) — recolhe TODOS os comentários da subárvore"]
    C --> D["para cada parte i"]
    D --> E{"kind"}
    E -- "attr" --> F["procura [data-dxh-i] (ou o próprio host)"]
    F --> G["remove o marcador e liga o binding"]
    E -- "child" --> H["procura os comentários dx:i e /dx:i"]
    H --> I{"achou os dois?"}
    I -- "não" --> J["não liga nada — seguro"]
    I -- "sim" --> K["attachChildRange(open, close, value)"]
    K --> L{"o valor é list()?"}
    L -- "sim" --> M["apaga o conteúdo do servidor UMA vez<br/>e reconcilia por chave daí em diante"]
    L -- "não" --> N{"o valor é função?"}
    N -- "não" --> O["estático: mantém o HTML do servidor"]
    N -- "sim" --> P["primeira corrida: clearSsr() e materializa fresco<br/>(adopted = true); depois é reactivo"]
```

🟢 `hydrate.ts:108-250` A nota de adopção é honesta e está no cabeçalho: filhos que produzem elementos **não são adoptados no lugar**, são substituídos, porque o SSR emite os templates aninhados **sem marcadores** e não há onde pendurar ligações de grão fino. Texto é re-materializado com o mesmo conteúdo, logo não há cintilação visível. 🟢 `hydrate.ts:14-23`

## 6.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R55 | **Eventos e `ref` são cortados antes de desembrulhar o valor**, para nunca correr um handler ou um callback de `ref` no servidor. | `render.ts:140-144` | 🟢 |
| R56 | **Interpolação dentro de `<script>`/`<style>` é recusada**, porque não existe escape genérico seguro de dados para CSS ou JS. | `render.ts:21-26`, `:181-183` | L1 🟢 |
| R57 | **Propriedades de HTML cru são cortadas por inteiro** — nem um atributo inerte é emitido, senão reintroduzia o desacordo entre SSR e hidratação. | `render.ts:147-152` | M2 🟢 |
| R58 | **Mesmas guardas do cliente no servidor:** `on*` sem `@` cortado (M1), atributos de URL saneados antes de escapados (H1). | `render.ts:154-162` | 🟢 |
| R59 | **Marcadores de hidratação:** `<!--dx:i-->…<!--/dx:i-->` à volta de filhos dinâmicos e `data-dxh-i` nos elementos com ligação de atributo, só com `hydratable: true`. O `data-dxh-i` é emitido **mesmo quando o `appendAttr` descartou o valor** — é a raiz dos F21/F22/F23. | `render.ts:168-169`, `:186`, `:189` | 🟢 |
| R60 | **Templates aninhados são emitidos sem marcadores**, logo a hidratação usa substituição gerida em vez de adopção no lugar. | `hydrate.ts:14-23`, `render.ts:186` | 🟢 |
| R61 | **Marcação estática fora de um intervalo gerido nunca é tocada** — a identidade dos nós é preservada (o `<ul>` pai de uma lista reactiva continua o mesmo nó). | `hydrate.ts:11-13` | 🟢 |
| R62 | **O buffer só é descarregado em posições de filho**, por isso uma ligação de atributo nunca atravessa a fronteira de um pedaço. | `render.ts:197-208`, `:326-332` | 🟢 |
| R63 | **Todo o streaming limita cada `load()`**: timeout de 30 000 ms por omissão, sinal de aborto opcional e, no caminho fora de ordem, concorrência de 8. Uma fronteira que falhe degrada para o seu *fallback* — **nunca** pendura a resposta nem trunca o documento já emitido. | `render.ts:203-232` | M11 🟢 |
| R64 | **Sinal já abortado rejeita sem invocar `load()`**, para não criar uma promessa rejeitada sem handler. | `render.ts:243-247` | 🟢 |
| R65 | **`guarded` decide quem trata a falha:** com fronteira acima, re-lança; sem fronteira, degrada no lugar. | `render.ts:269-284` | 🟢 |
| R66 | **A fronteira de erro acumula a subárvore em buffer** e só emite no fim, para que um erro a meio renda só o *fallback*. O *fallback* da fronteira é **sempre função** do erro; o do Suspense é valor. | `render.ts:94-103`, `:288-298` | 🟢 |
| R67 | **Fora de ordem sem script inline:** o shell leva `<dxs-slot>`, o conteúdo chega em `<template data-dxs-content>`, e um cliente de mesma origem — que o consumidor empacota — faz a troca com `querySelector` + `replaceChildren` + `MutationObserver`. | `render.ts:371-379`, `stream-client.ts:1-11` | 🟢 |
| R68 | **Fronteira rejeitada ou expirada fica com o *fallback* que já está no shell** — degradação graciosa, nunca documento truncado. | `render.ts:468-471` | 🟢 |
| R69 | **A lista hidratada é reconciliada por chave** depois da reconstrução da primeira corrida, para as linhas manterem identidade de nó. | `hydrate.ts:118-155` | 🟢 |
| R70 | **`planParts` mantém o `rawtext` como posição de filho** para que os índices de parte e de valor fiquem alinhados; a hidratação não encontra marcador e liga nada, em segurança. | `render.ts:503-516` | 🟢 |

## 6.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F20 | **O cliente de streaming apaga o `<template>` mesmo quando não encontra o slot.** `swapStreamTemplate` faz `tpl.remove()` fora de qualquer condição e devolve `false`; o `installStreamClient` ignora o valor devolvido. Se o slot ainda não estiver no documento — por exemplo porque a troca do pai falhou —, o conteúdo é **perdido em silêncio**. | `stream-client.ts:22-31`, `:55-66` | Perda silenciosa de conteúdo numa falha que já é difícil de diagnosticar. Guardar o template para uma segunda tentativa, ou pelo menos registar, seria mais defensável. 🔴 |
| F21 | **Interpolação parcial de atributo: o cliente lança, o servidor cala-se.** No `@dxjs/dom` um `class="a ${b}"` atira `"dxjs: an interpolation must be the entire attribute value"`; no SSR o `appendAttr` não casa a cauda e **devolve `out` intacto**, descartando o valor sem aviso. | `render.ts:129-131` vs `dom.ts:443-447` | O mesmo template produz erro no cliente e HTML silenciosamente errado no servidor. A sintaxe já é declarada como não suportada, mas a divergência de comportamento é um defeito de simetria. 🔴 |
| F22 | **A hidratação de um atributo não reconhecido tenta `setAttribute("")`.** Nesse mesmo caso o SSR emite na mesma o `data-dxh-i`, e o `planParts` devolve `name: ""`; o `attachAttr` cai no ramo genérico e executa `el.setAttribute("", s)`, que lança `InvalidCharacterError` dentro de um efeito. | `render.ts:510-514`, `hydrate.ts:82-91`, `:187-193` | Encadeia-se com o F21 e só dispara com a sintaxe já não suportada — mas transforma um aviso em excepção em tempo de execução, na hidratação. 🟡 |
| F23 | **`ref` nunca é religado na hidratação — e vira atributo no DOM.** O `dom.ts` trata `ref` (`:140`, `:219`), o SSR corta-o de propósito (`render.ts:143`) mas **emite na mesma o `data-dxh-i`**; o `attachAttr` da hidratação só olha para `name[0]` (`@`, `.`, `?`) e **não tem ramo para `ref`**, logo cai no ramo genérico e executa `el.setAttribute("ref", String(fn))`. | `hydrate.ts:55-91` vs `dom.ts:140`, `render.ts:143`, `:173-175` | Num componente renderizado no servidor, um `ref=${fn}` **nunca dispara** — e o elemento fica com a função serializada num atributo `ref="(el) => …"`. O mesmo template funciona em CSR puro e falha em silêncio depois do SSR. 🔴 |
| F24 | **Três varrimentos de contexto quase iguais.** `scanContexts` existe no `dom.ts` (atributo/filho) e no `render.ts` (atributo/filho/rawtext), e o `planParts` repete a expressão regular de cauda do `appendAttr`. | `dom.ts:78-100`, `render.ts:27-66`, `:126` e `:511` | O servidor sabe recusar `rawtext`; o cliente não precisa porque nunca parseia dados, mas qualquer correcção de parsing tem de ser feita em dois sítios. Material para `/reversa-refactor`. 🟡 |
| F25 | **`collectComments` percorre a subárvore inteira do host a cada hidratação** e depois faz `find` linear por índice: custo O(comentários × partes). | `hydrate.ts:49-55`, `:225-227` | Irrelevante numa página pequena, mede-se numa tabela grande hidratada. Registado como facto, não como defeito. 🟡 |

---

# 7. Módulo `dev` — `@dxjs/dev`

**Caminho:** `packages/dev` · 4 ficheiros de origem (565 linhas) + `bin/dxdev.mjs` (52) · **5 ficheiros de teste, todos auditorias de segurança**.
**Depende de:** `@dxjs/edge`; `esbuild` como `peerDependency`. **É usado por:** ninguém (ferramenta, não biblioteca). 🟢 **Complexidade:** alta.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `src/server.ts` | 402 | o servidor: transformação por módulo, long-poll, guardas de caminho e de `Host` |
| `src/client.ts` | 131 | o runtime de HMR no browser |
| `src/hmr-guard.ts` | 24 | duas funções puras de validação, isoladas para serem testáveis |
| `src/index.ts` | 8 | superfície pública |
| `bin/dxdev.mjs` | 52 | CLI |

> «Development tool only — the product it serves ships no Node.» 🟢 `package.json:4`

## 7.1 A tese do módulo

O HMR habitual precisa de `eval`, de `new Function` ou de um WebSocket. Este não precisa de nenhum: a **única** forma de reagir a uma edição é um `import()` dinâmico de um URL de mesma origem e um `fetch` de long-poll. Por isso o servidor de desenvolvimento corre sob **a mesma CSP estrita que o produto** — `default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'` — sem `unsafe-eval` e sem `unsafe-inline`, e sem um único script ou handler embutido. 🟢 `server.ts:15-17`, `:30-32`, `client.ts:5-8`

A CSP vai em **todas** as respostas, incluindo os 403, 404 e 500: o helper `headers()` escreve-a sempre. 🟢 `server.ts:86-90`

## 7.2 Algoritmos

### A36. Transformação por módulo com imports externalizados

```mermaid
flowchart TD
    A["GET /@fs&lt;abs&gt;?v=N"] --> B["esbuild.build({entryPoints: [abs], bundle: true})"]
    B --> C["plugin dx-externalize · onResolve filtro /.*/"]
    C --> D{"args.kind === entry-point?"}
    D -- "sim" --> E["null: é o próprio módulo"]
    D -- "não" --> F{"pluginData === DX_RESOLVE_SKIP?"}
    F -- "sim" --> G["null: deixa o esbuild resolver (corta a recursão)"]
    F -- "não" --> H["build.resolve(path, {pluginData: DX_RESOLVE_SKIP})"]
    H --> I["served.add(r.path)"]
    I --> J["devolve {path: '/@fs' + r.path + '?v=' + versionOf(r.path), external: true}"]
    J --> K["o browser recebe um GRAFO de módulos reais, não um bundle"]
    K --> L["banner: import {createHotContext} from '/@dx/client.js'<br/>import.meta.hot = __dxhot('/@fs' + abs)"]
```

🟢 `server.ts:182-226` O `bundle: true` existe só para o plugin **ver** todos os imports; como todos saem `external`, não se junta nada. É o grão que o HMR precisa.

O símbolo `DX_RESOLVE_SKIP` resolve um problema concreto: o `onResolve` chama `build.resolve`, que voltaria a passar pelo mesmo `onResolve` — recursão infinita. A marca diz ao plugin «este pedido é meu, deixa o esbuild tratá-lo». 🟢 `server.ts:106-108`

### A37. Versão por ficheiro — porque é que os signals sobrevivem

Esta é a decisão central do módulo, e está escrita por extenso: 🟢 `server.ts:9-11`, `client.ts:94-97`

```mermaid
flowchart LR
    subgraph ANTES["edição do counter.ts"]
        A1["/@fs/…/counter.ts?v=1"]
        A2["/@fs/…/core/graph.ts?v=1"]
    end
    subgraph DEPOIS["só a versão do editado muda"]
        B1["/@fs/…/counter.ts?v=2 ← re-importado"]
        B2["/@fs/…/core/graph.ts?v=1 ← MESMO URL"]
    end
    A1 --> B1
    A2 --> B2
    B2 --> C["o browser reutiliza o módulo em cache:<br/>a MESMA instância de @dxjs/core,<br/>logo o mesmo grafo de signals"]
```

Se a versão fosse global, o URL de `graph.ts` mudava também, o browser carregava um segundo `@dxjs/core`, e o signal guardado no `hot.data` ficava ligado ao grafo antigo — reactividade morta. O `id` do contexto hot é o caminho **sem** `?v=`, por isso a re-importação reata ao mesmo registo e ao mesmo `data`. 🟢 `server.ts:218-224`, `client.ts:41-51`

### A38. Long-poll com cursor saneado

```mermaid
flowchart TD
    A["GET /@dx/hmr?since=S"] --> B["raw = Number(S ?? 0)"]
    B --> C{"finito e ≥ 0?"}
    C -- "não" --> D["responde JÁ com {epoch, updatesSince(0)}<br/>um cursor NaN manteria o socket preso 25 s (L5)"]
    C -- "sim" --> E{"epoch &gt; since?"}
    E -- "sim" --> F["responde já com as actualizações"]
    E -- "não" --> G{"waiters.length ≥ 256?"}
    G -- "sim" --> H["204: não segura, manda re-sondar (L5)"]
    G -- "não" --> I["segura a ligação: Promise com timer de 25 000 ms"]
    I --> J{"o que acontece primeiro?"}
    J -- "chega uma alteração" --> K["flushWaiters(): limpa o timer e resolve com {epoch, updates}"]
    J -- "a janela fecha" --> L["204 e remove-se da lista"]
```

🟢 `server.ts:281-305` O `updatesSince` colapsa o registo por caminho (`Map` de caminho → última versão), por isso dez edições ao mesmo ficheiro chegam como uma. 🟢 `server.ts:138-142`

### A39. Contenção de caminhos

```mermaid
flowchart TD
    A["pedido"] --> B{"rota"}
    B -- "/@fs/…" --> C["decodeURIComponent"]
    C --> D{"isWithin(abs, REPO_ROOT) e extensão de JS/TS?"}
    D -- "não" --> E["403"]
    D -- "sim" --> F["real = await realpath(abs)"]
    F --> G{"isWithin(real, REPO_ROOT)?"}
    G -- "não" --> H["403 — symlink de dentro para fora não escapa (L4)"]
    G -- "sim" --> I["transformModule"]
    B -- "/@app/…" --> J["decodeURIComponent"]
    J --> K{"isWithin(abs, root)?"}
    K -- "não" --> L["403 — por semântica de caminho, não por prefixo de string (M3)"]
    K -- "sim" --> M{"algum segmento começa por '.'?"}
    M -- "sim" --> N["403 — .env, .git nunca são assets"]
    M -- "não" --> O["readFile — SEM re-verificar o caminho real (F26)"]
```

🟢 `server.ts:229-248`, `:327-353`, `:398-402` O `isWithin` compara o **caminho relativo**, não o prefixo: com `startsWith(root)`, uma raiz `…/app` deixava passar `…/app-x`, e é exactamente esse o vector do teste M3 (`%2e%2e%2f`, que o WHATWG URL mantém como um segmento opaco e o `decodeURIComponent` depois restaura). 🟢 `test/security-m3-path-traversal.audit.test.ts:1-8`

### A40. Guarda de DNS-rebinding

```mermaid
flowchart TD
    A["cabeçalho Host"] --> B{"existe?"}
    B -- "não" --> C["403 — o HTTP/1.1 exige-o"]
    B -- "sim" --> D["minúsculas e trim"]
    D --> E{"começa por '['?"}
    E -- "sim" --> F["mantém a forma IPv6: [::1]:5173 → [::1]"]
    E -- "não" --> G["split(':', 1)[0]: localhost:5173 → localhost"]
    F --> H{"está na allowlist?"}
    G --> H
    H -- "não" --> I["403 — uma página externa com DNS reatado a 127.0.0.1<br/>nunca lê a origem local"]
    H -- "sim" --> J["segue para o routing"]
```

🟢 `server.ts:308-324` A lista é `localhost`, `127.0.0.1`, `[::1]`, `::1`, mais o `host` configurado.

### A41. Contexto hot que sobrevive à troca

🟢 `client.ts:39-101`

```mermaid
flowchart TD
    A["módulo re-importado"] --> B["createHotContext(id)"]
    B --> C{"registry tem o id?"}
    C -- "não" --> D["cria {data: {}, accepted: false, cb: null, disposeCb: null}"]
    C -- "sim" --> E["reata ao registo existente — o data é o MESMO objecto"]
    E --> F["disposeCb = null: a nova corrida volta a registar o seu teardown"]
    D --> G["devolve {data, accept, dispose, invalidate}"]
    F --> G
    G --> H["applyUpdate: dispose(data) → import(path + '?v=' + version) → cb(mod)"]
```

## 7.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R71 | **CSP estrita em todas as respostas**, erros incluídos: o helper `headers()` escreve sempre o `DEV_CSP`. | `server.ts:30-32`, `:86-90` | 🟢 |
| R72 | **HMR por long-poll `fetch`**, não WebSocket nem SSE — assim basta `connect-src 'self'`. | `server.ts:12-14`, `client.ts:108-124` | 🟢 |
| R73 | **Versão por ficheiro:** editar um módulo não invalida o URL das suas dependências, por isso o browser reutiliza a instância de `@dxjs/core` em cache e o grafo de signals sobrevive. | `server.ts:118-122`, `:196` | 🟢 |
| R74 | **O id do contexto hot não leva `?v=`**, por isso a re-importação reata ao mesmo registo e ao mesmo `data`. | `server.ts:218-224`, `client.ts:44-51` | 🟢 |
| R75 | **Módulo alterado sem fronteira hot → recarregamento completo**, em vez de uma troca insegura. | `client.ts:82-86` | 🟢 |
| R76 | **O cliente não confia no `path` que o servidor manda** (L13): só `/@fs/` ou `/@app/`, sem esquema, sem `//`, sem `\` nem NUL, e versão finita ≥ 0; o que falhar vira recarregamento, nunca importação. | `hmr-guard.ts:9-24`, `client.ts:73-80` | 🟢 |
| R77 | **Contenção por semântica de caminho, não por prefixo de string** — `isWithin` compara o relativo (M3). | `server.ts:231-234`, `:398-402` | 🟢 |
| R78 | **O `/@fs` re-verifica o caminho REAL depois de `realpath`**: um symlink dentro do repo com alvo fora não escapa (L4). | `server.ts:332-338` | 🟢 |
| R79 | **Dotfiles e dot-directories nunca são servidos** como assets da aplicação. | `server.ts:235-237` | 🟢 |
| R80 | **O `/@fs` só serve extensões de JS/TS** (`.ts .tsx .js .jsx .mjs`) e só dentro do `REPO_ROOT`. | `server.ts:74`, `:329` | 🟢 |
| R81 | **Erro de transformação → 500 genérico**; a mensagem do esbuild, que embute o código-fonte, vai só para o terminal do programador (L4). | `server.ts:341-349` | 🟢 |
| R82 | **Cursor inválido responde já** com o epoch actual, e acima de 256 esperas o servidor devolve 204 em vez de segurar o socket (L5). | `server.ts:134-136`, `:282-290` | 🟢 |
| R83 | **Allowlist de `Host`** (loopback + host configurado), com a porta retirada e a forma IPv6 preservada (M4). | `server.ts:308-324` | 🟢 |
| R84 | **O watcher ignora ficheiros fora do grafo vivo** (`served`), com 30 ms de *debounce* e lote por conjunto. | `server.ts:163-178` | 🟢 |
| R85 | **`close()` desarma tudo**: o *debounce*, os timers de todas as esperas e o watcher. | `server.ts:386-394` | 🟢 |
| R86 | **O registo de alterações é limitado a 500 entradas**, cortadas pela frente. | `server.ts:159` | 🟢 |

## 7.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F26 | **A guarda L4 ficou só em metade das rotas: o `/@app/` não re-verifica o caminho real.** O `serveStatic` faz `isWithin` e o teste dos dotfiles, e depois `readFile` directo — sem `realpath`. Um symlink dentro da raiz da aplicação com alvo **fora** é servido. **Medido:** sonda com raiz em `tmp`, link `link.css` → ficheiro externo: `/@app/link.css` devolveu **200 e o conteúdo externo**, enquanto o mesmo truque pelo `/@fs` devolveu **403**. | `server.ts:229-248` vs `:332-338` · `test/security-l4-fs-symlink.audit.test.ts` só exercita o `/@fs` | É o mesmo defeito que a auditoria L4 fechou, deixado em aberto na rota irmã. Ambiente de desenvolvimento, só loopback e com a guarda de `Host` — mas a raiz da aplicação é terreno do programador, e `node_modules` costuma estar cheio de symlinks (é assim que os workspaces npm funcionam). 🔴 |
| F27 | **Um módulo editado sem `accept()` põe o browser num ciclo de recarregamento.** O registo de alterações **não é consumido**: `since=0` devolve sempre tudo o que mudou desde o arranque. **Medido:** três pedidos seguidos a `/@dx/hmr?since=0` depois de uma edição devolveram as três vezes `epoch 1 · 1 actualização`. No cliente, `applyUpdate` com `!reg.accepted` chama `fullReload()`; a página recarrega, o `poll(0)` recebe a mesma actualização, e recomeça. | `server.ts:138-142`, `:288` (medido) + `client.ts:81-86`, `:111-115`, `:130` (lido) | O produto é a experiência de desenvolvimento: o sintoma é a página a piscar sem parar até reiniciar o servidor. A metade do servidor está medida; a do cliente é leitura directa — falta a prova de ponta a ponta num browser com um módulo sem `accept()`. 🔴 |
| F28 | **Instalado como dependência, o servidor recusa a própria aplicação e serve o `node_modules`.** O `REPO_ROOT` é `resolve(HERE, "..","..","..")`: a partir de `<proj>/node_modules/@dxjs/dev/dist` isso dá **`<proj>/node_modules`**, não a raiz do projecto. **Medido** com o `dist/index.js` publicado numa árvore `node_modules` montada de propósito: `GET /@fs<proj>/src/app.ts` → **403 Forbidden**; `GET /@fs<proj>/node_modules/@dxjs/dev/src/hmr-guard.ts` → **200**. O `/` continua a devolver 200, logo a página carrega e só o módulo falha. | `server.ts:70-72`, `:329` | Dentro do monorepo a conta dá certo (`packages/dev/src` → raiz) e por isso nenhum portão a apanha; o `package.json` publica um `bin` (`dxdev`) que não pode funcionar. Exactamente invertido: serve a biblioteca e recusa a aplicação. 🔴 |
| F29 | **Uma actualização a quente falhada é silenciosa e nunca é repetida.** O `catch` do `poll` não regista nada, e o cursor `next` já tinha avançado para `msg.epoch` antes do laço: a actualização que rebentou não volta a ser oferecida. Um erro de sintaxe dá 500 no `/@fs`, o `import()` rejeita, e o cliente só espera 1 s e continua. | `client.ts:112-123` | O programador fica sem sinal nenhum vindo do dxjs: o ecrã mantém o código antigo e a consola só mostra o que o próprio browser disser do módulo falhado. Comparar com o `console.log` do caminho feliz (`:100`). 🟡 |
| F30 | **O watcher cobre apenas a `root`.** O `served` acumula caminhos de todo o repositório (a guarda do `/@fs` é o `REPO_ROOT`), mas o `watch` é só sobre `root` e o `onFsEvent` resolve o nome contra `root`. Editar um pacote do monorepo fora da raiz da aplicação **não dispara HMR**, em silêncio. O `dxdev` agrava-o: a omissão é `dirname(dirname(entry))`, ou seja a pasta do exemplo. | `server.ts:166-178`, `:372-374`, `bin/dxdev.mjs:34` | Num monorepo, editar a framework e não ver nada acontecer é o caso de uso mais provável a seguir ao primeiro. Nada no código diz que é intencional. 🟡 |
| F31 | **A omissão da `root` diverge entre o código e a sua própria documentação.** O comentário do campo diz «Defaults to the entry's directory's **parent** that contains it»; o código faz `resolve(options.root ?? dirname(entryAbs))` — a pasta **do** entry. O `bin` segue a versão do comentário. | `server.ts:37-39` vs `:112` vs `bin/dxdev.mjs:34` | Muda o que o watcher vigia e o que o `/@app/` serve. O próprio comentário admite a fragilidade: «in practice pass it». 🟡 |
| F32 | **O `"development": "./src/index.ts"` não carrega a partir de `node_modules`.** O Node recusa *type stripping* dentro de `node_modules`: **medido**, `ERR_UNSUPPORTED_NODE_MODULES_TYPE_STRIPPING`. | `packages/dev/package.json` (`exports.development`) | Encadeia com o F28: a condição `development` — que os próprios scripts do repositório usam em todo o lado — só funciona dentro do monorepo. As condições `node`/`default` apontam ao `dist` e essas carregam. 🟡 |
| F33 | **O `/@dx/client.js` é reconstruído com esbuild a cada pedido**, sem cache, apesar de a origem nunca mudar durante a sessão. | `server.ts:267-280` | Um `esbuild.build` por carregamento de página. Irrelevante no conforto, citado por completude. 🟡 |

---

# 8. Módulo `stream` — `@dxjs/stream`

**Caminho:** `packages/stream` · 5 ficheiros, 551 linhas · 3 ficheiros de teste, **24 testes**.
**Depende de:** `@dxjs/core`. **É usado por:** ninguém (folha). 🟢 **Complexidade:** média-alta.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `feed.ts` | 194 | o buffer reactivo: lote, coalescência, janela, contrapressão |
| `sources.ts` | 186 | adaptadores: `AsyncIterable`, `EventTarget`, WebSocket, SSE |
| `schedule.ts` | 88 | escalonador de três cadências |
| `kafka.ts` | 58 | envelope Kafka e um feed pré-configurado |
| `index.ts` | 25 | superfície pública |

> «mass-data ingestion the UI consumes without a re-render per message» 🟢 `package.json`

## 8.1 A tese: uma actualização por cadência, não por mensagem

Uma fonte que empurra mil mensagens por segundo não pode escrever mil vezes no signal. O `streamFeed` põe o que chega num buffer **pendente** e deixa o escalonador juntar a rajada num único *flush* por tique. O que o UI vê é uma actualização por cadência. 🟢 `feed.ts:1-14`

```mermaid
flowchart LR
    A["fonte: SSE · WebSocket · AsyncIterable · ponte Kafka"] --> B["push(item)"]
    B --> C{"contrapressão?"}
    C -- "cheio" --> D["descarta e conta"]
    C -- "cabe" --> E["pending.push"]
    E --> F["scheduler.request() — idempotente"]
    F --> G["um flush por tique"]
    G --> H["fold: anexar ou upsert por chave"]
    H --> I["janela em anel: corta pela frente"]
    I --> J["untrack + batch: items · lastBatch · dropped"]
    J --> K["o UI lê items() — nova referência, logo notifica"]
```

## 8.2 Algoritmos

### A43. Três cadências

🟢 `schedule.ts:21-88`

| Modo | Mecanismo | Dedupe | Nota |
|---|---|---|---|
| `"microtask"` | `queueMicrotask` + flag `scheduled` | `request()` não faz nada enquanto houver flush pendente | menor latência; o `cancel()` baixa a flag, por isso **um microtask já na fila torna-se no-op** |
| `"raf"` | `requestAnimationFrame` | o handle pendente | **sem relógio de frames degrada para microtask**, para o caminho continuar exercitável fora do DOM |
| `number` | `setTimeout` reiniciado a cada pedido | — | *debounce* de cauda: uma rajada contínua colapsa num único disparo quando acalma |

O detalhe fino está no `"microtask"`: o microtask não se pode cancelar, por isso o cancelamento é feito pela **flag**, não pela fila. 🟢 `schedule.ts:24-29`

### A44. `fold` — anexar ou fazer upsert

```mermaid
flowchart TD
    A["fold(current, incoming)"] --> B{"há key?"}
    B -- "não" --> C["current.concat(incoming) — ordem de chegada"]
    B -- "sim" --> D["next = current.slice()"]
    D --> E["indexByKey: Map de chave → índice, construído sobre current"]
    E --> F["para cada item de incoming, por ORDEM DE CHEGADA"]
    F --> G{"a chave já existe?"}
    G -- "sim" --> H["next[at] = item — last-write-wins"]
    G -- "não" --> I["indexByKey.set(k, next.length) · next.push(item)"]
    H --> F
    I --> F
    F --> J{"há order?"}
    J -- "sim" --> K["next.sort(order) — estável, logo igual posto mantém inserção"]
    J -- "não" --> L["ordem de inserção"]
```

🟢 `feed.ts:75-99` Processar o lote **por ordem de chegada** é o que faz vinte empurrões à mesma chave colapsarem no último valor — e é também o que torna uma reentrega *at-least-once* inofensiva.

### A45. O flush inteiro dentro de um `untrack` + `batch`

```mermaid
flowchart TD
    A["flush()"] --> B{"stopped · paused · pending vazio?"}
    B -- "sim" --> C["não faz nada"]
    B -- "não" --> D["incoming = pending · pending = []"]
    D --> E["untrack(() => batch(() => …))"]
    E --> F["next = fold(items.peek(), incoming)"]
    F --> G{"window e next.length > window?"}
    G -- "sim" --> H["evicted = next.length - window<br/>next.splice(0, evicted) · dropped += evicted"]
    G -- "não" --> I["segue"]
    H --> J["items.set(next) — referência SEMPRE nova"]
    I --> J
    J --> K["lastBatch.set(incoming) — exactamente o que foi dobrado"]
```

🟢 `feed.ts:101-118` As três escritas vão num só `batch`, por isso **nunca existe um estado intermédio meio-aplicado**; e o `untrack` garante que ler `items.peek()` não cria dependências espúrias se o flush correr dentro de um efeito.

### A46. Contrapressão — sobre o buffer pendente

```mermaid
flowchart TD
    A["push(item)"] --> B{"stopped?"}
    B -- "sim" --> C["no-op — nada escreve depois do teardown"]
    B -- "não" --> D{"bp e pending.length ≥ bp.max?"}
    D -- "não" --> E["pending.push · scheduler.request()"]
    D -- "sim" --> F{"política"}
    F -- "drop-newest" --> G["dropped += 1 e REJEITA o que chegou"]
    F -- "drop-oldest / bounded" --> H["overflow = length - max + 1<br/>pending.splice(0, overflow) · dropped += overflow"]
    H --> E
```

🟢 `feed.ts:122-137` A contrapressão protege o **pendente**, não o array visível: quem limita o visível é a `window`.

### A47. Reconciliação do `unsub` quando a fonte termina sincronamente

Este é o caso-limite que o módulo trata com cuidado explícito, e tem teste próprio. 🟢 `feed.ts:170-181`, `test/feed.test.ts:224`

```mermaid
flowchart TD
    A["let unsub = () => {} — declarado ANTES do subscribe<br/>(senão uma fonte síncrona apanhava a zona morta temporal)"] --> B["unsub = source.subscribe(push, ctl)"]
    B --> C{"a fonte chamou ctl.done/error DENTRO do subscribe?"}
    C -- "sim" --> D["stopped já é true: o stop() correu contra o PLACEHOLDER<br/>e o unsub real acabou de ser atribuído, órfão"]
    D --> E["if (stopped) unsub() — liberta-o agora"]
    C -- "não" --> F["onCleanup(stop) — teardown atado ao dono"]
```

### A48. Adaptadores: a flag `closed` em todos

🟢 `sources.ts:33-186` Cada adaptador guarda uma flag para um callback assíncrono tardio nunca empurrar depois do unsubscribe — a mesma disciplina do `@dxjs/transport`.

| Adaptador | Arranque | Fim | Libertação |
|---|---|---|---|
| `fromAsyncIterable` | laço `while (!stopped)` | `done` → `ctl.done()`; excepção → `ctl.error(e)` | `stopped = true`, e no `finally` chama `iterator.return()` |
| `fromEventTarget` | `addEventListener` | **nunca** (F39) | `removeEventListener` |
| `fromWebSocket` | `new WS(url, protocols)` e frame de abertura opcional | `onclose` → `ctl.done()`; `onerror` → `ctl.error` | `ws.close()` |
| `fromEventSource` | `new ES(url)` + dois listeners | só `readyState === 2 (CLOSED)` → `ctl.error` | remove listeners e `es.close()` |

A regra do SSE é a mais subtil: o `EventSource` dispara `error` **enquanto reconecta** (`readyState` 0), e matar o feed nessa altura contrariava o propósito — ingerir **através** das reconexões. 🟢 `sources.ts:165-173`

## 8.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R87 | **Uma actualização de signal por cadência, não por mensagem.** | `feed.ts:5-6`, `schedule.ts:3-5` | 🟢 |
| R88 | **Cada flush escreve uma referência de array nova**, para a igualdade do signal notificar. | `feed.ts:114` | 🟢 |
| R89 | **Todas as escritas de estado num único `untrack`+`batch`**: nunca um estado intermédio meio-aplicado nem dependências espúrias. | `feed.ts:105-117` | 🟢 |
| R90 | **A contrapressão limita o buffer pendente; só a `window` limita o array visível.** | `feed.ts:33`, `:122` | 🟢 |
| R91 | **`drop-newest` rejeita o que chega; `drop-oldest` e `bounded` evictam pela frente** (comportamento idêntico). | `feed.ts:125-134` | 🟢 |
| R92 | **`dropped` conta descartes de contrapressão E evicções da janela.** | `feed.ts:29`, `:112`, `:127` | 🟢 |
| R93 | **Coalescência por chave é last-write-wins**, com o lote processado por ordem de chegada. | `feed.ts:77-95` | 🟢 |
| R94 | **`order` usa `Array.prototype.sort`, que é estável**, por isso itens de igual posto mantêm a ordem de inserção. | `feed.ts:96-97` | 🟢 |
| R95 | **Um push depois de `stop()` é no-op, e `stop()` é idempotente.** | `feed.ts:124`, `:150-155` | 🟢 |
| R96 | **O feed não tem superfície de erro por contrato**: `error` e `done` fazem o mesmo — dobram o que chegou e terminam a ingestão. | `feed.ts:157-168` | 🟢 |
| R97 | **Teardown determinista:** subscreve na criação, pára no dispose do dono. | `feed.ts:174-181` | 🟢 |
| R98 | **Todo o adaptador guarda uma flag `closed`** para um callback tardio nunca empurrar depois do unsubscribe. | `sources.ts:6-8` | 🟢 |
| R99 | **Em SSE só `readyState === 2` é terminal**: um erro transitório não mata o feed, para ingerir através das reconexões. | `sources.ts:165-173` | 🟢 |
| R100 | **`clear()` esvazia o visível e o pendente mas NÃO repõe `dropped`.** | `feed.ts:146-149` | 🟢 |
| R101 | **`resume()` faz flush imediato** do que se acumulou em pausa, e só depois volta à cadência normal. | `feed.ts:142-145` | 🟢 |
| R102 | **O parse por omissão é `JSON.parse` com recurso à string crua.** | `sources.ts:21-28` | 🟢 |
| R103 | **`kafkaFeed` coalesce por `key ?? partition:offset` e ordena por offset ascendente**; com várias partições a ordem é a da entrega do gateway, não global. | `kafka.ts:43-57` | 🟢 |

## 8.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F34 | **O `AbortController` do `fromAsyncIterable` não está ligado a nada.** É criado e abortado no unsubscribe, mas `ac.signal` **nunca é lido** — nem passado ao iterador, nem a um `fetch`. Quem pára o laço é a flag `stopped`. O comentário promete o contrário: «Unsubscribe aborts an internal AbortController AND trips a flag». | `sources.ts:36`, `:65` — as duas únicas ocorrências de `ac` | Código morto com documentação que induz em erro: um leitor conclui que passar um `AsyncIterable` que respeita sinais de aborto o interrompe de imediato, quando na verdade o laço só pára depois de o `next()` em curso resolver. 🔴 |
| F35 | **Uma chave de Kafka igual a string vazia coalesce todos esses registos num só.** `key: (r) => r.key ?? \`${r.partition}:${r.offset}\`` usa `??`, que só cai para o alternativo com `null`/`undefined`: um `key: ""` vindo do gateway é mantido, e **todos** os registos de chave vazia passam a partilhar a mesma chave de coalescência. | `kafka.ts:51` | Last-write-wins sobre chave vazia colapsa registos distintos numa linha só — perda silenciosa de dados num feed de ingestão. Depende de o gateway serializar uma chave de comprimento zero como `""` em vez de `null`; nenhum teste cobre o caso. 🟡 |
| F36 | **Sem `window`, o array visível não tem limite nenhum.** No modo sem chave é `concat` para sempre; no modo com chave, cada flush reconstrói um `Map` sobre o array inteiro — O(n) por flush. A contrapressão não ajuda: ela só olha para o pendente. | `feed.ts:76`, `:79-85`, `:122` | É a omissão: `streamFeed({source})` sem mais nada ingere sem tecto. Está implícito nos comentários, mas um pacote cujo propósito é «mass-data» devia dizê-lo onde se escolhem as opções. 🟡 |
| F37 | **`bounded` é um alias de `drop-oldest`.** A união oferece três políticas; o código trata duas, e o próprio teste o assume: «backpressure bounded: keeps the newest max (== drop-oldest on pending)». | `feed.ts:20`, `:130` · `test/feed.test.ts:150` | Uma API que promete três comportamentos e entrega dois faz o utilizador escolher por superstição. 🟡 |
| F38 | **`defaultParse` devolve a string crua tipada como `T`** quando o `JSON.parse` falha (`return raw as unknown as T`). | `sources.ts:22-28` | Um frame malformado entra no feed como item válido e só rebenta mais tarde, longe da origem, quando alguém ler um campo. 🟡 |
| F39 | **`fromEventTarget` recebe `ctl` e nunca o usa** — nem `done`, nem `error`. | `sources.ts:73-81` | Um feed sobre eventos nunca termina: `stop()` só acontece pelo dono. É coerente com a natureza de um `EventTarget`, mas a assinatura promete um controlador que este adaptador ignora. 🟡 |
| F40 | **`fromWebSocket` usa handlers de propriedade** (`ws.onopen = …`, `ws.onmessage = …`), pisando qualquer handler que o chamador tenha posto no socket que ele próprio passou. | `sources.ts:105-125` | Os outros adaptadores usam `addEventListener`. Com um `WebSocket` injectado (o caso dos testes e de qualquer embrulho) a diferença é observável. 🟡 |
| F41 | **`clear()` não repõe `lastBatch`.** Depois de limpar, `items()` é `[]` mas `lastBatch()` continua a devolver o último lote dobrado. | `feed.ts:146-149` | O `lastBatch` existe para *toasts* e notificações: a seguir a um `clear()` ele descreve conteúdo que já não existe. O `dropped` tem a exclusão documentada; este não. 🟡 |

---

# 9. Módulo `edge` — `@dxjs/edge`

**Caminho:** `packages/edge` · 4 ficheiros, 452 linhas · 5 ficheiros de teste (2 deles auditorias).
**Depende de:** `@dxjs/transport` (só o adaptador). **É usado por:** `@dxjs/dev`. 🟢 **Complexidade:** média.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `grpc.ts` | 226 | cliente gRPC unário nativo sobre `node:http2`, que **lê trailers** |
| `edge.ts` | 147 | handler HTTP agnóstico de runtime (Request → Response) e ponte para Node |
| `grpc-adapter.ts` | 56 | o mesmo canal por detrás da porta `Transport` (ADR 0001) |
| `index.ts` | 23 | superfície pública |

## 9.1 Duas coisas, uma razão

O pacote faz duas coisas que parecem desligadas, e a justificação está escrita: **o browser não consegue ler trailers de HTTP/2**. A `fetch` não expõe API nenhuma para eles, e é por isso que no browser o dxjs fala Connect. Quando o dxjs corre num servidor ou numa *edge* colocada ao lado de um backend gRPC, usa este cliente nativo — sem proxy e sem transcodificação. 🟢 `grpc.ts:3-7`

A outra metade é o handler: **SSR injectável**. O pacote nunca importa um renderizador — quem renderiza passa o HTML ao `htmlResponse`. É isso que mantém a camada de *edge* leve e desacoplada do `@dxjs/server`. 🟢 `edge.ts:3-6`

```mermaid
flowchart TD
    subgraph EDGE["edge.ts — runtime-agnostic"]
        A["Request"] --> B["createEdgeHandler(routes)"]
        B --> C{"routes[url.pathname]"}
        C -- "existe" --> D["await route(request)"]
        C -- "não" --> E["404 text/plain"]
        D --> F["Response"]
    end
    F --> G["Cloudflare Workers · Deno — directo"]
    F --> H["Node — nodeListener(handler)"]
    I["@dxjs/server renderToString"] -. "SSR injectável" .-> J["htmlResponse(html, {csp})"]
    J --> F
```

## 9.2 Algoritmos

### A50. `originFromHeaders` — não confiar no `Host`

Um `Host` injectado envenena o URL do `Request` que todo o resto lê. A guarda é uma expressão regular de autoridade e um recurso ao loopback. 🟢 `edge.ts:62-80`

```mermaid
flowchart TD
    A["headers.host"] --> B{"é string?"}
    B -- "não" --> C["rawHost = ''"]
    B -- "sim" --> D["HOST_RE: nome (com _, comum em redes de contentores)<br/>ou IPv6 entre [], com porta opcional"]
    C --> D
    D --> E{"casa?"}
    E -- "não" --> F["host = 127.0.0.1 — CRLF, espaços, caminho, userinfo, vazio"]
    E -- "sim" --> G{"porta > 65535?"}
    G -- "sim" --> F
    G -- "não" --> H["host = rawHost"]
    F --> I["proto"]
    H --> I
    I --> J{"x-forwarded-proto é EXACTAMENTE 'http' ou 'https'?"}
    J -- "sim" --> K["usa-o"]
    J -- "não" --> L["http — rejeita arrays, listas e valores injectados"]
```

A verificação do intervalo da porta existe por uma razão concreta e medida: uma porta com cinco dígitos passa o teste dos dígitos mas faz o `new Request` **lançar**. 🟢 `edge.ts:70-73`, `test/security-l2-l10-edge-hardening.audit.test.ts:86`

### A51. `nodeListener` — da `IncomingMessage` ao `Request` e de volta

```mermaid
flowchart TD
    A["req.on('data')"] --> B["chunks.push — SEM TECTO (F45)"]
    C["req.on('error')"] --> D["400 e end"]
    E["req.on('end')"] --> F["body = Buffer.concat(chunks)"]
    F --> G["try { toWebRequest(req, body) }"]
    G -- "lança" --> H["400 — rede de segurança: um URL malformado que escape à guarda<br/>sairia como uncaughtException (L10)"]
    G -- "ok" --> I["handler(request)"]
    I -- "resolve" --> J["statusCode · headers.forEach(setHeader) ← colapsa Set-Cookie (F44)"]
    J --> K["await response.arrayBuffer() ← BUFFERIZA TUDO (F42)"]
    K --> L["res.end(buffer)"]
    I -- "rejeita" --> M["500 se os cabeçalhos ainda não saíram"]
```

### A52. Enquadramento gRPC

```mermaid
flowchart LR
    subgraph FRAME["frame(payload)"]
        A["byte 0 = 0 (identity, sem compressão)"] --> B["bytes 1-4 = comprimento, big-endian"]
        B --> C["bytes 5+ = o payload"]
    end
    subgraph DEFRAME["deframe(buf)"]
        D{"< 5 bytes?"} -- "sim" --> E["GrpcError 13: short gRPC frame"]
        D -- "não" --> F["length = getUint32(1, false)"]
        F --> G{"buf.byteLength < 5 + length?"}
        G -- "sim" --> H["GrpcError 13: truncated message body"]
        G -- "não" --> I["buf.slice(5, 5 + length) — só a PRIMEIRA mensagem"]
    end
```

🟢 `grpc.ts:64-86` Os payloads são **bytes opacos**: o canal não conhece protobuf nenhum, só o enquadramento e o transporte. O codec vive no adaptador. 🟢 `grpc.ts:9-11`

### A53. O estado de uma chamada unária

```mermaid
flowchart TD
    A["unary(service, method, bytes, opts)"] --> B["session = acquire()"]
    B --> C{"keepAlive?"}
    C -- "não" --> D["connect(url) — sessão por chamada, fechada no finish"]
    C -- "sim" --> E{"pooled vivo?"}
    E -- "sim" --> F["reutiliza"]
    E -- "não" --> G["liga, guarda, setMaxListeners(0) e arma close/error → drop"]
    B --> H["session.request({:method POST, :path /service/method,<br/>content-type application/grpc+proto, te: trailers})"]
    H --> I{"deadlineMs?"}
    I -- "sim" --> J["stream.setTimeout → close() e reject(GrpcError 4)"]
    H --> K["recolhe grpc-status/grpc-message de DOIS sítios:<br/>'response' (trailers-only) e 'trailers'"]
    K --> L["stream.on('end') → finish"]
    L --> M["status = trailerStatus ?? headerStatus"]
    M --> N{"status definido e ≠ '0'?"}
    N -- "sim" --> O["reject(GrpcError(Number(status), message))"]
    N -- "não" --> P{"corpo vazio?"}
    P -- "sim" --> Q["resolve(Uint8Array vazio) — sucesso sem payload é válido"]
    P -- "não" --> R["resolve(deframe(body))"]
```

🟢 `grpc.ts:127-211` O `finish` é a guarda de idempotência: corre uma vez, remove o listener de erro da sessão e, se não houver *pooling*, fecha a sessão.

## 9.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R104 | **SSR é injectável:** o pacote nunca importa um renderizador; recebe HTML já pronto. | `edge.ts:3-6` | 🟢 |
| R105 | **O encaminhamento é por `pathname` exacto**, sem parâmetros e **sem distinguir método** — quem precisa ramifica dentro do handler. Desconhecido → 404 em `text/plain`. | `edge.ts:44-59` | 🟢 |
| R106 | **Cabeçalhos de segurança por omissão** no `htmlResponse` (`nosniff`, `strict-origin-when-cross-origin`), mas **o valor do chamador ganha** — guarda por `has()` (L2). | `edge.ts:37-39` | 🟢 |
| R107 | **O `Host` não é digno de confiança:** o que não for uma autoridade simples cai para `127.0.0.1`, e a porta é verificada no intervalo porque `new Request` lança (L10). | `edge.ts:62-73` | 🟢 |
| R108 | **`x-forwarded-proto` só é honrado se for exactamente `http` ou `https`** — arrays, listas e valores injectados são rejeitados (L10). | `edge.ts:74-78` | 🟢 |
| R109 | **Construir o `Request` está dentro de um `try`**: um URL malformado responde 400 em vez de sair como `uncaughtException` (L10). | `edge.ts:123-133` | 🟢 |
| R110 | **Só o corpo de métodos com corpo é passado**, e só se tiver bytes. | `edge.ts:98-102` | 🟢 |
| R111 | **O canal gRPC é agnóstico de codec:** payloads são bytes opacos; o codec vive no adaptador. | `grpc.ts:9-11`, `grpc-adapter.ts:19-23` | 🟢 |
| R112 | **O `grpc-status` é lido de dois sítios** — dos trailers (o caso comum) e do próprio HEADERS, para respostas *trailers-only* —, com os trailers a ganhar. | `grpc.ts:161-189` | 🟢 |
| R113 | **Uma chamada com sucesso e sem corpo é válida** e resolve com um `Uint8Array` vazio. | `grpc.ts:196-201` | 🟢 |
| R114 | **`deframe` lê só a primeira mensagem**: é um canal unário, e bytes a mais são ignorados. | `grpc.ts:74-86` | 🟢 |
| R115 | **Sem `keepAlive` abre-se uma sessão por chamada**, fechada quando a chamada assenta; com `keepAlive` reutiliza-se uma, reconectando se cair, e **o `close()` passa a ser obrigatório** (L11). | `grpc.ts:24-30`, `:99-118` | 🟢 |
| R116 | **`setMaxListeners(0)` na sessão em pool:** cada chamada em voo acrescenta o seu listener de erro transitório, e chamadas multiplexadas passavam o tecto de 10 com um aviso espúrio (revisão da L11). | `grpc.ts:107-111` | 🟢 |
| R117 | **O adaptador nativo declara `binary: true` e `serverStream: false`**; pedir streaming lança `transportError("unimplemented")`. | `grpc-adapter.ts:31`, `:52-54` | 🟢 |
| R118 | **`wire.grpc` pode sobrepor serviço e método** do descritor; na ausência, usa os do próprio descritor. | `grpc-adapter.ts:33-47` | 🟢 |
| R119 | **O `timeoutMs` do `CallCtx` vira o `deadlineMs` do canal.** | `grpc-adapter.ts:49` | 🟢 |

## 9.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F42 | **O `nodeListener` bufferiza a resposta inteira: em Node, o streaming do `@dxjs/server` desaparece.** A ponte faz `Buffer.from(await response.arrayBuffer())` e só depois `res.end(buffer)` — para um corpo em `ReadableStream`, isso espera pelo último byte. **Medido:** um handler que emite um pedaço, espera 400 ms e emite outro deu **primeiro byte aos 442 ms e fim aos 443 ms**, com os dois pedaços a chegarem na mesma leitura. | `edge.ts:134-140` (medido) | Todo o capítulo 6 — streaming em ordem, fora de ordem, `<dxs-slot>`, a piscina de concorrência — existe para o browser pintar cedo. Servido por este `nodeListener`, nada disso chega ao browser: o shell só sai quando a última fronteira resolver. É também o caminho que o `@dxjs/dev` usa. 🔴 |
| F43 | **Um `grpc-message` com uma percentagem solta derruba o processo.** O cabeçalho é passado a `decodeURIComponent` dentro do listener de `response`/`trailers`; um valor como `falhou 100%` lança `URIError: URI malformed` **fora** de qualquer `try`, e por estar num listener de evento sai como excepção não apanhada. **Medido:** o processo morreu com `URIError` em `grpc.ts:172`, em vez de rejeitar com um `GrpcError`. | `grpc.ts:168-180` (medido) | A especificação manda percent-encoding, mas quem produz a mensagem é o servidor — um backend que escreva a mensagem crua não degrada a chamada, **mata o cliente**. O cliente gRPC é um caminho de servidor: cai o processo inteiro, não um pedido. 🔴 |
| F44 | **Vários `Set-Cookie` colapsam num só.** O `nodeListener` copia cabeçalhos com `response.headers.forEach((v, k) => res.setHeader(k, v))`, e `setHeader` **substitui**. **Medido:** uma resposta com `a=1` e `b=2` chegou ao cliente como `["b=2; Path=/"]` — o primeiro cookie desapareceu. | `edge.ts:137` (medido) | Sessão e CSRF em dois cookies é o padrão corrente. A correcção é conhecida: usar `response.headers.getSetCookie()` e `res.setHeader("set-cookie", lista)`. 🔴 |
| F45 | **O corpo do pedido não tem tecto.** `req.on("data", chunk => chunks.push(chunk))` acumula sem limite antes de `Buffer.concat`. | `edge.ts:115-122` | Um POST grande esgota a memória do processo. É defensável num servidor de desenvolvimento, menos num pacote que se apresenta como handler de produção «runs unchanged on … Node». 🟡 |
| F46 | **O *deadline* é só do cliente: não vai `grpc-timeout` para o servidor.** O `deadlineMs` arma um `stream.setTimeout` e fecha o stream do lado de cá; o servidor nunca é informado do prazo. | `grpc.ts:154-159` | O gRPC tem um cabeçalho próprio para isto. Sem ele, um servidor continua a gastar recursos numa chamada que o cliente já desistiu — e o cancelamento por fecho de stream é um sinal mais fraco do que um prazo declarado. 🟡 |
| F47 | **Sem `csp`, o `htmlResponse` não protege contra enquadramento.** Põe `nosniff` e `referrer-policy`, mas nem `frame-ancestors` nem `x-frame-options`; quem não passar `csp` fica sem defesa de *clickjacking*. | `edge.ts:34-41` | O teste da L2 chama-lhes «safe default security headers», o que sugere um conjunto completo. O `DEV_CSP` do `@dxjs/dev` traz `frame-ancestors 'none'`, mas aí é o chamador que o fornece. 🟡 |
| F147 | **`@dxjs/edge` declara `@dxjs/core` como dependência de execução e nunca o importa.** **Medido:** zero ocorrências de `@dxjs/core` em `src/`, em `test/` e no `dist/index.js` publicado; `grep -rn "@dxjs" packages/edge/src/ packages/edge/test/` devolve só `@dxjs/transport`. | `packages/edge/package.json` vs `src/` (medido) | Quem instalar o `@dxjs/edge` arrasta um pacote que nunca corre. É a forma inversa do F96 do `@dxjs/seiva`, onde duas dependências declaradas existem só como tipos e desaparecem na compilação. Levantado na revisão cruzada, não na escavação. 🟡 |

> **Hipótese refutada, para registo:** supus que `routes[url.pathname]` deixasse um caminho como `/toString` cair numa propriedade herdada de `Object.prototype`. **Medido: não cai.** As chaves incluem a barra inicial (`/toString`), que não é propriedade de `Object.prototype`; os quatro caminhos testados (`/toString`, `/constructor`, `/__proto__`, `/inexistente`) devolveram todos **404**. Não há defeito aqui. 🟢

---

# 10. Módulo `canvas` — `@dxjs/canvas`

**Caminho:** `packages/canvas` · 5 ficheiros, 449 linhas · 4 ficheiros de teste.
**Depende de:** `@dxjs/core`. **É usado por:** ninguém directamente (o `dependencies.md` dá-lhe fan-in 1 por via do `shell`). 🟢 **Complexidade:** média.
**Referência de desenho:** `DESIGN.md` §13 (F5). 🟢 `index.ts:2`

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `geometry.ts` | 112 | geometria pura: transformações, hit-test, curva da aresta, caixa envolvente |
| `model.ts` | 108 | o grafo reactivo: nós, portas, arestas, serialização |
| `interaction.ts` | 108 | controlador de ponteiro: arrastar, ligar, deslocar, ampliar |
| `render.ts` | 98 | desenho em Canvas 2D |
| `index.ts` | 23 | superfície pública |

## 10.1 Quatro camadas, nenhuma com DOM

A divisão é limpa e é o que torna o pacote testável sem browser: a geometria é pura, o modelo são signals, o renderizador depende **só de um subconjunto declarado** da API 2D (`Ctx2D`), e o controlador opera sobre coordenadas sintéticas. 🟢 `geometry.ts:1-2`, `render.ts:3`, `interaction.ts:2-3`

```mermaid
flowchart LR
    A["model.ts<br/>signals: nodes · edges"] --> B["geometry.ts<br/>puro, sem DOM"]
    A --> C["render.ts<br/>draw(ctx, graph, view)"]
    B --> C
    A --> D["interaction.ts<br/>pointerDown/Move/Up · zoomAt"]
    B --> D
    D -- "graph.moveNode · graph.connect" --> A
    D -- "viewport.set" --> E["Signal&lt;Viewport&gt;"]
    E --> C
    C --> F["um efeito à volta do draw redesenha na mudança"]
```

## 10.2 Algoritmos

### A55. Âncora de uma porta

```mermaid
flowchart TD
    A["portPosition(node, port)"] --> B["same = ports do MESMO kind"]
    B --> C["index = same.indexOf(port) — por IDENTIDADE (F53)"]
    C --> D["y = node.y + ((index + 1) / (same.length + 1)) * node.height"]
    D --> E{"kind"}
    E -- "in" --> F["x = node.x — bordo esquerdo"]
    E -- "out" --> G["x = node.x + node.width — bordo direito"]
```

🟢 `geometry.ts:50-56` A fórmula `(i+1)/(n+1)` distribui as portas uniformemente **sem** nenhuma encostar ao canto: com duas portas dão-se os terços, com três os quartos.

### A56. Hit-test, de cima para baixo

```mermaid
flowchart TD
    A["hitTestNode / hitTestPort"] --> B["itera o array de TRÁS para a frente"]
    B --> C["porque os últimos nós desenham POR CIMA"]
    C --> D{"hitTestNode: o ponto está dentro de nodeBounds?"}
    D -- "sim" --> E["devolve esse nó — o de cima ganha"]
    C --> F{"hitTestPort: distância² ≤ raio²?"}
    F -- "sim" --> G["devolve {node, port}"]
    F -- "não" --> H["continua para as outras portas e nós"]
```

🟢 `geometry.ts:40-73` A distância é comparada ao quadrado, sem raiz. O raio está em **unidades de mundo**, igual ao desenho (R127).

### A57. A curva da aresta

```mermaid
flowchart LR
    A["a = portPosition(nó de origem, porta out)"] --> C["dx = max(40, |b.x − a.x| × 0.5)"]
    B["b = portPosition(nó de destino, porta in)"] --> C
    C --> D["pegas HORIZONTAIS:<br/>c1 = (a.x + dx, a.y) · c2 = (b.x − dx, b.y)"]
    D --> E["fluxo suave da esquerda para a direita,<br/>mesmo quando os nós estão quase colados (o piso de 40)"]
```

🟢 `geometry.ts:86-99`

### A58. A máquina do ponteiro

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> connect: pointerDown sobre uma porta OUT
    idle --> drag: pointerDown sobre um nó
    idle --> pan: pointerDown no vazio
    drag --> drag: pointerMove → graph.moveNode(w − offset)
    pan --> pan: pointerMove → viewport.set(+delta de ECRÃ)
    connect --> connect: pointerMove → cursor = mundo (variável de closure, NÃO signal — F48)
    connect --> idle: pointerUp sobre uma porta IN → graph.connect
    connect --> idle: pointerUp noutro sítio → desiste
    drag --> idle: pointerUp
    pan --> idle: pointerUp
```

🟢 `interaction.ts:55-107` A ordem do `pointerDown` — porta, depois nó, depois vazio — é o que permite agarrar uma porta que está em cima do próprio nó.

O `offset` do arrasto é guardado em **mundo** (`w.x − n.x`), por isso o nó não salta para o cursor; o `last` do deslocamento é guardado em **ecrã**, porque o deslocamento é um delta de pixéis independente do zoom. 🟢 `interaction.ts:70`, `:74`

### A59. Ampliar à volta de um ponto

```mermaid
flowchart TD
    A["zoomAt(px, py, factor)"] --> B["w = screenToWorld(v, px, py) — que ponto do mundo está sob o cursor"]
    B --> C["zoom = clamp(v.zoom × factor, 0.2, 4)"]
    C --> D["viewport.set({x: px − w.x × zoom, y: py − w.y × zoom, zoom})"]
    D --> E["resolve worldToScreen(w) === (px, py):<br/>o ponto sob o cursor não se mexe"]
```

🟢 `interaction.ts:98-103`

## 10.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R120 | **Uma aresta liga sempre `out` → `in`.** Auto-laço, porta inexistente, direcção errada ou duplicado devolvem `null` — nunca lançam. | `model.ts:85-96` | 🟢 |
| R121 | **O id da aresta é derivado dos extremos** (`from.node:from.port->to.node:to.port`), e é isso que torna o duplicado detectável. | `model.ts:53-54`, `:92` | 🟢 |
| R122 | **Remover um nó remove as arestas que lhe tocam**, dos dois lados. | `model.ts:81-84` | 🟢 |
| R123 | **`addNode` recusa um id duplicado com excepção** — é a única operação do modelo que lança. | `model.ts:72` | 🟢 |
| R124 | **Toda a mutação substitui o array** (`set` com uma referência nova), nunca muta em sítio: é o que faz a igualdade do signal notificar. | `model.ts:73-106` | 🟢 |
| R125 | **Portas `in` no bordo esquerdo, `out` no direito**, distribuídas por `(i+1)/(n+1)` da altura, de modo que nenhuma encosta ao canto. | `geometry.ts:48-56` | 🟢 |
| R126 | **O hit-test devolve o de cima:** itera de trás para a frente, porque os últimos elementos desenham por cima. | `geometry.ts:39-46`, `:65` | 🟢 |
| R127 | **O raio do hit-test das portas está em unidades de mundo** (omissão 8), tal como o raio desenhado (4) — coerentes, mas ambos encolhem com o zoom. | `geometry.ts:63`, `render.ts:92` | 🟢 |
| R128 | **A curva usa pegas horizontais** com `dx = max(40, |Δx| × 0.5)`: o piso garante curvatura mesmo com os nós colados. | `geometry.ts:97` | 🟢 |
| R129 | **A ordem de desenho é arestas, depois nós, portas e rótulo** — as arestas passam por baixo. | `render.ts:62-95` | 🟢 |
| R130 | **O renderizador depende só do subconjunto `Ctx2D` declarado**, o que o torna testável com um duplo que grava chamadas. | `render.ts:8-28` | 🟢 |
| R131 | **A ordem do `pointerDown` é porta → nó → vazio**, para uma porta desenhada sobre o nó continuar agarrável. | `interaction.ts:56-75` | 🟢 |
| R132 | **Só se começa a ligar a partir de uma porta `out` e só se fecha numa `in`**; largar noutro sítio desiste sem efeito. | `interaction.ts:60`, `:92` | 🟢 |
| R133 | **O zoom é limitado a `[0.2, 4]`** e mantém fixo o ponto de ecrã sob o cursor. | `interaction.ts:44-45`, `:98-103` | 🟢 |
| R134 | **`edgePath` devolve `null` se um extremo desapareceu**, e o desenho salta a aresta em vez de rebentar. | `geometry.ts:88-94`, `render.ts:66-67` | 🟢 |
| R135 | **O deslocamento soma deltas de ecrã** (independentes do zoom) e o arrasto guarda o desvio em mundo (para o nó não saltar para o cursor). | `interaction.ts:70`, `:82` | 🟢 |

## 10.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F48 | **A pré-visualização da ligação nunca é redesenhada.** O `mode`, o `from` e o `cursor` são variáveis de *closure*, não signals: durante um `connect`, o `pointerMove` só faz `cursor = screenToWorld(…)`, sem escrever signal nenhum. **Medido:** com um efeito a ler `nodes()`, `edges()` e `pending()`, dois `pointerMove` durante uma ligação deram **0 redesenhos**, embora o `pending()` já devolvesse o cursor novo. | `interaction.ts:48-53`, `:84-86`, `:104-106` (medido) | O tipo `PendingConnection` existe explicitamente «for a preview», e o `pending()` é exportado na interface pública. Um renderizador reactivo — o padrão que o próprio pacote recomenda, «wrapping `draw` in an effect redraws on change» — nunca mostra o fio a ser arrastado. Quem quiser a pré-visualização tem de redesenhar à mão em cada evento de ponteiro, e nada o diz. 🔴 |
| F49 | **`removeNode` e `load` escrevem dois signals sem `batch`.** **Medido:** um `removeNode` sobre um nó com uma aresta fez o efeito do renderizador correr **duas vezes** — a primeira com o nó já fora e a aresta ainda lá. | `model.ts:81-84`, `:103-106` (medido) | O `@dxjs/stream` declara a disciplina da casa — «ALL state writes happen inside ONE untrack+batch so a burst never produces a half-applied intermediate state» — e aqui não há um único `batch`. O estado intermédio é inofensivo para o desenho (o `edgePath` devolve `null`), mas é um frame desperdiçado e um precedente que a casa já resolveu noutro sítio. 🔴 |
| F50 | **Tirar uma porta por `updateNode` deixa arestas penduradas.** O `patch` é `Partial<Omit<GraphNode, "id">>`, que inclui `ports`; ao contrário do `removeNode`, não há limpeza de arestas. | `model.ts:43`, `:75-77` vs `:81-84` | A aresta fica no modelo a apontar para uma porta que já não existe. O desenho salta-a (R134), por isso o sintoma é invisível até alguém serializar o grafo ou contar arestas. 🟡 |
| F51 | **`load()` não valida nada:** aceita ids duplicados, arestas para nós inexistentes e arestas com direcção inválida — tudo o que o `addNode` e o `connect` recusam. | `model.ts:103-106` | É a porta de entrada da persistência («Serialises to/from plain JSON»), ou seja, exactamente onde chega estado que ninguém validou. 🟡 |
| F52 | **`toJSON()` é uma cópia rasa.** `{...n}` copia o nó mas **partilha o array `ports` e o `data`** com o grafo vivo: mexer na saída mexe no grafo. | `model.ts:100-102` | O nome e o comentário prometem serialização para persistência; quem fizer `toJSON().nodes[0].ports.push(...)` corrompe o modelo sem o saber. 🟡 |
| F53 | **`portPosition` procura a porta por identidade.** `same.indexOf(port)` devolve `-1` para uma porta equivalente mas não idêntica, e `(-1 + 1)/(n+1) = 0` faz a âncora cair **no bordo superior do nó**, em silêncio. | `geometry.ts:52-53` | É uma função pública que recebe `(node, port)` como dois argumentos soltos, logo nada obriga o chamador a passar o objecto do próprio array do nó — e o resultado errado não se distingue de um resultado válido. 🟡 |
| F54 | **O id da aresta pode colidir.** `` `${from.node}:${from.port}->${to.node}:${to.port}` `` não escapa nada: um nó `a:b` com porta `c` produz o mesmo id que um nó `a` com porta `b:c`. | `model.ts:53-54` | Os ids vêm de quem usa a biblioteca (muitas vezes de dados), e uma colisão faz o `connect` devolver `null` como se fosse duplicado. 🟡 |
| F55 | **`zoomAt` não valida o factor.** `clamp(v.zoom * NaN, 0.2, 4)` propaga `NaN` (`Math.min(4, NaN)` é `NaN`), e o viewport fica com `x`, `y` e `zoom` a `NaN`. | `interaction.ts:36`, `:101` | Um `deltaY` inesperado de um evento de roda convertido em factor é quanto basta; a partir daí nada se desenha e não há erro nenhum. 🟡 |

> **Hipótese refutada, para registo:** supus que os mutadores do `model.ts` — que leem `nodes()` e `edges()` em vez de `peek()`, ao contrário da disciplina do `@dxjs/stream` — provocassem um ciclo de auto-disparo quando chamados dentro de um efeito. **Medido: não provocam.** Um efeito que chama `addNode` correu **uma só vez**; o núcleo não reenfileira um efeito por causa da sua própria escrita. A ausência de `untrack` continua a ser uma divergência de estilo, mas não é o defeito que eu esperava. 🟢

---

# 11. Módulo `shell` — `@dxjs/shell`

**Caminho:** `packages/shell` · 1 ficheiro, 334 linhas · 3 ficheiros de teste.
**Depende de:** `@dxjs/core`, `@dxjs/dom`, `@dxjs/canvas`. **É usado por:** ninguém (folha). 🟢 **Complexidade:** média.

Três primitivas para uma *Cloud Shell*, num único ficheiro: **paleta de comandos** com correspondência difusa, **toasts idempotentes** e um **construtor de grafo de topologia** sobre o `@dxjs/canvas`. 🟢 `index.ts:1-3`

## 11.1 Algoritmos

### A61. `fuzzyMatch` — subsequência com pontuação

```mermaid
flowchart TD
    A["fuzzyMatch(text, query)"] --> B{"query vazia?"}
    B -- "sim" --> C["{score: 0, positions: []} — casa com tudo"]
    B -- "não" --> D["t = text.toLowerCase() · q = query.toLowerCase()"]
    D --> E["para cada carácter da consulta"]
    E --> F["procura-o em t a partir de ti"]
    F --> G{"encontrou?"}
    G -- "não" --> H["null — não é subsequência"]
    G -- "sim" --> I["s = 1"]
    I --> J{"found === last + 1?"}
    J -- "sim" --> K["s += 3 — contíguo"]
    I --> L{"o carácter anterior é fronteira?<br/>(espaço - / _ : .) ou o início"}
    L -- "sim" --> M["s += 5 — fronteira de palavra"]
    I --> N{"last ≥ 0?"}
    N -- "sim" --> O["s −= min(3, salto × 0,5) — penaliza o buraco"]
    K --> P["score += s · positions.push(found) · ti = found + 1"]
    M --> P
    O --> P
    P --> E
    E --> Q["no fim: t.indexOf(q)"]
    Q --> R{"a consulta aparece contígua?"}
    R -- "sim" --> S["score += 10"]
    S --> T{"e na fronteira?"}
    T -- "sim" --> U["score += 10 — é isto que põe 'Terminal' acima de um acerto disperso"]
```

🟢 `index.ts:51-91` **Medido:** `"term"` dá **41** em `"Terminal"`, **38** em `"Open Terminal"` e `null` em `"Trace memory"` (onde não há `m` depois do `r`).

### A62. `highlightSegments` — realce sem estilo inline

```mermaid
flowchart TD
    A["highlightSegments(title, query)"] --> B{"consulta vazia?"}
    B -- "sim" --> C["[title]"]
    B -- "não" --> D["m = fuzzyMatch(title, q)"]
    D --> E{"sem acerto ou sem posições?"}
    E -- "sim" --> F["[title] — p.ex. a consulta só casou nas keywords"]
    E -- "não" --> G["hit = Set(m.positions)"]
    G --> H["percorre title, acumulando um 'run'"]
    H --> I{"mudou de dentro/fora do realce?"}
    I -- "sim" --> J["flush: empurra o run como texto<br/>ou como html&#96;&lt;mark class=dx-cmdk-hl&gt;&#96;"]
    I -- "não" --> H
    J --> H
```

🟢 `index.ts:103-127` O texto passa pelo *sink* escapado do `@dxjs/dom` e o `<mark>` leva **classe**, não estilo inline — é o que mantém a CSP estrita.

### A63. Toast idempotente

```mermaid
flowchart TD
    A["notify(toast)"] --> B["i = índice do toast com a mesma key"]
    B --> C{"existe?"}
    C -- "sim" --> D["copia o array e substitui NO SÍTIO<br/>→ sem segundo toast"]
    C -- "não" --> E["acrescenta ao fim"]
    D --> F["toastsSig.set(novo array)"]
    E --> F
    F --> G["a vista usa list() com chave: a identidade de nó sobrevive"]
```

🟢 `index.ts:249-259`, `:266-273` É a propriedade que torna seguro chamar `notify` de dentro de uma operação que repete.

### A64. Grelha da topologia

```mermaid
flowchart LR
    A["serviço i"] --> B["col = floor(i / perColumn)"]
    A --> C["row = i % perColumn"]
    B --> D["x = 40 + col × colGap (220)"]
    C --> E["y = 40 + row × rowGap (110)"]
    D --> F["nó 160 × 64 com portas fixas in e out"]
    E --> F
    F --> G["por cada ligação: connect(from:out → to:in)"]
    G --> H["o connect devolve null em extremos desconhecidos → ligação saltada"]
```

🟢 `index.ts:305-333`

## 11.2 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R136 | **A correspondência é por subsequência insensível a maiúsculas**: o que não for subsequência devolve `null`; consulta vazia dá `score 0` e nenhuma posição. | `index.ts:51-70` | 🟢 medido |
| R137 | **Pontuação:** +1 base por carácter, +3 contíguo, +5 em fronteira de palavra, −`min(3, salto × 0,5)` pelo buraco; e no fim +10 por substring contígua, +10 extra se essa substring começar numa fronteira. **O início do texto conta como fronteira.** | `index.ts:71-89` | 🟢 |
| R138 | **O ranking usa `title + keywords`; o realce usa só o título** — uma consulta que só case nas keywords mostra o título sem marcas. | `index.ts:140`, `:99-107` | 🟢 |
| R139 | **`sort` é estável**, por isso comandos com o mesmo score mantêm a ordem de declaração. | `index.ts:137-143` | 🟢 |
| R140 | **Consulta vazia devolve todos os comandos**, sem ordenar. | `index.ts:135-136` | 🟢 |
| R141 | **Uma consulta nova repõe o realce no topo**; `moveSelection` limita ao intervalo e não faz nada com zero resultados. | `index.ts:146-154` | 🟢 |
| R142 | **`runActive` fecha a paleta primeiro e só depois corre o comando** — o comando já corre com a paleta escondida. | `index.ts:155-162` | 🟢 |
| R143 | **CSP-safe por construção:** classes e `@event`, texto pelo *sink* escapado, `<mark>` com classe e sem estilo inline, nenhum handler embutido. | `index.ts:1-3`, `:102` | 🟢 |
| R144 | **Toast idempotente pela `key`:** repetir `notify` com a mesma chave **actualiza no sítio** em vez de duplicar. | `index.ts:230-231`, `:249-259` | 🟢 |
| R145 | **A lista de toasts usa `list()` com chave**, por isso a reconciliação preserva a identidade dos nós. | `index.ts:266-273` | 🟢 |
| R146 | **Grelha da topologia:** `perColumn` 4, `colGap` 220, `rowGap` 110, nós de 160×64, portas fixas `in`/`out` com nome. | `index.ts:310-328` | 🟢 |
| R147 | **Ligações inválidas são saltadas em silêncio**, porque o `connect` do `@dxjs/canvas` devolve `null`. | `index.ts:330-332` | 🟢 |

## 11.3 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F56 | **O realce aponta para os caracteres errados quando `toLowerCase()` muda o comprimento.** As `positions` são índices em `t` (minúsculas), mas o `highlightSegments` percorre `title` (original). **Medido:** `fuzzyMatch("İstanbul", "ist")` devolve `[0, 2, 3]`, que no texto original apontam `İ`, `t`, `a` — o realce marcaria **«İta»** em vez de «İst»; `"İstanbul".length` é 8 e `.toLowerCase().length` é 9. | `index.ts:53`, `:77`, `:117-124` (medido) | Turco, lituano e alemão (ß/ẞ) têm destes casos. O defeito é silencioso: o utilizador vê as letras erradas sublinhadas numa paleta que é a porta de entrada da aplicação. 🔴 |
| F57 | **A paleta abre sem foco, e o `Escape` só funciona se o `input` estiver focado.** O `show()` só escreve o signal; o handler de teclado está no `<input>`, logo com o foco noutro sítio nem `Escape`, nem `ArrowUp/Down`, nem `Enter` fazem seja o que for. | `index.ts:180-189`, `:209-212` | Uma paleta de comandos abre-se por atalho e espera-se que se escreva já. Hoje é preciso clicar no campo primeiro. O `role="dialog"` agrava: não há foco inicial, nem armadilha de foco, nem devolução do foco ao fechar. 🟡 |
| F58 | **A relação entre o campo e a lista não é anunciada.** O `<ul>` é `role="listbox"` e os itens são `role="option"` com `aria-selected`, mas o `<input>` não é `role="combobox"`, não tem `aria-controls` nem `aria-activedescendant`. | `index.ts:182-199` | Num leitor de ecrã, mover a selecção com as setas não anuncia nada: o foco nunca sai do campo e nada o liga à opção realçada. 🟡 |
| F59 | **`results()` é recalculado do zero em cada chamada.** Não há memo: a vista chama-o, o `moveSelection` chama-o só para saber o comprimento e o `runActive` chama-o outra vez — cada um refaz o varrimento difuso e a ordenação. | `index.ts:134-144`, `:151`, `:160` | Numa paleta com centenas de comandos, cada tecla premida paga várias vezes o mesmo trabalho. O `@dxjs/core` tem derivados com cache, que o pacote nem importa. 🟡 |
| F60 | **`topologyGraph` lança com dois serviços do mesmo id.** O `addNode` do `@dxjs/canvas` lança em id duplicado (R123), e o construtor não o apanha — enquanto o contrato só promete que «invalid links … are skipped». | `index.ts:314-329` | Uma topologia vem de dados de um sistema vivo, onde ids repetidos acontecem. O comportamento é assimétrico: ligações inválidas degradam, serviços inválidos rebentam. 🟡 |
| F61 | **Os toasts não têm tecto nem dispensa automática.** O `notify` acrescenta indefinidamente e só o `dismiss` ou o `clear` tiram; nada expira. | `index.ts:246-283` | Numa consola que notifica cada operação, a pilha cresce sem fim e tapa o ecrã. A idempotência por chave ajuda nas repetições, mas não em eventos distintos. 🟡 |
| F62 | **`perColumn: 0` produz coordenadas infinitas.** `Math.floor(i / 0)` é `Infinity`, logo `x = 40 + Infinity × colGap`. | `index.ts:310`, `:315` | Valor de configuração vindo de fora, sem validação; o grafo fica a desenhar em `Infinity` sem erro nenhum. 🟡 |

---

# 12. Módulo `soap` — `@dxjs/soap`

**Caminho:** `packages/soap` · 3 ficheiros, 297 linhas · 2 ficheiros de teste (um é auditoria).
**Depende de:** `@dxjs/transport`. **É usado por:** ninguém (folha). 🟢 **Complexidade:** média.
**ADR:** `0001-transport-port-and-adapters.md` — é um perfil da porta.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `soap.ts` | 204 | o adaptador SOAP 1.1/1.2, o escape de XML e o codec plano por omissão |
| `wsdl.ts` | 85 | leitor de WSDL 1.1 → `MethodDescriptor` |
| `index.ts` | 8 | superfície pública |

## 12.1 A separação que o pacote escolhe

O **pedido** é construído pelo adaptador; a **resposta** é produzida por um `codec` substituível. A razão está escrita: um backend com uma forma de resposta idiossincrática só tem de trocar o descodificador. O `flatXmlCodec` que vem na caixa cobre respostas planas, e nada mais. 🟢 `soap.ts:3-9`

```mermaid
flowchart LR
    A["app"] --> B["Transport.unary(descritor, req)"]
    B --> C["renderParams: &lt;chave&gt;valor escapado&lt;/chave&gt;"]
    C --> D["buildEnvelope: Envelope · Body · operação"]
    D --> E["fetch POST com content-type por versão"]
    E --> F["texto da resposta"]
    F --> G{"!res.ok ou hasFault?"}
    G -- "sim" --> H["transportError('soap', faultstring ou Reason/Text ou HTTP n)"]
    G -- "não" --> I["codec.decode(method, xml)"]
    I --> J["flatXmlCodec (omissão) ou o codec do utilizador"]
```

## 12.2 Algoritmos

### A65. A guarda de injecção (M5): nomes não são texto

É a ideia central da auditoria M5 e está dita em duas linhas: **um nome de etiqueta é estrutura, não texto — não pode ser escapado como um valor**. Logo, um nome de elemento ou de operação com metacaracteres de marcação ou vazio não é um nome, é uma injecção. 🟢 `soap.ts:60-69`

```mermaid
flowchart TD
    A["nome de elemento ou operação"] --> B{"casa /^[A-Za-z_][\w.:-]*$/ ?"}
    B -- "não" --> C["transportError('soap', 'invalid XML … name (possible injection)')<br/>LANÇADO ANTES de qualquer envelope sair"]
    B -- "sim" --> D["emite &lt;nome&gt;…&lt;/nome&gt;"]
    C --> E["rejeita x&gt;&lt;script · a xmlns=… · a/ · ''"]
    F["VALOR"] --> G["escapeXml: & &lt; &gt; \" '"]
    G --> D
```

O escape e a guarda são a mesma defesa vista dos dois lados: **valores escapam-se, nomes validam-se**. 🟢 `soap.ts:50-58`, `:71-76`, `:88`, `:96`

### A66. O codec plano, e os seus limites declarados

```mermaid
flowchart TD
    A["flatXmlCodec.decode(method, xml)"] --> B["isola &lt;Body&gt;…&lt;/Body&gt; (qualquer prefixo)"]
    B --> C["o invólucro da resposta é o PRIMEIRO elemento dentro do Body"]
    C --> D["varre os filhos directos com uma retro-referência ao nome"]
    D --> E{"o texto do filho contém outro elemento?"}
    E -- "sim" --> F["salta — só folhas"]
    E -- "não" --> G["result[tag] = unescapeXml(texto.trim())"]
    G --> D
    D --> H["devolve o objecto plano"]
```

🟢 `soap.ts:133-153` A limitação está escrita em maiúsculas no próprio ficheiro: **não é um parser de XML**, assume invólucro plano com filhos folha, sem aninhamento, sem atributos de interesse, sem etiquetas repetidas e sem espaços de nomes nas folhas.

A ordem do `unescapeXml` importa e está certa: `&amp;` é substituído **em último**, senão um `&amp;lt;` virava `<`. O `escapeXml` faz o inverso — `&` **primeiro**. 🟢 `soap.ts:51-57`, `:156-163`

### A67. O leitor de WSDL

```mermaid
flowchart TD
    A["wsdlOperations(xml, opts)"] --> B["service = nome do portType, ou do service, ou o fallback ('soap')"]
    A --> C["collectActions: por cada bloco &lt;operation name=X&gt;…&lt;/operation&gt;,<br/>procura &lt;soap:operation soapAction=Y/&gt; LÁ DENTRO"]
    A --> D["collectOperationNames: só dentro do &lt;portType&gt; (ou o documento todo se não houver)"]
    D --> E["dedupe por Set"]
    E --> F{"isXmlName(nome)?"}
    F -- "não" --> G["SALTA — o nome viraria o elemento do Body (M5, defesa em profundidade)"]
    F -- "sim" --> H["method({id, service, method, wire.soap, idempotent: false})"]
    C --> H
```

🟢 `wsdl.ts:16-85` O `action` só entra no `wire.soap` quando foi mesmo encontrado no *binding* — não há `action: ""` inventado. 🟢 `wsdl.ts:72-74`

## 12.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R148 | **Valores escapam-se, nomes validam-se.** `escapeXml` cobre `& < > " '`; `isXmlName` aceita um subconjunto conservador da produção `Name` do XML. | `soap.ts:50-69` | 🟢 |
| R149 | **A guarda lança antes de qualquer envelope sair** — nem a chave de um parâmetro nem o nome da operação chegam à rede se forem inválidos (M5). | `soap.ts:71-76`, `:88`, `:96` | 🟢 |
| R150 | **`renderParams` salta `undefined`** mas emite `null` como a string `"null"`. | `soap.ts:86-90` | 🟢 |
| R151 | **O `content-type` muda com a versão:** `text/xml; charset=utf-8` (1.1) ou `application/soap+xml` (1.2); o cabeçalho `SOAPAction` **só é enviado na 1.1**. | `soap.ts:180-184` | 🟢 |
| R152 | **`ctx.meta` é espalhado nos cabeçalhos** antes do `SOAPAction`, logo não pode substituí-lo na 1.1. | `soap.ts:180-184` | 🟢 |
| R153 | **Uma resposta é erro se `!res.ok` OU se tiver Fault**, e a mensagem vem do `faultstring` (1.1), do `Reason/Text` (1.2) ou, em último caso, de `HTTP <status>`. | `soap.ts:194-197` | 🟢 |
| R154 | **O adaptador é só unário:** SOAP não tem streaming nativo, e `serverStream` lança `transportError("unimplemented")`. | `soap.ts:200-202` | 🟢 |
| R155 | **O `flatXmlCodec` é um varrimento limitado, não um parser**, e a limitação está declarada no código. | `soap.ts:123-132` | 🟢 |
| R156 | **A ordem de (des)escape é a correcta:** `&` primeiro a escapar, `&amp;` último a desescapar. | `soap.ts:51-57`, `:156-163` | 🟢 |
| R157 | **O WSDL é lido por varrimento limitado**, só nas formas comuns do WSDL 1.1 — sem grafo de *imports* nem permutações de espaços de nomes. | `wsdl.ts:1-5` | 🟢 |
| R158 | **Operações com nome inválido são saltadas em silêncio** pelo leitor de WSDL (defesa em profundidade da M5). | `wsdl.ts:53-56` | 🟢 |

## 12.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F63 | **Um pedido aninhado é serializado como `[object Object]`.** O `renderParams` faz `String(value)` em cada valor: um objecto vira `[object Object]`, um array vira os elementos unidos por vírgula, uma data vira a sua representação local. | `soap.ts:82-91` | O tipo do parâmetro é o `Req` genérico do descritor, sem restrição a valores planos; quem passar uma estrutura aninhada — o caso normal em SOAP — envia lixo ao servidor **sem erro nenhum**. O codec de resposta é substituível para cobrir formas ricas; o de pedido não é. 🔴 |
| F64 | **Na SOAP 1.2 o `wire.action` é ignorado por completo.** A acção só é enviada como cabeçalho `SOAPAction`, e isso só acontece na 1.1; a 1.2 transporta-a no parâmetro `action` do `content-type` (`application/soap+xml;action="…"`), que aqui nunca é escrito. | `soap.ts:180-184` | Um descritor vindo do `wsdlOperations` traz o `action` do *binding*; configurado com `soapVersion: "1.2"`, esse valor desaparece em silêncio e servidores que encaminham por acção recusam a chamada. 🟡 |
| F65 | **`hasFault` varre a resposta inteira.** A expressão `/<(?:\w+:)?Fault[\s>]/i` é aplicada ao documento todo: uma resposta de negócio com um elemento chamado `<Fault>` é lida como falha. | `soap.ts:118-121`, `:194` | O domínio SOAP está cheio de campos chamados *Fault*. A verificação devia ser feita dentro do `Body` e no elemento de topo, como o codec já faz para isolar o invólucro. 🟡 |
| F66 | **Uma descodificação falhada é indistinguível de uma resposta vazia.** Se nenhuma das expressões casar, o `flatXmlCodec` devolve `{}` — o mesmo que devolve para uma operação sem resultados. | `soap.ts:141-151` | O chamador não tem como saber que o XML não foi compreendido, e o `Res` tipado mente. Um `codec` próprio pode lançar; o que vem na caixa nunca lança. 🟡 |

---

# 13. Módulo `openapi` — `@dxjs/openapi`

**Caminho:** `packages/openapi` · 3 ficheiros, 268 linhas · 2 ficheiros de teste (um é auditoria).
**Depende de:** `@dxjs/transport`. **É usado por:** ninguém (folha). 🟢 **Complexidade:** média.
**ADR:** `0001`, §7.

> «turns an openapi.json into typed MethodDescriptors + @dxjs/forms validators (**no build, no eval, strict-CSP safe**)» 🟢 `package.json`

## 13.1 A tese: compilar sem emitir código

A promessa é lida em tempo de execução: a aplicação carrega o `openapi.json` e recebe um cliente tipado e validado sobre **qualquer** adaptador da porta, sem passo de compilação e sem `eval`. O «compilador» de validadores devolve um *closure*, não código gerado. 🟢 `openapi.ts:1-4`, `schema.ts:104-125`

```mermaid
flowchart TD
    A["openapi.json"] --> B["openapi(doc)"]
    B --> C["por cada path × verbo conhecido"]
    C --> D["id = operationId ou sintetizado"]
    D --> E["method({id, service, wire.http: {method, path, query}, idempotent})"]
    C --> F["esquema = corpo (POST/PUT/PATCH) ou parâmetros"]
    F --> G["compileValidator(esquema, resolver de $ref)"]
    E --> H["methods[id]"]
    G --> I["validators[id]"]
    H --> J["openapiClient(doc, transport).call(id, req, ctx)"]
    I --> K["plugável directamente no createForm do @dxjs/forms"]
```

## 13.2 Algoritmos

### A68. Do documento aos descritores

| Decisão | Regra |
|---|---|
| verbos reconhecidos | `get post put patch delete head options` |
| idempotência | `get head put delete options` — **`patch` e `post` não** |
| corpo | só `post put patch`; os outros levam o pedido como *query* (`query: !hasBody`) |
| `service` | primeira *tag*, ou o primeiro segmento do caminho, ou `"api"` |
| `id` | `operationId`, ou `<verbo><SegmentosCapitalizados>` |
| esquema a validar | corpo (se o verbo o tiver) **ou** parâmetros de `query`/`path` |

🟢 `openapi.ts:22-24`, `:89-105`

### A69. Caminho com parâmetros

```mermaid
flowchart TD
    A["pathValue(template)"] --> B{"contém '{'?"}
    B -- "não" --> C["devolve a string literal"]
    B -- "sim" --> D["devolve (req) => template.replace(/\{(\w+)\}/g, …)"]
    D --> E["encodeURIComponent(String(req?.[k] ?? ''))"]
    E --> F["um parâmetro em falta vira string VAZIA, sem erro"]
```

🟢 `openapi.ts:46-53`

### A70. O portão anti-ReDoS

O `pattern` vem de um `openapi.json` **não confiável** e é corrido contra texto do utilizador: é um vector de ReDoS declarado no próprio ficheiro. A defesa tem duas partes — rejeitar padrões com «quantificador aninhado» e limitar o comprimento da entrada a 2048 — e as regexes são postas em cache. 🟢 `schema.ts:33-56`

```mermaid
flowchart TD
    A["safePattern(src)"] --> B{"já está em cache?"}
    B -- "sim" --> C["devolve o que lá está (pode ser null)"]
    B -- "não" --> D{"NESTED_QUANTIFIER casa?<br/>/\([^()]*[+*{][^()]*\)[+*{?]/"}
    D -- "sim" --> E["re = null — tratado como SEM pattern"]
    D -- "não" --> F["try { new RegExp(src) } catch { null }"]
    F --> G["guarda em cache e devolve"]
    E --> G
    H["checkValue"] --> I{"re e value.length ≤ 2048?"}
    I -- "sim" --> J["re.test(value)"]
    I -- "não" --> K["salta a verificação — o servidor revalida"]
```

### A71. O validador compilado

```mermaid
flowchart TD
    A["compileValidator(schema, resolve)"] --> B["root = deref(schema) — segue $ref até 10 níveis"]
    B --> C["props = root.properties · required = Set(root.required)"]
    C --> D["devolve (values) => errors"]
    D --> E["por cada chave de props (NÃO de required — F68)"]
    E --> F["sub = deref(props[key])"]
    F --> G{"val é undefined, null ou ''?"}
    G -- "sim e obrigatório" --> H["errors[key] = 'is required'"]
    G -- "sim e opcional" --> I["salta"]
    G -- "não" --> J["checkValue: tipo → comprimento → email → pattern → min/max → enum"]
    J --> K{"erro?"}
    K -- "sim" --> L["errors[key] = mensagem (a PRIMEIRA, só uma por campo)"]
```

🟢 `schema.ts:79-125`

## 13.3 Regras

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R159 | **Sem emissão de código e sem `eval`:** o validador é um *closure*, não código gerado — é o que mantém a CSP estrita. | `openapi.ts:1-4` | 🟢 |
| R160 | **Idempotência por verbo:** `get head put delete options` sim; `post` e `patch` não. | `openapi.ts:23` | 🟢 |
| R161 | **Só `post put patch` levam corpo**; os restantes levam o pedido como *query* (`query: !hasBody`). | `openapi.ts:24`, `:100` | 🟢 |
| R162 | **O esquema do corpo prefere `application/json`** e, na falta dele, usa o primeiro `content` que existir. | `openapi.ts:55-59` | 🟢 |
| R163 | **Só parâmetros `query` e `path` entram no esquema**; `header` e `cookie` são ignorados. Sem `schema`, assume-se `{type: "string"}`. | `openapi.ts:62-72` | 🟢 |
| R164 | **`$ref` é seguido até 10 níveis** e só dentro de `#/components/schemas/…`. | `schema.ts:26-31`, `:58-64` | 🟢 |
| R165 | **O âmbito do validador é uma só camada:** as propriedades próprias do objecto, `required`, tipo, `format: email`, `pattern`, min/maxLength, minimum/maximum e `enum`. | `schema.ts:1-5` | 🟢 |
| R166 | **Vazio conta como ausente:** `undefined`, `null` e `""` disparam «is required» num campo obrigatório e são aceites num opcional. | `schema.ts:115-120` | 🟢 |
| R167 | **Uma mensagem por campo** — a primeira que falhar. | `schema.ts:80`, `:121-122` | 🟢 |
| R168 | **Um `pattern` impossível de compilar não é erro do cliente:** é tratado como «sem pattern». | `schema.ts:49-52` | 🟢 |
| R169 | **`method(id)` lança para um id desconhecido; `validator(id)` devolve um validador vazio.** | `openapi.ts:110-115` | 🟢 |

## 13.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F67 | **O portão anti-ReDoS deixa passar três formas exponenciais conhecidas, e o tecto de 2048 caracteres não serve de nada.** A heurística `NESTED_QUANTIFIER` apanha `(a+)+$` e `(a*)*$`, mas **não** apanha `((a+))+$` (o mesmo padrão com um grupo a mais), `(a\|a)*$` (alternância sobreposta, sem quantificador interno) nem o clássico do OWASP `^(([a-z])+.)+[A-Z]([a-z])+$`. **Medido** com o validador real: `(a+)+$` e `(a*)*$` resolvem em **0,4–0,5 ms** (rejeitados pelo portão), enquanto `((a+))+$` e `(a\|a)*$` com **26 caracteres** não terminaram em **10 segundos**. A curva do padrão do OWASP é inequívoca: **1,8 ms** (n=20) → **9,5** (24) → **65** (28) → **168** (30) → **462** (32); a do `(a\|a)*$`: **63 ms** (18) → **296** (20) → **1167** (22). | `schema.ts:40-56`, `:89-94` (medido) | O próprio comentário diz ao que vem: «freezes the tab». O tecto de 2048 caracteres é irrelevante quando 22 bastam para um segundo e 26 para sempre — a explosão é no comprimento da **entrada**, e a entrada típica de um formulário já lá está. É um `openapi.json` de terceiros a congelar o separador do utilizador. 🔴 |
| F68 | **Um campo obrigatório que não esteja em `properties` nunca é exigido.** O laço percorre `Object.keys(props)`; uma chave presente só em `required` é simplesmente ignorada. | `schema.ts:107-112` | O documento continua válido em OpenAPI, e o formulário aceita submeter sem o campo — o erro só aparece no servidor. Silencioso dos dois lados. 🟡 |
| F69 | **`allOf`, `oneOf` e `anyOf` não existem para este compilador.** Um esquema composto — a forma mais comum de reutilização em OpenAPI 3 — não tem `properties` próprias, logo o validador produzido não valida **nada**. | `schema.ts:9-23`, `:105-108` | O âmbito declarado (R165) não os menciona, mas o resultado não é «valida menos»: é «valida zero», sem aviso. Com `$ref` resolvido para um `allOf`, o `deref` devolve o esquema composto e o `properties` fica vazio. 🟡 |
| F70 | **Ids sintetizados podem colidir e a última operação ganha.** `operationId` remove `{}` dos segmentos, por isso `/users/{id}` e `/users/id` geram ambos `getUsersId`; `methods[id] = …` sobrescreve sem avisar. | `openapi.ts:35-44`, `:96` | Dois caminhos distintos passam a ser um só descritor, e as chamadas ao primeiro vão para o segundo. 🟡 |
| F71 | **Um parâmetro de caminho em falta produz um caminho mutilado, sem erro.** `template.replace(…, req?.[k] ?? "")` transforma `/users/{id}` em `/users/`. | `openapi.ts:49-52` | O pedido parte para uma rota diferente da pretendida — tipicamente a listagem em vez do item. O validador até podia apanhá-lo, mas nos verbos com corpo o esquema dos parâmetros nem sequer é usado (R161). 🟡 |
| F72 | **A cache de regexes é global ao módulo e não tem tecto.** `reCache` é um `Map` de módulo partilhado por todos os documentos e nunca é esvaziado. | `schema.ts:42` | Numa aplicação que carregue vários `openapi.json`, a cache cresce com o número de padrões distintos já vistos. Pequeno, mas é estado global num pacote que não tem outro. 🟡 |

> **Adenda (achado F113, registado no capítulo 19):** `method(id)` e `validator(id)` fazem a procura em objectos simples (`methods[id]`, `validators[id]`), por isso o contrato «lança para um id desconhecido» é falso para as chaves do protótipo. **Medido:** `method("toString")` e `method("constructor")` devolvem funções do `Object.prototype` em vez de lançar, e `validator("toString")` devolve `Object.prototype.toString` em vez do validador vazio. 🟢 `openapi.ts:108-116`

---

# 14. Módulo `charts` — `@dxjs/charts`

**Caminho:** `packages/charts` · 3 ficheiros de origem, 262 linhas · 1 ficheiro de teste (5 testes) · 1 folha de estilo (`charts.css`).
**Depende de:** `@dxjs/core`, `@dxjs/dom`, `@dxjs/component` e **`chart.js@^4.6.1`**. **É usado por:** nenhum pacote (folha), mas sim pelo `examples/delonix-dx-console` e pela demonstração `e2e/csp/chart.app.ts`. 🟢 **Complexidade:** baixa.
**ADR:** `0001` (a porta e os sinais), DESIGN.md §1 (orçamento de tamanho).

> «Unlike the core packages, @dxjs/charts carries a runtime dependency (chart.js) and is therefore **EXEMPT from the core size budgets** — a deliberate trade for a mature charting engine.» 🟢 `index.ts:9-11`

Este é o único pacote dos 24 com uma dependência de execução de terceiros. A escolha é assumida por escrito e tem uma justificação técnica explícita: o Chart.js v4 não usa `eval` nem `new Function` e desenha em píxeis de `<canvas>`, logo não precisa de estilos em linha para o gráfico — passa na mesma CSP estrita (`script-src 'self'; style-src 'self'`) que o resto do dxjs. 🟢 `index.ts:1-7`, `chart.ts:3-6`

## 14.1 A arquitectura: duas camadas e um mapeador puro

```mermaid
flowchart TD
    subgraph puro["config.ts — puro, sem chart.js em execução"]
        S["ChartSpec {kind, labels, series, options}"] --> B["buildConfig(spec)"]
        B --> C["ChartConfiguration do Chart.js"]
    end
    subgraph imp["chart.ts — as duas camadas"]
        M["mountChart(canvas, spec)"] --> R["createRoot"]
        R --> E["effect: lê o spec"]
        E --> C
        E --> N{"já existe instância?"}
        N -- não --> I["new Chart(canvas, config)"]
        N -- sim --> U["chart.data = next.data<br/>chart.options = next.options<br/>chart.update()"]
        R --> D["onCleanup: chart.destroy()"]
        H["chart(spec, opts)"] --> ID["id = dxc{seq++}"]
        ID --> OM["onMount: document.querySelector('canvas[data-dxc=id]')"]
        OM --> M
        H --> TPL["html`&lt;div class='dx-chart-wrap'&gt;&lt;canvas/&gt;&lt;/div&gt;`"]
    end
    REG["Chart.register(13 peças)"] -.->|no carregamento do módulo| I
```

A separação é limpa e é o melhor deste pacote: `config.ts` importa **apenas tipos** do `chart.js` (apagados na compilação), por isso o mapeamento inteiro é testável em `node` sem canvas — e é exactamente isso que os 4 primeiros testes fazem. 🟢 `config.ts:1-6`, `:14`

## 14.2 Algoritmos

### A72. Do `ChartSpec` à configuração do Chart.js

| Decisão | Regra medida |
|---|---|
| paleta | `opts.palette` só vence se tiver comprimento; caso contrário `DX_PALETTE` (6 cores) |
| cor da série *i* | `s.color ?? palette[i % palette.length]` — **dá a volta** |
| legenda por omissão | `!cartesiano \|\| ≥2 séries` |
| cartesiano (`bar`/`line`) | um *dataset* por série; `line` leva `borderWidth 2`, `pointRadius 3/5`, `tension 0.25`, `fill false`; `bar` leva `borderWidth 0`, `borderRadius 4`, `maxBarThickness 48` |
| circular (`pie`/`doughnut`) | **um só** *dataset*, vindo de `series[0]`; uma cor por fatia; `borderColor "#ffffff"`, `borderWidth 2` |
| escalas | só para cartesiano: `x.stacked`/`y.stacked` do `opts.stacked`, `x.grid.display false`, `y.beginAtZero` por omissão `true` |
| enquadramento | `responsive: true` + `maintainAspectRatio: false` — o tamanho vem do `.dx-chart-wrap` do `charts.css` |
| animação | `animate === false` → `animation: false`; caso contrário `undefined` (o valor por omissão do Chart.js) |

### A73. O laço reactivo do `mountChart`

O `effect` lê o `spec` (valor ou acessor) e **remapeia a configuração inteira** a cada mudança. Na primeira passagem constrói a instância; nas seguintes troca `data` e `options` no lugar e chama `update()`, mantendo a instância — é isso que dá a transição animada em vez de um gráfico a piscar. O `onCleanup` destrói a instância do Chart.js. 🟢 `chart.ts:66-82`

### A74. A ligação do `chart()` ao seu canvas

`chart()` não tem acesso ao elemento: devolve um `TemplateResult` e marca o canvas com `data-dxc="dxcN"`, onde `N` vem de um contador de módulo. No `onMount`, procura esse canvas e entrega-o ao `mountChart`. Se não o encontrar, desiste em silêncio — é o caminho que o 5.º teste exercita («sem iniciar Chart.js fora de contexto de mount»). 🟢 `chart.ts:93-104`

## 14.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R170 | **Só 13 peças do Chart.js são registadas** (controladores Bar/Line/Pie/Doughnut, elementos Bar/Line/Point/Arc, escalas Category/Linear, Legend, Tooltip, Title), no carregamento do módulo, para o resto ser podado pelo *bundler*. | `chart.ts:38-52` | 🟢 |
| R171 | **Duas camadas com contratos diferentes:** `mountChart` é imperativo e auto-suficiente (cria a sua própria raiz reactiva, serve em `render()` e em uso directo no navegador); `chart()` **exige** contexto de componente (`mount()`), porque depende do `onMount`. | `chart.ts:8-13`, `:90-91` | 🟢 |
| R172 | **O `spec` pode ser valor ou acessor** e é lido **dentro** do efeito: qualquer sinal lido ao construí-lo passa a disparar o remapeamento. | `chart.ts:55-57`, `:69` | 🟢 |
| R173 | **A instância é reutilizada:** a partir da segunda passagem só `data` e `options` são trocados, seguidos de `update()`. | `chart.ts:72-78` | 🟢 |
| R174 | **A limpeza destrói o gráfico** (`chart?.destroy()`), e a raiz reactiva é devolvida como disposer. | `chart.ts:80-81` | 🟢 |
| R175 | **`config.ts` é puro e não importa `chart.js` em execução** — só tipos. É o que o torna testável sem canvas. | `config.ts:1-6`, `:14` | 🟢 |
| R176 | **Uma paleta vazia não conta como paleta:** `opts.palette && opts.palette.length` — `palette: []` cai no `DX_PALETTE`. | `config.ts:74` (medido) | 🟢 |
| R177 | **A cor é escolhida por índice e dá a volta** (`i % palette.length`), com `s.color` a vencer sempre. | `config.ts:64-66`, `:81` | 🟢 |
| R178 | **A legenda aparece por omissão em circulares e em cartesianos com ≥2 séries**; uma série cartesiana única esconde-a («o título já a nomeia»). | `config.ts:30-32`, `:77` | 🟢 |
| R179 | **`pie` e `doughnut` usam só a primeira série**, com uma cor por fatia e um intervalo branco de 2 px entre fatias. | `config.ts:19`, `:104-113` | 🟢 |
| R180 | **Escalas só existem no cartesiano**; no circular a chave `scales` nem é escrita. | `config.ts:126-133` | 🟢 |
| R181 | **`responsive: true` com `maintainAspectRatio: false`** — sem um invólucro com altura, o gráfico não tem tamanho próprio. | `config.ts:119-120` | 🟢 |
| R182 | **A paleta foi validada numa superfície clara**, com banda de luminosidade, piso de croma, separação para daltonismo (pior ΔE 16,2 > 12) e contraste — tudo aprovado. | `config.ts:8-12` | 🟢 |
| R183 | **O pacote está isento dos orçamentos de tamanho do núcleo**, por decisão escrita. | `index.ts:9-11` | 🟢 |

## 14.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F73 | **O `package.json` declara `"sideEffects": false` enquanto `chart.ts` tem um `Chart.register(...)` de topo.** A declaração diz ao *bundler* que nenhum módulo do pacote tem efeito ao ser carregado; a registação é precisamente isso. **Medido:** o `build` do próprio repo mantém a chamada no `dist/index.js` (2013 bytes, `chart.js` fica externo), por isso **nada está partido hoje** — e como o `register` vive no mesmo módulo que `chart`/`mountChart`, um *bundler* só o deita fora quando ambos já não são usados. | `package.json` (`sideEffects: false`), `chart.ts:38-52`, `dist/index.js` (medido) | É uma declaração falsa sobre o pacote, não um defeito observável. Fica aqui porque é exactamente o tipo de afirmação que um *bundler* futuro, ou um consumidor com `"usedExports"` agressivo, tem o direito de acreditar — e o sintoma seria «controller not registered» em produção, longe da causa. 🟡 |
| F74 | **A paleta dá a volta a partir da 7.ª série, sem aviso.** **Medido:** com 7 séries, a 1.ª e a 7.ª saem ambas `#2563eb`; com 8 fatias num `pie`, a 7.ª e a 8.ª repetem a 1.ª e a 2.ª. O cabeçalho do próprio ficheiro diz o que devia acontecer — «a chart with >6 series should fold extras into "Other"» — mas isso é um conselho ao leitor, não código: nada dobra, nada avisa. | `config.ts:8-12`, `:64-66` (medido) | Duas séries com a mesma cor num gráfico com legenda é uma leitura errada dos dados, não um defeito estético — e o autor do painel não tem como saber que atravessou o limite. 🟡 |
| F75 | **Num `pie`/`doughnut`, todas as séries depois da primeira são descartadas em silêncio.** **Medido:** `series: [{label:"primeira",…},{label:"segunda",…}]` produz **1** *dataset*, com o rótulo e os dados da primeira. O tipo é `Series[]` para os quatro formatos; a restrição existe só num comentário. | `config.ts:19`, `:104-113` (medido) | O gráfico desenha-se bem, com legenda e tudo, e falta-lhe metade dos dados. É o pior tipo de perda: silenciosa e plausível. 🟡 |
| F76 | **A cor do intervalo entre fatias é `#ffffff` fixo.** Num tema escuro, cada fatia fica com um anel branco de 2 px. O cabeçalho admite o âmbito da validação: «Validated with the dataviz skill's checker (**light surface**)». | `config.ts:9-10`, `:110-111` | O kit tem tema claro **e** escuro; o gráfico só foi validado num deles, e o único ponto que depende da superfície está escrito à mão em vez de vir de um *token*. 🟡 |
| F77 | **O `chart()` procura o seu canvas no `document` inteiro.** `document.querySelector('canvas[data-dxc="…"]')` não atravessa um *shadow root* e não vê um subárvore ainda destacada: nesses casos devolve `null` e o `if (!canvas) return` desiste **sem erro e sem registo**. | `chart.ts:97-100` | O componente monta, o `<canvas>` aparece no DOM, e nunca há gráfico — sem uma única pista na consola. Num kit que se vende como «componível», o *shadow DOM* não é um caso exótico. 🟡 |
| F78 | **O contador `seq` é de módulo, logo o id do servidor e o id do cliente são contados em separado.** Em SSR, o HTML sai com `data-dxc="dxcN"` do contador do servidor e o `onMount` do cliente procura o `dxcM` do seu próprio contador. 🟡 **INFERIDO — não medido:** o pacote não tem nenhum teste de SSR nem de hidratação, e a sonda exigiria montar `renderToString` com contexto de componente. | `chart.ts:85`, `:94`, `:97-99` | Se os contadores divergirem (e divergem assim que o servidor serve mais do que um gráfico, ou mais do que um pedido), o resultado é o F77 outra vez: canvas presente, gráfico ausente, sem erro. Merece uma medição antes de qualquer uso em SSR. 🟡 |
| F79 | **Cada mudança substitui o objecto `options` por inteiro**, não o remenda. Qualquer opção que um *plugin* do Chart.js ou o utilizador tenham alterado na instância viva desaparece na primeira actualização reactiva. | `chart.ts:73-77` | O modelo «troca cirúrgica» do dxjs é fino nos dados e grosso nas opções. Não é visível com o uso declarativo do kit, mas quem tiver acesso à instância vai perder o que escrever nela. 🟡 |
| F80 | **`series: []` num circular produz um *dataset* vazio em vez de um estado vazio.** **Medido:** `{label:"", data:[], backgroundColor:[], borderColor:"#ffffff", borderWidth:2}`. | `config.ts:106-109` (medido) | Um canvas em branco dentro de um invólucro com altura — sem mensagem, sem distinção entre «ainda a carregar» e «não há dados». 🟡 |

## 14.5 Cobertura de testes

5 testes, todos sobre o mapeador puro excepto o último:

1. `buildConfig` mapeia uma barra multi-série (tipo, rótulos, 2 *datasets*, cores 0 e 1 da paleta, `borderRadius 4`, legenda ligada);
2. uma série cartesiana única esconde a legenda (e a forma `line`: `borderWidth 2`, `fill false`);
3. `doughnut` com um *dataset*, uma cor por fatia e intervalos brancos (e `scales === undefined`);
4. `stacked` liga as duas escalas e o `palette` é respeitado;
5. `chart()` devolve um `<canvas>` sem iniciar o Chart.js fora de contexto de `mount`.

**Não está coberto:** o laço reactivo do `mountChart` (construção, actualização, `destroy`) — ou seja, a única parte com estado; a volta da paleta (F74); o descarte de séries no circular (F75); o caminho do `onMount` com canvas encontrado; SSR/hidratação (F78); e nada que precise de um canvas real. 🟢

---

# 15. Módulo `jsx` — `@dxjs/jsx`

**Caminho:** `packages/jsx` · 3 ficheiros de origem, 248 linhas · 10 testes de execução + 1 e2e com esbuild + 1 portão de tipos (2 fixtures).
**Depende de:** `@dxjs/dom`. **É usado por:** ninguém — nenhum pacote, nenhum exemplo, nenhum e2e; nas docs só é **mencionado** (`docs/src/pages.ts:651`). Folha, e opcional por desenho. 🟢 medido. **Complexidade:** baixa no código, média nos tipos.
**ADR:** `0001`.

> «optional type-safe JSX for dxjs that compiles to the existing reactive renderer (**no VDOM, no eval, CSP-safe**) and interleaves with html`…`» 🟢 `index.ts:1-2`

O pacote tem 248 linhas das quais **o runtime são 5**: duas funções de três linhas que delegam em `jsxElement` do `@dxjs/dom`. Tudo o resto é a superfície de tipos — e é aí que vive o valor e os defeitos.

## 15.1 O caminho completo, do `<tag/>` ao DOM

```mermaid
flowchart TD
    A["app.tsx: &lt;div class={() =&gt; cls()}&gt;"] --> B["tsc/esbuild: jsx=react-jsx<br/>jsxImportSource=@dxjs/jsx"]
    B --> C["jsx(type, props, key) em jsx-runtime.ts"]
    C --> D["jsxElement(type, props) — @dxjs/dom"]
    D --> E["descritor {_dxel: true, type, props}"]
    E --> F["render() / mount() → renderOne → realize()"]
    F --> G{"type"}
    G -- "Fragment" --> H["realizeChildren(props.children)"]
    G -- "função" --> I["corre UMA vez: renderOne(type(props))"]
    G -- "string" --> J["document.createElement(type)"]
    J --> K["bindProp por cada prop"]
    K --> K1["key → ignorada"]
    K --> K2["ref → chamada uma vez com o elemento"]
    K --> K3["onX / on:x → addEventListener"]
    K --> K4["className → class"]
    K --> K5["style objecto → style.setProperty (UMA vez)"]
    K --> K6["value/checked/selected/indeterminate → propriedade viva"]
    K --> K7["resto → effect + setAttribute (URLs saneadas)"]
    J --> L["children → realizeChildren"]
    L --> M{"child"}
    M -- "função ou list()" --> N["âncora + bindChild (reactivo)"]
    M -- "template/descritor/valor" --> O["renderOne"]
```

O ponto que o pacote quer provar está provado: não há caminho nenhum de `jsx()` até `innerHTML` de dados nem até um atributo `on*=` em linha — os sinks são `addEventListener`, `setAttribute`, `textContent` e propriedades, os mesmos do `html\`…\``. 🟢 `jsx-runtime.ts:1-9`, `dom.ts:217-263`

## 15.2 Algoritmos

### A75. Construção do descritor

`jsx(type, props)` devolve `jsxElement(type, props)`; `jsxs` **é a mesma função** (`export { jsx as jsxs }`), porque um descritor instanciado uma só vez não distingue filhos estáticos de dinâmicos. `jsxDEV` faz o mesmo e descarta os argumentos de desenvolvimento (posição no ficheiro, `self`). 🟢 `jsx-runtime.ts:21-25`, `jsx-dev-runtime.ts:11-13`

### A76. Ordem de despacho do `bindProp`

`key` → `ref` → eventos (`on` + maiúscula, ou `on:`) → `className`→`class` → `style` objecto → propriedades vivas (`AS_PROPERTY`) → atributo genérico num efeito. Um nome `on*` que **não** case com o formato reconhecido (p. ex. `onclick` minúsculo, vindo de um *spread*) é recusado sem se tornar atributo — é a auditoria M1 codificada. 🟢 `dom.ts:217-238`

### A77. A superfície de tipos

9 elementos com atributos próprios (`a`, `img`, `input`, `button`, `label`, `form`, `option`, `select`, `textarea`), 29 com os atributos comuns, 19 manipuladores de eventos, `aria-*`/`data-*` sempre permitidos por assinatura de índice de *template literal*, e uma assinatura de índice final `[tag: string]: HTMLAttributes` para elementos personalizados. 🟢 `jsx-runtime.ts:48-68`, `:71-74`, `:174-223`

## 15.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R184 | **A configuração é `"jsx": "react-jsx"` + `"jsxImportSource": "@dxjs/jsx"`**; o transformador importa o subcaminho `@dxjs/jsx/jsx-runtime`. | `jsx-runtime.ts:3-4`, `package.json` (`exports`) | 🟢 |
| R185 | **`jsx` e `jsxs` são a mesma função** — um descritor instanciado uma vez não precisa da distinção. | `jsx-runtime.ts:25` | 🟢 |
| R186 | **`key` é aceite pela assinatura e ignorada:** o dxjs chaveia listas com `list()`, não com `key`. **Medido:** `jsx("li", {key: 7, id: "k"})` rende `<li id="k">x</li>`. | `jsx-runtime.ts:19-20`, `dom.ts:218` (medido) | 🟢 |
| R187 | **Um componente é uma função `(props) => Element`** que corre **uma só vez**, dentro do *owner* activo, e cujo resultado é realizado. | `jsx-runtime.ts:161-164`, `dom.ts:294-295` | 🟢 |
| R188 | **`Fragment` é um símbolo partilhado** (`Symbol.for("dxjs.Fragment")`) e rende os filhos sem invólucro. | `dom.ts:46`, `:293` | 🟢 |
| R189 | **Eventos só por `addEventListener`**: `onClick` e `on:click` passam, `onclick` é recusado sem virar atributo (M1). | `dom.ts:224-238` | 🟢 |
| R190 | **`className` é traduzido para `class`** (medido) e `value`/`checked`/`selected`/`indeterminate` ligam como **propriedade viva**, não como atributo. | `dom.ts:213`, `:239`, `:247-252` (medido) | 🟢 |
| R191 | **Atributos genéricos passam por um efeito**: `null`/`false` removem, `true` dá string vazia, e atributos que carregam URL são saneados contra `javascript:`/`data:text/html` (H1). | `dom.ts:254-262` | 🟢 |
| R192 | **`ref` recebe o elemento real uma única vez**, no momento da ligação; não é reactivo. | `dom.ts:219-222` | 🟢 |
| R193 | **Um filho que seja função ou `list()` ganha uma âncora** e a mesma ligação reactiva do caminho `html`; os restantes são realizados de imediato. | `dom.ts:271-287` | 🟢 |
| R194 | **O portão de tipos é uma prova por duas fixtures:** `ok.tsx` tem de compilar limpo e `invalid.tsx` tem 5 `@ts-expect-error` — se um deles deixar de ser erro, o `tsc` acusa directiva inútil e `npm run gate:jsx-types` falha. | `test/types/invalid.tsx:1-5`, `package.json:24` | 🟢 |
| R195 | **`aria-*` e `data-*` são sempre permitidos em qualquer elemento**, por assinatura de índice de *template literal*. **Medido:** `<div aria-hidden="true" data-x="1" />` compila limpo. | `jsx-runtime.ts:71-74` (medido) | 🟢 |

## 15.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F81 | **JSX nunca cria elementos no namespace SVG — nos tipos nem no runtime.** O `realize()` chama `document.createElement(type)` sem condição, enquanto o caminho `html\`…\`` tem uma máquina inteira para isto (`svgCache`, `inSvg`, reparse dentro de um `<svg>`). **Medido:** `<svg><path/></svg>` por JSX sai com `namespaceURI` `…/1999/xhtml` nos dois elementos, e o atributo chega minúsculo (`viewbox`); o mesmo marcador em `html\`…\`` sai em `…/2000/svg`. Pior: um descritor JSX **dentro** de um `<svg>` de `html\`…\`` também sai em xhtml, porque o ramo `isElement` do `renderOne` **deita fora a flag `svg`** que recebeu. E os tipos rejeitam `d`, `viewBox`, `cx`/`cy`/`r` de qualquer forma (medido com `tsc`), apesar de `IntrinsicElements` listar `svg` e `path`. | `dom.ts:297` vs `:108-125`; `dom.ts:199`; `jsx-runtime.ts:217-218` (tudo medido) | Um ícone ou um *sparkline* escrito em JSX não desenha nada — o elemento está no DOM, com o nome certo, e é invisível. A lista de `IntrinsicElements` convida ao erro ao declarar as duas etiquetas, e nenhum dos 10 testes nem das 2 fixtures toca em SVG. 🔴 |
| F82 | **Uma linha JSX dentro de `list()` rebenta, e `key` num elemento não serve para nada.** O `list()` chama `instantiate(lr.render(item, i), …)` directamente, e o `instantiate` faz `compile(view.strings)`. **Medido:** com uma função de linha que devolve `jsx("li", …)`, `render` lança `TypeError: Cannot read properties of undefined (reading 'length')`. A assinatura de `list()` só aceita `TemplateResult`, por isso o caminho está fechado nos tipos — mas `DxChild` aceita `ListResult<any>` como filho e `IntrinsicAttributes` declara `key`. | `dom.ts:386`, `:459`, `:320-324`; `jsx-runtime.ts:170-172` (medido) | Quem autora só em JSX **não consegue escrever uma lista chaveada**: tem de descer a `html\`…\`` para as linhas. E a armadilha para quem chega do React está armada nos dois lados — `<li key={id}>` passa no `tsc` (medido) e é ignorado em silêncio no runtime (R186). 🔴 |
| F83 | **`style` como objecto não é reactivo, e a forma reactiva é proibida pelos tipos.** O ramo do objecto percorre as chaves **uma vez** e chama `setProperty`; não há efeito e não há remoção do que desaparecer. **Medido:** depois de `w.set("99px")`, o atributo continua `width: 10px; background-color: red;`. E `style={() => "color:red"}` é **rejeitado** pelo `tsc` (`() => string` não é atribuível a `string \| Record<…>`) embora o runtime o suporte: cai no atributo genérico, dentro de um efeito, e funcionaria. | `dom.ts:240-246`; `jsx-runtime.ts:93` (tudo medido) | É a única prop do sistema que foge ao contrato «valor ou acessor» que o resto do pacote promete em cada linha — e foge nos dois sentidos ao mesmo tempo: a forma que funciona não compila, e a que compila não reage. 🟡 |
| F84 | **Uma etiqueta mal escrita passa no verificador de tipos.** **Medido:** `<dvi class="typo-no-tag" />` compila limpo, por causa da assinatura de índice `[tag: string]: HTMLAttributes`. As 5 asserções do `invalid.tsx` cobrem props erradas e props em falta; nenhuma cobre uma etiqueta errada. | `jsx-runtime.ts:220-222`; `test/types/invalid.tsx:12-32` (medido) | O pacote existe para dar «editor/tsc type-checking» (`jsx-runtime.ts:11-12`) e deixa passar o erro de escrita mais comum de todos, que o runtime depois materializa como um `<dvi>` mudo no DOM. 🟡 |
| F85 | **Elementos personalizados não podem levar atributos próprios.** A assinatura de índice é permissiva na **etiqueta** e fechada nas **props**: devolve `HTMLAttributes`, que não tem `value`. **Medido:** `<my-widget value="x" />` é rejeitado. Só `aria-*` e `data-*` escapam. | `jsx-runtime.ts:220-222` (medido) | É o contrário do que um consumidor de *web components* precisa, e não há escape tipado: ou se passa tudo por `data-*`, ou se faz *cast*. 🟡 |
| F86 | **A lista de eventos tem 19 nomes e não há como acrescentar um.** **Medido:** `onDrop`, `onWheel` e `onPaste` são rejeitados em `<div>`, embora o runtime aceite **qualquer** `onX` (`name.slice(2).toLowerCase()`). | `jsx-runtime.ts:48-68` vs `dom.ts:224-234` (medido) | *Drag-and-drop*, roda do rato e colar ficam fora do JSX tipado sem um *cast* — num kit que tem uma `dataTable` com reordenação e um `canvas` com interacção. 🟡 |
| F87 | **`npm run check` nunca compila um único `.tsx`.** `check` = `gate:no-eval` + `gate:jsx-types` + `npm test` + `gate:size`. O `gate:jsx-types` só verifica tipos (`noEmit`), e `npm test` corre `packages/*/test/*.test.ts` — o `.tsx` → esbuild → DOM vivo está em `test:jsx`, **fora** do `check`. | `package.json:17`, `:25`, `:28` | A única prova de ponta a ponta de que a sintaxe JSX chega ao DOM é opcional. É a mesma forma de `test:csp`, `test:hmr` e `typecheck:consumer`: os portões que apanhariam uma regressão de integração são os que não correm por omissão. 🟡 |
| F88 | **Os 10 testes de runtime não tocam em `ref`, `key`, `className`, `style`, `aria-*`, elemento personalizado nem SVG** — exactamente a superfície onde estão o F81, o F82, o F83 e o F85. O teste da lista chaveada usa linhas em `html\`…\``, por isso o caminho partido do F82 é invisível para ele. | `test/runtime.test.ts:70-100` | A cobertura mede o que funciona. Quatro dos cinco defeitos acima estão a uma asserção de distância. 🟡 |

## 15.5 Cobertura de testes

**10 testes de runtime** (`runtime.test.ts`), chamando `jsx`/`jsxs`/`Fragment` à mão — porque o Node apaga tipos nativamente mas **não** transforma sintaxe JSX, pelo que a sintaxe é provada noutro lado:

atributo + filho de texto · filho reactivo com identidade do irmão preservada · atributo reactivo · `onClick` sem atributo em linha · componente a correr uma vez · `Fragment` sem invólucro · lista chaveada com identidade preservada na reordenação · interligação JSX↔`html\`…\`` nos dois sentidos · `value` como propriedade viva · disposer a remover nós e ouvintes.

**1 e2e** (`e2e/run.mjs`): o esbuild compila `app.tsx` a sério (`jsx: automatic`, `jsxImportSource: @dxjs/jsx`, condição `development`), o resultado corre contra happy-dom e prova botão rendido, **zero** atributo `onclick`, texto reactivo a actualizar no clique e teardown. É a prova forte do pacote — e está fora do `check` (F87).

**1 portão de tipos** (`gate:jsx-types`): `ok.tsx` tem de compilar limpo (componente, acessores, `aria-`/`data-`, `list()` com linhas `html`, interligação) e `invalid.tsx` tem de falhar nas 5 linhas marcadas (`typ` em vez de `type`, `disabled="yes"`, `onClick="go"`, `<Badge />` sem `label`, `<Badge count={1} />`). 🟢

---

# 16. Módulo `seiva` — `@dxjs/seiva`

**Caminho:** `packages/seiva` · 3 ficheiros, 236 linhas · 1 ficheiro de teste (5 testes, 155 linhas).
**Depende de:** `@dxjs/core`, `@dxjs/transport` e `@dxjs/query` (este último **só em tipos**). **É usado por:** nenhum pacote (folha), mas sim pelo `examples/seiva-console`. 🟢 **Complexidade:** média.
**ADR:** `0001`, §7.

> «maps the Seiva error envelope to a structured SeivaError (field errors, scope/BOLA, optimistic concurrency) and turns command-bus events into @dxjs/query invalidation — **over any adapter (remote or embedded)**» 🟢 `package.json`

É o perfil de um *backend* concreto sobre a porta `Transport`: não acrescenta protocolo nenhum, só tradução. Duas peças, independentes uma da outra — um normalizador de erros e uma ponte de eventos para invalidação de cache.

## 16.1 A tese, e a prova que o teste traz

A tese do ADR 0001 é que a mesma aplicação corre sobre qualquer adaptador. O 5.º teste prova-a de forma concreta e verificável: a **mesma** função `createAccount` corre sobre `restAdapter` (com um `fetch` falso a devolver 422) e sobre `embeddedAdapter` (com o despachante do hospedeiro a lançar o mesmo envelope em processo), e o `SeivaError` que sai é indistinguível — mesmo `kind`, mesmos `fields`. 🟢 `test/seiva.test.ts:101-149`

```mermaid
flowchart TD
    subgraph erros["error.ts — normalização"]
        A["qualquer valor lançado"] --> B{"já é SeivaError?<br/>(só pelo name)"}
        B -- sim --> C["devolve tal e qual"]
        B -- não --> D{"name"}
        D -- "HttpError + status numérico" --> E["kindFromStatus · code (code/type)<br/>fields (3 formas) · traceId (trace_id/traceId)<br/>retryable = server ou rate-limit"]
        D -- "ConnectError / GrpcError" --> F["CONNECT_KIND[code] ?? 'unknown'<br/>— tabela com chaves em texto"]
        D -- "AbortError / TypeError" --> G["kind 'network'<br/>retryable = (name === TypeError)"]
        D -- "resto" --> H["kind 'unknown', retryable false"]
        E --> I["make(): new Error + 8 campos"]
        F --> I
        G --> I
        H --> I
        J["seivaErrors(): Interceptor"] --> K["embrulha unary e serverStream<br/>→ throw toSeivaError(e)"]
    end
    subgraph eventos["events.ts — invalidação viva"]
        L["liveInvalidation(transport, método, client, toKeys)"] --> M["AbortController"]
        M --> N["for await (event of transport.serverStream(...))"]
        N --> O["para cada chave de toKeys(event): void client.invalidate(key)"]
        N --> P["catch { } — engole TUDO"]
        L --> Q["onCleanup(stop) — silencioso fora de um owner"]
        L --> R["devolve { stop }"]
    end
```

## 16.2 Algoritmos

### A79. `toSeivaError` — a ordem de reconhecimento

A ordem é por `name`, não por tipo: `SeivaError` → `HttpError` (exige `status` numérico) → `ConnectError`/`GrpcError` → `AbortError`/`TypeError` → resto. Nenhum ramo valida a forma do que encontra para além do `name`. 🟢 `error.ts:109-153`

### A80. Extracção dos erros de campo

Três formas são aceites, por esta ordem: `{fields: {campo: msg}}`, `{errors: {campo: msg | [msg]}}` (RFC-9457) e `{invalid: [{field, message}]}`. Num array de mensagens fica a **primeira**. Um conjunto vazio devolve `undefined`. 🟢 `error.ts:67-88`

### A81. Mensagem do erro

`detail` → `message` → `title` → *fallback* (`HTTP <status>`). Um corpo que seja string é a própria mensagem. 🟢 `error.ts:90-93`

### A82. A ponte de eventos

Um `AbortController` por subscrição; o sinal entra no `CallCtx`; o consumo é um `for await` dentro de uma assíncrona imediatamente invocada e **descartada** (`void (async () => {…})()`); cada evento é traduzido em chaves por `toKeys` e cada chave é invalidada sem esperar (`void client.invalidate(key)`). 🟢 `events.ts:37-52`

## 16.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R196 | **Nove `kind` de erro:** `validation` `unauthorized` `forbidden` `conflict` `not-found` `rate-limit` `server` `network` `unknown`. | `error.ts:9-18` | 🟢 |
| R197 | **Mapa de estado HTTP → `kind`:** 400/422 validação · 401 não autenticado · 403 proibido · 404 inexistente · 409/412 conflito · 429 limite · ≥500 servidor · **tudo o resto `unknown`**. | `error.ts:41-50` | 🟢 |
| R198 | **Só `server` e `rate-limit` são retentáveis** no caminho HTTP e no Connect/gRPC; na rede, só o `TypeError`. | `error.ts:124`, `:137`, `:147` | 🟢 |
| R199 | **O 412 conta como conflito** — é a concorrência optimista (`If-Match`) a chegar ao utilizador com o mesmo `kind` do 409. | `error.ts:46`, `test:25` | 🟢 |
| R200 | **O 403 é tratado como «scope/BOLA»**, distinto do 401: autenticado mas sem âmbito. | `error.ts:44`, `test:22` | 🟢 |
| R201 | **O `traceId` é lido de `trace_id` **ou** `traceId`** do corpo, para correlação com o suporte. | `error.ts:123` | 🟢 |
| R202 | **O `code` vem de `code` ou, na falta dele, de `type`** (o campo do RFC-9457). | `error.ts:121` | 🟢 |
| R203 | **`toSeivaError` é idempotente** — um `SeivaError` entra e sai igual (coberto por teste). | `error.ts:110`, `test:48` | 🟢 |
| R204 | **O interceptor cobre as duas chamadas da porta** (`unary` e `serverStream`) e propaga `caps` sem tocar. | `error.ts:157-174` | 🟢 |
| R205 | **A subscrição de eventos está presa ao *owner*:** `onCleanup(stop)` aborta o `AbortController` no *dispose*. | `events.ts:51` | 🟢 |
| R206 | **A invalidação não é esperada:** `void client.invalidate(key)` — a ordem entre chaves não é garantida e um erro de invalidação não é observado. | `events.ts:44` | 🟢 |
| R207 | **O pedido de abertura da stream é `{}` por omissão.** | `events.ts:43` | 🟢 |

## 16.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F89 | **O `GrpcError` do próprio monorepo nunca é reconhecido.** A tabela `CONNECT_KIND` tem chaves em texto (`permission_denied`, `unavailable`, …), mas o `@dxjs/edge` produz `GrpcError` com **`code: number`** — «Numeric gRPC status code from the `grpc-status` trailer». **Medido:** com o código 7 (PERMISSION_DENIED) sai `kind: "unknown", retryable: false`; com o 14 (UNAVAILABLE) também; com o 5 e o 16 também. O `code` guardado fica `"7"`. O teste passa porque fabrica `{name: "GrpcError", code: "unavailable"}` — uma forma que **nenhum adaptador do repo produz**. | `error.ts:53-65`, `:131-132` vs `packages/edge/src/grpc.ts:38-40`, `:56-60`; `test/seiva.test.ts:40-42` (medido) | É o caso central do pacote a falhar: um `403` equivalente em gRPC chega à aplicação como «unknown», e um `UNAVAILABLE` — o erro retentável por excelência — chega como não retentável. O `ConnectError` do `@dxjs/transport` tem mesmo `code: string` e funciona; o do `edge`, não. Um teste a fabricar a forma errada é pior do que não haver teste. 🔴 |
| F90 | **Um erro de programação vira «erro de rede retentável».** O ramo da rede case por `name === "TypeError"`, que é o `name` do `TypeError` do `fetch` **e** o de qualquer `x.y is not a function` dentro do adaptador, de um `invoke` embutido ou de um serializador. **Medido:** `new TypeError("cfg.toUpperCase is not a function")` sai `kind: "network", retryable: true`, com a mensagem do *bug* intacta. | `error.ts:143-149` (medido) | Um defeito determinístico passa a ser apresentado ao utilizador como falha de rede e marcado como **seguro de repetir** — uma camada de *retry* repete-o até desistir, e a mensagem que chega ao suporte é «network error». É o inverso do que o cabeçalho promete («precise, recoverable errors»). 🔴 |
| F91 | **Uma stream de eventos que morre morre em silêncio, e a invalidação viva acaba ali.** O `catch {}` trata «abortada», «terminou» e «rebentou» como a mesma coisa. **Medido:** primeiro evento invalida (`hits` 1 → 2); quando a stream lança a meio, `hits` fica em 2 para sempre, a stream **não é reaberta** (1 abertura), e o *handle* devolvido só tem `stop` — não há `onError`, não há estado, não há reconexão. | `events.ts:40-49` (medido) | O pacote vende «the UI stays consistent with the backend **without polling**». Quando o túnel cai — e cai — a UI passa a mostrar dados velhos indefinidamente, convencida de que está a ser avisada. Não há sequer como a aplicação saber para voltar a subscrever. 🔴 |
| F92 | **`onCleanup(stop)` é um no-op silencioso fora de um *owner*.** O `@dxjs/core` faz `if (CurrentScope) (CurrentScope.cleanups ||= []).push(fn)` — sem *scope*, nada é registado e nada avisa. O comentário do `liveInvalidation` diz «it **also** stops on owner dispose». | `events.ts:51` vs `packages/core/src/graph.ts:400-402` | Chamado no arranque da aplicação, fora de `createRoot`/`mount`, a subscrição fica viva até ao fim da página e só o `stop()` guardado à mão a trava. A promessa é verdadeira dentro de um componente e falsa fora dele, sem distinção visível. 🟡 |
| F93 | **`fields` vazio esconde `errors` preenchido.** O `extractFields` escolhe a fonte com `(isObj(body.fields) && body.fields) \|\| (isObj(body.errors) && body.errors)`: um `fields: {}` é um objecto, logo ganha, e o ramo devolve `undefined` sem nunca olhar para `errors`. **Medido:** `{fields: {}, errors: {name: "demasiado curto"}}` → `fields: undefined`; só com `errors` → `{name: "demasiado curto"}`. | `error.ts:71-79` (medido) | Um envelope que traga as duas chaves (e o RFC-9457 convive com extensões) perde os erros de campo todos — e o formulário fica sem a informação que o pacote existe para entregar. 🟡 |
| F94 | **Qualquer objecto com `name: "SeivaError"` passa pela porta sem verificação.** **Medido:** `toSeivaError({name: "SeivaError", message: "forjado"})` devolve o próprio objecto, com `kind` e `retryable` a `undefined` e **sem ser um `Error`**. | `error.ts:110` (medido) | A verificação de idempotência (R203) é feita por nome. Quem consumir `err.retryable` recebe `undefined` (falso por coerção, o que calha bem) e quem fizer `switch (err.kind)` cai no ramo nenhum. Um `instanceof Error` ou a presença de `kind` resolveria. 🟡 |
| F95 | **Estados HTTP retentáveis por norma não o são aqui.** **Medido:** 408 (Request Timeout) e 425 (Too Early) saem `kind: "unknown", retryable: false`, tal como 402, 405, 410, 415, 451 e 499. | `error.ts:41-49` (medido) | O 408 é o caso canónico de «repete» e é tratado como erro desconhecido definitivo. Os restantes são aceitáveis como `unknown`, mas então o `unknown` passa a misturar «não sei o que isto é» com «sei, e é definitivo». 🟡 |
| F96 | **`@dxjs/query` é dependência de execução declarada e usada só em tipos.** O único `import` é `import type { QueryClient, QueryKey }`; **medido:** o `dist/index.js` publicado não tem uma única ocorrência de `query`. | `events.ts:7`, `package.json` (`dependencies`), `dist/index.js` (medido) | Quem quiser só o `toSeivaError` instala à mesma o `@dxjs/query`. Num kit que mede orçamentos de tamanho pacote a pacote, uma dependência que desaparece na compilação devia ser `peerDependencies` ou `devDependencies`. 🟡 |

## 16.5 Cobertura de testes

5 testes, 155 linhas — e a repartição é reveladora: **dois** terços cobrem o mapeamento de erros, e o último é a prova da tese do ADR.

1. estados HTTP → `kind` (422, 403, 401, 409, 412, 404, 503), extracção de `fields`, `trace_id` e `retryable`;
2. `errors` do RFC-9457 com mensagens em array (fica a primeira), `detail` como mensagem, `ConnectError` com código em texto, `GrpcError` com código em texto (**forma que o repo não produz** — F89), `TypeError` como rede retentável, e a idempotência;
3. o interceptor a converter no limite da porta, sobre o `inMemoryAdapter`;
4. `liveInvalidation` a invalidar `["accounts"]` a partir de um evento do `embeddedAdapter`;
5. **a prova:** a mesma aplicação, com o mesmo `openapiClient`, sobre `restAdapter` e `embeddedAdapter`, a produzir `SeivaError` idênticos.

**Não está coberto:** o `GrpcError` com código numérico, que é o único que o `@dxjs/edge` produz (F89); o `TypeError` de programação (F90); a morte da stream (F91); `liveInvalidation` fora de um *owner* (F92); a precedência `fields`/`errors` (F93); o envelope `{invalid: [...]}` (a terceira forma do `extractFields`); o `AbortError`; e os estados 408/425 (F95). 🟢

---

# 17. Módulo `query` — `@dxjs/query`

**Caminho:** `packages/query` · **1 ficheiro**, 222 linhas · 2 ficheiros de teste (8 testes + 3 de auditoria).
**Depende de:** `@dxjs/core`. **É usado por:** `@dxjs/seiva` (só em tipos), mais o `examples/delonix-dx-console` e o `e2e/consumer`. 🟢 **Complexidade:** média.

> «cached, deduped, stale-while-revalidate async queries … **the signal-reactive answer to react-query**» 🟢 `index.ts:1-3`

A comparação é do próprio ficheiro, e é a medida honesta a usar: 222 linhas contra as muitas milhares do react-query. O que lá está funciona e está testado; o que importa documentar é **o que não lá está**, porque quem vem do react-query vai contar com isso.

## 17.1 O modelo: uma entrada por chave

```mermaid
flowchart TD
    A["query(client, key, fetcher, options)"] --> B["keyOf(key) — string determinística"]
    B --> C["ensure(): cria ou REESCREVE a entrada"]
    C --> D["observers++ · onCleanup(observers--)"]
    D --> E{"isStale?<br/>updatedAt === 0 || now - updatedAt >= staleTime"}
    E -- sim --> F["runFetch (SWR: os dados em cache já estão expostos)"]
    E -- não --> G["serve só da cache"]
    F --> H{"já há promessa em voo?"}
    H -- sim --> I["devolve a MESMA — dedupe"]
    H -- não --> J["isFetching(true) → fetcher()"]
    J -- sucesso --> K["data · hasData(true) · error(undefined) · updatedAt = now"]
    J -- falha --> L["error(err) — data e updatedAt INTACTOS"]
    K --> M["finally: promise = null · isFetching(false)"]
    L --> M
    A --> N["handle: data, error, isLoading, isFetching, refetch"]
    O["invalidate(key)"] --> P["por cada entrada com prefixo correspondente:<br/>updatedAt = 0; se observers > 0, runFetch"]
```

## 17.2 Algoritmos

### A83. `keyOf` — a chave determinística, e a auditoria L8

Uma string é a própria chave. Um array é serializado com um *replacer* que transforma **todo** objecto simples em `{o: [[chave, valor] ordenados]}`. O comentário documenta duas tentativas falhadas antes desta: reconstruir com `o[k] = …` fazia a chave `__proto__` cair no *setter* do protótipo e desaparecer (colisão entre chaves), e um array de pares nu fazia `[{a:1}]` aliasar `[[["a",1]]]`. O invólucro `{o: …}` resolve as duas — chaves próprias preservadas, chavetas distintas de parênteses rectos. 🟢 `index.ts:68-82`, `test/security-l8-keyof-proto.audit.test.ts`

### A84. `matchesPrefix` — prefixo por texto

A correspondência é feita **sobre a string serializada**: se o prefixo acaba em `]`, retira-se o `]` e aceita-se igualdade, `entryKey === open + "]"` ou `entryKey.startsWith(open + ",")`. É o que faz `["todos"]` apanhar `["todos",1]` e `["todos",2]`. Uma chave que seja string pura só case por igualdade exacta. 🟢 `index.ts:200-208`

### A85. Dedupe e SWR

Uma só promessa em voo por entrada (`e.promise`), devolvida a quem chegar entretanto; os dados em cache ficam expostos durante o refrescamento de fundo. Todas as escritas de sinal passam por `untrack` para não criar dependências a partir de dentro do *fetch*. 🟢 `index.ts:113-137`

## 17.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R208 | **Uma entrada por chave serializada**, num `Map` de um só cliente; o cliente é a unidade de cache. | `index.ts:88` | 🟢 |
| R209 | **`staleTime` por omissão é 0** — revalida sempre que um observador novo monta; `Infinity` fixa a entrada. | `index.ts:21-23`, `:139` | 🟢 |
| R210 | **`updatedAt === 0` significa obsoleto**, e é o estado inicial de quem nunca carregou com sucesso. | `index.ts:46`, `:101`, `:139` | 🟢 |
| R211 | **Dedupe por entrada:** quem chega a meio recebe a promessa em voo, não dispara outra. | `index.ts:114` | 🟢 |
| R212 | **Stale-while-revalidate:** os dados antigos continuam expostos durante o refrescamento; **uma falha não os apaga** nem mexe no `updatedAt`. | `index.ts:119-129`, `:181-183` | 🟢 |
| R213 | **O erro só é limpo no sucesso seguinte**, nunca ao começar um *fetch*. | `index.ts:123` vs `:115` | 🟢 |
| R214 | **`isLoading` é `isFetching && !hasData`** — só a primeira carga, não o refrescamento. | `index.ts:189` | 🟢 |
| R215 | **`invalidate` marca tudo o que case por prefixo e só refaz o que tem observadores vivos.** | `index.ts:142-152` | 🟢 |
| R216 | **`prefetch` aquece sem observador** e só busca se estiver obsoleto. | `index.ts:153-156` | 🟢 |
| R217 | **`refetch()` força:** põe `updatedAt = 0` e chama o *fetch* (que ainda pode cair no dedupe). | `index.ts:190-193` | 🟢 |
| R218 | **`initialData` conta como carga bem-sucedida:** `updatedAt = now()` e `hasData = true`. | `index.ts:98`, `:101` | 🟢 |
| R219 | **Todas as escritas no grafo são `untrack`adas**, para o *fetch* nunca criar dependências. | `index.ts:115`, `:120`, `:128`, `:133` | 🟢 |
| R220 | **`query()` é uma casca sobre `client._query`**; o cliente é que tem o estado todo. | `index.ts:215-222` | 🟢 |

## 17.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F97 | **O último observador a montar reescreve o `fetcher` e o `staleTime` de todos os outros.** O `ensure` de uma entrada existente faz `e.fetcher = fetcher; e.staleTime = staleTime` sem comparar nada. **Medido:** A monta `["k"]` com `staleTime: Infinity` e vê «de A»; B monta a **mesma** chave com `staleTime: 0` e outro *fetcher*; a seguir **A passa a ver «de B»**, e a política de A (fixada para sempre) passou a revalidar a cada montagem. | `index.ts:106-109` (medido) | Dois componentes que peçam a mesma chave com opções diferentes — o caso mais banal numa aplicação grande — interferem silenciosamente um no outro, e quem perde é quem montou primeiro. Não há aviso, não há merge de políticas, não há chave distinta. 🔴 |
| F98 | **`clear()` órfã todas as queries vivas.** O handle devolvido por `query()` fecha sobre o objecto `Entry`; o `clear()` esvazia o `Map` mas não toca nos handles. **Medido:** depois de `clear()` seguido de `invalidate(["z"])`, o *fetcher* **não** voltou a correr (1 vez, não 2) e `q.data()` continua a mostrar o valor velho — para sempre. | `index.ts:172-174` (medido) | O componente fica vivo, a mostrar dados antigos, desligado da cache: nem o `invalidate` lhe chega, nem o `setData`. Um `clear()` no *logout* — o uso óbvio — deixa a UI anterior a mostrar dados do utilizador anterior. 🔴 |
| F99 | **Fora de um *owner*, o observador nunca é libertado.** O `onCleanup(() => e.observers--)` é um no-op silencioso sem *scope* (`core/graph.ts:400-402`), por isso `observers` fica em 1 para sempre e a entrada é eternamente «viva». **Medido:** `query()` fora de `createRoot` + dois `invalidate` → **3** execuções do *fetcher*. | `index.ts:178-180` vs `packages/core/src/graph.ts:400-402` (medido) | A documentação diz «Call inside a component so its observer is released on unmount», mas fora dele não há erro nem aviso: a entrada passa a ser refrescada por cada `invalidate`, indefinidamente, por uma UI que já não existe. 🟡 |
| F100 | **Não há recolha de lixo da cache.** Não existe `cacheTime`/`gcTime`: uma entrada sem observadores fica no `Map` até alguém chamar `clear()`. **Medido:** depois do `dispose` do único observador, `getData(["gc"])` continua a devolver o valor. | `index.ts:88`, `:172-174` (medido) | A cache cresce com cada chave distinta que a sessão visitar — numa aplicação com chaves por id (`["conta", id]`), cresce com o número de registos vistos. É a diferença mais consequente face ao react-query, que recolhe ao fim de 5 minutos sem observadores. 🟡 |
| F101 | **Uma chave em string pode aliasar uma chave em array.** **Medido:** `keyOf('["todos",1]') === keyOf(["todos",1])` → `true`: a string é usada tal e qual e cai na mesma entrada da cache. | `index.ts:75-76` (medido) | É exactamente a família da auditoria L8 (colisão entre espaços de chaves), que ficou fechada só do lado dos objectos. Com chaves construídas a partir de entrada externa — um caminho de rota, um parâmetro — duas queries diferentes passam a partilhar dados. 🟡 |
| F102 | **`Set`, `Map` e `undefined` colapsam dentro de uma chave.** **Medido:** `keyOf([new Set([1])]) === keyOf([new Set([2,3])])` → `true` (ambos `[{"o":[]}]`); o mesmo para dois `Map` distintos; e `keyOf(["a", undefined]) === keyOf(["a", null])` → `true`. | `index.ts:77-81` (medido) | Um filtro guardado num `Set` — forma natural para «estados seleccionados» — produz **uma** entrada de cache para todos os filtros. O `JSON.stringify` não sabe serializá-los e o *replacer* trata-os como objectos simples vazios. 🟡 |
| F103 | **`setData` numa chave que ainda não existe não faz nada.** **Medido:** `setData(["nunca-vista"], "optimista")` seguido de `getData` → `undefined`. | `index.ts:161-171` (medido) | O caso de uso declarado é a actualização optimista. Fazer uma antes de o ecrã de destino ter montado — o padrão «cria e navega» — é um no-op silencioso, e a UI mostra o estado antigo até o *fetch* chegar. 🟡 |
| F104 | **Não há recuo nem cache de erro: cada observador novo de uma chave que falha dispara outro *fetch*, e o erro antigo sobrevive ao arranque do seguinte.** Uma falha não mexe no `updatedAt`, logo a entrada fica eternamente obsoleta. **Medido:** três observadores de uma chave que rejeita → **3** execuções; e com um *fetch* novo em curso, `error()` ainda devolve o erro velho e `isLoading` é `true`. | `index.ts:127-129`, `:139`, `:183` (medido) | Um *endpoint* em baixo é martelado uma vez por cada componente que monte, sem espera entre tentativas. E a UI, durante a nova tentativa, tem simultaneamente «a carregar» e o erro anterior — cabe a quem usa decidir qual mostrar, sem nada que o diga. 🟡 |
| F105 | **`invalidate` resolve mesmo quando todos os refrescamentos falham.** O `runFetch` trata a rejeição dentro do `then(onOk, onErr)`, por isso a promessa nunca rejeita e o `Promise.all` resolve sempre. **Medido:** com o *fetcher* a lançar, `await invalidate(["f2"])` → resolveu. | `index.ts:116-137`, `:151` (medido) | Quem escreve `await client.invalidate(key)` depois de uma mutação fica convencido de que os dados estão frescos. Estão obsoletos e com erro. O valor de retorno não distingue os dois desfechos. 🟡 |

## 17.5 Cobertura de testes

**8 testes** (`query.test.ts`): serialização determinística · primeiro *fetch* e `isLoading` · dedupe de dois observadores · cache com `staleTime: Infinity` · `invalidate` por prefixo a refazer o observador vivo · `refetch()` forçado · `setData`/`getData` para a actualização optimista · erro no `.error()` com `data` intacto.

**3 testes de auditoria** (`security-l8-keyof-proto.audit.test.ts`): chaves que diferem só no `__proto__` não colidem e a palavra fica preservada no texto; determinismo ordinário mantido; objecto não alia um array de pares, com aninhamento incluído.

**Não está coberto:** a reescrita de `fetcher`/`staleTime` pelo segundo observador (F97) · `clear()` com observadores vivos (F98) · `query()` fora de um *owner* (F99) · a ausência de recolha (F100) · a colisão string↔array (F101) e o colapso de `Set`/`Map`/`undefined` (F102) · `setData` numa chave inexistente (F103) · tentativas repetidas e o erro durante o refrescamento (F104) · o desfecho do `invalidate` quando o refrescamento falha (F105) · e `prefetch`, que não tem **nenhum** teste. 🟢

---

# 18. Módulo `devtools` — `@dxjs/devtools`

**Caminho:** `packages/devtools` · **1 ficheiro**, 164 linhas · 2 ficheiros de teste (3 + 2 testes).
**Depende de:** `@dxjs/core` e `@dxjs/dom`. **É usado por:** ninguém — nenhum pacote, nenhum exemplo, nenhum e2e (só aparece em artefactos construídos das docs). Folha. 🟢 medido. **Complexidade:** baixa.

> «Dev-only: installing an inspector is what makes @dxjs/core allocate inspect handles; **without devtools the core hot path is a single null check**.» 🟢 `index.ts:7-8`

Duas peças: um captador do grafo reactivo (`createDevtools`) e um painel que o mostra, **escrito no próprio dxjs** — a ferramenta de inspecção é ela própria uma aplicação dxjs, o que é a melhor prova de usabilidade que um kit pode dar, e também a origem do problema do auto-observação.

## 18.1 Como o grafo é capturado

```mermaid
flowchart TD
    A["createDevtools()"] --> B["Map<id, DevtoolsNode> + signal([])<br/>criados ANTES do setInspector<br/>→ não se instrumentam a si próprios"]
    B --> C["setInspector({onCreate, onUpdate, onRun, onDispose})"]
    C --> D["onCreate: map.set(id, {kind, name, value: undefined, runs: 0, disposed: false})"]
    C --> E["onUpdate: d.value = value"]
    C --> F["onRun: d.runs += 1"]
    C --> G["onDispose: d.disposed = true"]
    D --> H["publish(): snap.set([...map.values()])"]
    E --> H
    F --> H
    G --> H
    H --> I["nodes() reactivo"]
    I --> J["live() = nodes().filter(!disposed)"]
    A --> K["clear(): map.clear() + publish()"]
    A --> L["stop(): setInspector(null) — GLOBAL"]
```

## 18.2 Algoritmos

### A87. Captura e publicação

Cada um dos quatro eventos do inspector muta o objecto do nó **no sítio** e chama `publish()`, que reconstrói o array inteiro a partir do `Map`. O sinal do instantâneo troca de identidade a cada evento; os objectos dos nós, não. 🟢 `index.ts:44-74`

### A88. O painel, em dxjs

Dois sinais locais (`kind`, `hideDisposed`), uma função `rows()` que filtra por tipo e por descartado, *chips* com classe activa calculada e uma tabela cujo `<tbody>` é uma ligação de filho que remapeia as linhas todas. Os valores passam por `formatValue`: `JSON.stringify` com corte aos 48 caracteres, `—` para `undefined` e `String(v)` quando o `stringify` falha (circular, `BigInt`). 🟢 `index.ts:96-155`

### A89. A montagem sem auto-observação

`renderPanel` embrulha **a construção e a renderização** em `withoutInspector`, para os sinais próprios do painel e os efeitos do renderer ficarem fora da captura. 🟢 `index.ts:162-164`

## 18.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R221 | **O custo no núcleo é zero sem devtools:** é a instalação do inspector que faz o `@dxjs/core` alocar os *handles*. | `index.ts:7-8` | 🟢 |
| R222 | **A ordem é de inserção** (o `Map`), não de id nem de tipo. | `index.ts:45`, `:77` | 🟢 |
| R223 | **Os efeitos não têm valor:** `value` fica `undefined` para eles; só sinais e computados o recebem. | `index.ts:17-18` | 🟢 |
| R224 | **`runs` é 0 para um sinal simples** e conta recomputações de computados e efeitos. | `index.ts:19-20` | 🟢 |
| R225 | **Um nó descartado continua na lista** (`disposed: true`); só o `live()` o filtra. | `index.ts:70`, `:78` | 🟢 |
| R226 | **O mapa e o sinal são criados antes do `setInspector`**, deliberadamente, para o captador não se observar a si próprio. | `index.ts:40-43` | 🟢 |
| R227 | **`formatValue` corta aos 48 caracteres** e tem três degraus: `—`, `JSON.stringify`, `String(v)`. | `index.ts:96-105` | 🟢 |
| R228 | **O painel é CSP-safe pelos mesmos sinks do kit:** classes e `@event`, texto escapado. | `index.ts:111` | 🟢 |
| R229 | **`stop()` repõe o caminho de custo zero** — e fá-lo globalmente. | `index.ts:83-85` | 🟢 |

## 18.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F106 | **Cada evento do grafo reconstrói o array inteiro: o inspector é quadrático.** `publish()` faz `snap.set([...map.values()])` nas quatro rotas. **Medido** (criação + uma escrita por sinal, sem painel montado): `n=1000` → 5 ms com devtools contra 0,5 ms sem (10×); `n=2000` → 24 ms (43×); `n=4000` → 60 ms (71×); `n=8000` → **261 ms** (273×). Oito vezes mais nós custam 52 vezes mais tempo — a forma é inequivocamente O(n²). | `index.ts:44-46`, `:51`, `:57`, `:64`, `:71` (medido) | É «dev-only», mas é justamente numa aplicação grande que se liga um inspector — e é lá que ele a torna inutilizável. O remédio é conhecido e barato: publicar por lote num microtask, ou expor o `Map` e um contador de versão em vez de um array novo. 🔴 |
| F107 | **O comentário público do `devtoolsPanel` documenta uma chamada que não rende painel nenhum.** Diz «Mount it anywhere with `render(() => devtoolsPanel(dev), host)`», mas o `render` aceita `TemplateResult \| ElementResult` — uma **função** cai no ramo do texto do `renderOne`. **Medido:** o host fica com `() =&gt; devtoolsPanel(d1)` — o código-fonte da função, como texto escapado. | `index.ts:112` vs `packages/dom/src/dom.ts:194-201`, `:476` (medido) | Quem seguir o comentário vê uma linha de código no ecrã e não percebe porquê. A forma correcta está três linhas abaixo, no `renderPanel`, e é a única que também resolve a auto-observação. 🔴 |
| F108 | **O inspector é global e de instância única, e o `stop()` de um desliga o outro.** **Medido:** com A e B criados por esta ordem, A só vê **o sinal interno de B** (o `setInspector` de B substituiu o de A no acto da criação) e B vê o nó alvo; depois de `a.stop()`, **B deixa de capturar**. | `index.ts:48`, `:84` (medido) | Dois painéis abertos, ou uma biblioteca que instale o seu próprio inspector, e o resultado é um captador mudo sem nada que o indique. O `setInspector` do núcleo é um *slot* único — o devtools não o protege nem o avisa. 🟡 |
| F109 | **Refutação parcial de uma afirmação do próprio código.** O comentário do `renderPanel` diz que sem `withoutInspector` «the panel would observe itself **and loop**». **Medido:** não faz ciclo — `render(devtoolsPanel(dev), host)` renderizou sem pendurar. Observar-se, observa: ficaram **168** nós capturados, incluindo os 2 sinais próprios do painel. | `index.ts:158-161` (medido) | A intenção do embrulho está certa e deve ficar; a justificação escrita é que está meia errada. A consequência real não é um ciclo infinito, é um painel que mostra 168 linhas do seu próprio renderer e afoga o grafo da aplicação. 🟡 |
| F110 | **Nada sai do mapa, e cada nó segura o seu último valor.** Um nó descartado fica com `value` a apontar para o que lá estava; só o `clear()` manual liberta. | `index.ts:50`, `:56`, `:70`, `:80` | O inspector passa a reter objectos — e, num kit de UI, nós do DOM — que a aplicação já libertou. Num ciclo longo de desenvolvimento é a própria ferramenta a inventar uma fuga de memória que não existe no produto. 🟡 |
| F111 | **A tabela é reconstruída por inteiro a cada evento.** O `<tbody>` é `${() => rows().map((n) => html\`<tr>…\`)}` — uma ligação de filho sem `list()` com chave, num pacote cujo próprio kit tem `list()` exactamente para isto. | `index.ts:143-152` | Soma-se ao F106: com o painel montado, cada escrita de sinal da aplicação refaz todas as linhas do DOM. O `id` do nó é uma chave pronta a usar. 🟡 |
| F112 | **Os botões dos filtros não declaram `type`.** Um `<button>` sem `type` é `submit`; montado dentro de um `<form>`, carregar num filtro submete o formulário. | `index.ts:125-129` | Pequeno, mas o painel anuncia-se como «mount it anywhere». 🟡 |

## 18.5 Cobertura de testes

**3 testes do captador:** sinais/computados/efeitos capturados com tipo, nome, valor e contagem de execuções; `disposed` marcado e `live()` a filtrar; nada capturado depois do `stop()`.

**2 testes do painel:** uma linha por nó, com valores e contagens a actualizar ao vivo numa escrita; os dois filtros (esconder descartados e por tipo).

**Não está coberto:** o custo do `publish` (F106) · a chamada documentada no comentário (F107) · duas instâncias em simultâneo (F108) · a montagem sem `withoutInspector` (F109) · a retenção de valores (F110) · a reconstrução da tabela (F111) · `clear()` · e `formatValue` nos seus degraus (circular, `BigInt`, corte aos 48). 🟢

---

# 19. Módulo `proto` — `@dxjs/proto`

**Caminho:** `packages/proto` · 2 ficheiros, 155 linhas · 1 ficheiro de teste (5 testes).
**Depende de:** `@dxjs/transport`. **É usado por:** ninguém — nenhum pacote, nenhum exemplo, nenhum e2e; nas docs só é mencionado. Folha. 🟢 medido. **Complexidade:** baixa.
**ADR:** `0001`.

> «**SCOPE:** this is a service MAP, not a wire codec. We do NOT serialize protobuf messages here.» 🟢 `proto.ts:19-20`

O âmbito está declarado com uma honestidade que convém registar: o pacote traduz descritores de serviço em `MethodDescriptor`s da porta e mais nada. A codificação do *payload* é do codec de quem chama (protobuf-es), ligado ao `grpcNativeAdapter` ou ao `connectAdapter`, que leem o `wire.grpc` produzido aqui. É o gémeo do `@dxjs/openapi` — mesma forma (`{methods, method(id)}`), outro protocolo.

## 19.1 O mapeamento

```mermaid
flowchart TD
    A["FileDescriptorJson (protoc / protobuf-es)"] --> B["fromFileDescriptorJson"]
    B --> C["por cada service com name"]
    C --> D["qualified = package ? package + '.' + name : name"]
    C --> E["por cada method com name:<br/>requestStream = client_streaming<br/>responseStream = server_streaming<br/>idempotencyLevel = options.idempotency_level"]
    E --> F["input_type e output_type: DESCARTADOS"]
    D --> G["ProtoService[]"]
    E --> G
    G --> H["protoServices"]
    I["ProtoService | ProtoService[] à mão"] --> H
    H --> J["por cada serviço × método"]
    J --> K["id = 'Serviço.Método'"]
    K --> L["method({id, service, method, kind, wire.grpc, idempotent})"]
    L --> M["methods[id] = descritor"]
    L --> N["methods[nome simples] = descritor (provisório)"]
    N --> O["poda: nomes simples com contagem > 1 são apagados"]
    M --> P["{methods, method(id)}"]
    O --> P
```

## 19.2 Algoritmos

### A91. Tipo da porta a partir do protobuf

`kind` é `serverStream` quando `responseStream` e `unary` nos restantes casos. O comentário do `ProtoMethod` descreve a regra inteira: a porta não tem tipo de *client stream*, por isso um RPC desses é **rebaixado** ao mais próximo representável — `unary` quando só o pedido é *stream*, `serverStream` quando é bidireccional. O código faz exactamente isso. 🟢 `proto.ts:31-37`, `:85`

### A92. Chave simples com poda de ambiguidade

Cada método é registado duas vezes — com o id qualificado e com o nome simples — e, no fim, os nomes simples que apareceram mais do que uma vez são apagados, ficando só os qualificados. É um compromisso explícito entre conveniência e correcção. 🟢 `proto.ts:75-99`

### A93. Normalização tolerante

`fromFileDescriptorJson` ignora o que não conhece e salta o que não tem nome — serviço sem `name` e método sem `name` são descartados em silêncio, para um passo de compilação poder alimentar o mapeamento directamente do `protoc`. 🟢 `proto.ts:128-133`, `:139`, `:143`

## 19.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R230 | **O id é `Serviço.Método`**, com o serviço qualificado pelo `package` quando existe. | `proto.ts:80`, `:140` | 🟢 |
| R231 | **`wire.grpc = {service, method}`** é tudo o que o adaptador recebe para endereçar o RPC; a aplicação nunca lê o `wire`. | `proto.ts:23`, `:86` | 🟢 |
| R232 | **`serverStream` só quando `responseStream`**; tudo o resto é `unary`, *client stream* incluído. | `proto.ts:85` | 🟢 |
| R233 | **Idempotência:** `NO_SIDE_EFFECTS` e `IDEMPOTENT` contam; `IDEMPOTENCY_UNKNOWN` e a ausência não. | `proto.ts:58-60` | 🟢 |
| R234 | **O nome simples é registado e podado se for ambíguo** entre serviços. | `proto.ts:91-99` | 🟢 |
| R235 | **`method(id)` lança** `proto: no method "<id>"` para um id desconhecido. | `proto.ts:103-107` | 🟢 |
| R236 | **A normalização é tolerante:** serviço ou método sem nome é saltado, campos desconhecidos ignorados. | `proto.ts:139`, `:143` | 🟢 |
| R237 | **O `package` é informativo:** é guardado no `ProtoService`, mas o id do serviço é sempre o `name`. | `proto.ts:46-47`, `:83` | 🟢 |

## 19.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F113 | **O contrato «lança para um id desconhecido» é falso para as chaves do protótipo, aqui e no `@dxjs/openapi`.** A procura é `methods[id]` num objecto simples. **Medido no `@dxjs/proto`:** `method("toString")`, `method("constructor")`, `method("valueOf")` e `method("hasOwnProperty")` devolvem **funções** do `Object.prototype` em vez de lançarem, e `method("__proto__")` devolve um objecto. **Medido no `@dxjs/openapi`:** `method("toString")` e `method("constructor")` idem, e `validator("toString")` devolve `Object.prototype.toString` em vez do validador vazio. | `proto.ts:74`, `:103-107`; `packages/openapi/src/openapi.ts:108-116` (medido) | É a mesma família que a auditoria **L8** fechou no `@dxjs/query` com todo o cuidado (e que eu refutei no `@dxjs/edge`, onde as chaves levam barra inicial e não colidem): aqui está aberta em dois pacotes. O descritor devolvido é uma função nativa, por isso o erro aparece longe — no adaptador, ao ler `m.wire`. Um `Map` ou um `Object.create(null)` fecha-a numa linha. 🟡 |
| F114 | **A informação de *client streaming* desaparece por completo do descritor.** O comentário diz que o chamador «must drive client-stream framing through the codec/adapter itself», mas o adaptador só recebe `wire.grpc = {service, method}`. **Medido:** um RPC com `client_streaming: true` produz `{"id":"chat.Chat.Upload","service":"chat.Chat","method":"Upload","kind":"unary","wire":{"grpc":{…}},"idempotent":false}` — nenhum campo diz que é *client stream*; e um RPC **bidireccional** fica indistinguível de um `serverStream` simples. | `proto.ts:31-37`, `:81-88` (medido) | O rebaixamento está documentado e é defensável; a **perda** não. Quem conduz o enquadramento não tem por onde saber que é preciso conduzi-lo: a única fonte da verdade fica no ficheiro `.proto`, fora do caminho. Bastava `wire.grpc.requestStream`. 🔴 |
| F115 | **Um método repetido dentro do mesmo serviço: o segundo sobrepõe o primeiro em silêncio, e o nome simples é podado como «ambíguo» havendo um só serviço.** **Medido:** `{name: "s.S", methods: [{name: "Do"}, {name: "Do", responseStream: true}]}` → as chaves ficam só `["s.S.Do"]`, `method("Do")` lança, e `s.S.Do` resolve para o **segundo** (`serverStream`). | `proto.ts:89-92`, `:97-99` (medido) | O `protoc` não emite duplicados, mas um `ProtoService` escrito à mão ou gerado por outra ferramenta sim — e o resultado é um RPC a desaparecer e uma chave de conveniência a sumir pela razão errada. O `bareCount` conta ocorrências, não serviços distintos. 🟡 |
| F116 | **Dois ids qualificados podem colidir e o último ganha.** **Medido:** o serviço `a` com o método `b.c` e o serviço `a.b` com o método `c` geram ambos o id `a.b.c`; o resolvido é o do serviço `a.b`. | `proto.ts:80`, `:89` (medido) | É o F70 do `@dxjs/openapi` noutro protocolo: a concatenação com ponto não é injectiva. Nomes de método com ponto são raros, mas o mapa não tem **nenhuma** detecção de colisão — nem para ids, nem para chaves simples dentro de um serviço (F115). 🟡 |
| F117 | **`input_type` e `output_type` são declarados e descartados.** O tipo `FileDescriptorJson` tem os dois campos e a normalização nunca lhes toca. | `proto.ts:119-120`, `:144-149` | Coerente com o âmbito («service MAP, not a wire codec»), mas então o codec que vai serializar as mensagens tem de ir buscar os tipos a outro lado, e quem lê o tipo acredita que estão a ser usados. É a mesma assimetria do `items`/`nullable` no `@dxjs/openapi`. 🟡 |

## 19.5 Cobertura de testes

5 testes: o mapeamento de um serviço (ids, `service`, `method`, `kind`, `wire.grpc`, `idempotent` e a chave simples) · `method(id)` a lançar para `"nope"` · `IDEMPOTENT` também conta · chaves simples ambíguas entre **dois serviços** podadas com os qualificados intactos · normalização de `snake_case` com `package`, `server_streaming` e chave simples.

**Não está coberto:** as chaves do protótipo (F113) · `client_streaming` em qualquer forma, incluindo bidireccional (F114) · métodos repetidos no mesmo serviço (F115) · colisão entre ids qualificados (F116) · `input_type`/`output_type` (F117) · um serviço ou método sem nome (R236) · `protoServices([])` · e um descritor sem `package`. 🟢

---

# 20. Módulo `terminal` — `@dxjs/terminal`

**Caminho:** `packages/terminal` · **1 ficheiro**, 145 linhas · 1 ficheiro de teste (3 testes, 98 linhas).
**Depende de:** `@dxjs/core` e `@dxjs/dom` (e, por forma, de um `LiveSource` do `@dxjs/transport`). **É usado por:** nenhum pacote (folha), mas sim pelo `examples/cloud-shell` (`src/app.ts:9`). 🟢 **Complexidade:** baixa.

> «Scope: a **LINE-oriented** terminal (scrollback + a command line). Full VT/ANSI cursor emulation, colors and xterm.js integration are out of scope.» 🟢 `index.ts:10-11`

A ideia boa deste pacote é não ter rede nenhuma: a resiliência é **herdada**. A saída viaja num `LiveSource` do `@dxjs/transport`, por isso a reconexão, o recuo e a retoma vêm da camada de SSE sem uma linha de código aqui. O acoplamento é por forma, não por dependência — `TerminalSource` declara só a fatia que precisa (`signal(topic, {initial, parse, fold})`). 🟢 `index.ts:16-22`

## 20.1 O fluxo

```mermaid
flowchart TD
    A["LiveSource.signal(topic, {initial: {seq:0, chunk:''}, parse: raw => raw,<br/>fold: (prev, d) => ({seq: prev.seq+1, chunk: String(d)})})"] --> B["effect: se f.seq !== lastSeq"]
    B --> C["write(f.chunk)"]
    D["write(chunk) directo"] --> C
    C --> E["text = (pending + chunk).replace(/\r\n/g, '\n').replace(/\r/g, '')"]
    E --> F["parts = text.split('\n')"]
    F --> G["pending = parts.pop()"]
    F --> H["completed.push(...parts)"]
    H --> I{"completed.length > maxLines?"}
    I -- sim --> J["completed = slice(-maxLines)"]
    I --> K["publish(): linesSig.set(pending ? [...completed, pending] : [...completed])"]
    J --> K
    L["input(line)"] --> M["se echo: write('$ ' + line + '\n')"]
    L --> N["onInput?.(line + '\n')"]
    O["view()"] --> P["pre.dx-term-out role=log aria-live=polite ← lines().join('\n')"]
    O --> Q["input.dx-term-in @keydown → só Enter"]
```

## 20.2 Algoritmos

### A94. Acumulação de linhas com linha pendente

O estado são duas peças: `completed` (array) e `pending` (string, a linha ainda sem `\n`). Cada escrita reconstrói o texto a partir de `pending + chunk`, normaliza `\r\n` → `\n`, **apaga** os `\r` soltos, parte por `\n`, devolve o último pedaço ao `pending` e empurra os restantes para o `completed`, cortando pelo tecto. 🟢 `index.ts:71-80`

### A95. O truque do `seq`

Um `fold` que incrementa um contador garante um valor **novo** a cada evento, mesmo que o pedaço de texto seja idêntico ao anterior — sem isso, o sinal não mudava e o efeito não corria. É o que faz um `dup` repetido aparecer duas vezes no *scrollback*, e é o 3.º `assert` do primeiro teste. 🟢 `index.ts:93-110`, `test:53`

> **Refutação.** Levantei a hipótese de o `seq` poder colidir depois de uma reconexão (o sinal voltar ao `initial`, o `fold` recomeçar em 1 e o `lastSeq` já valer 1, perdendo um pedaço em silêncio). **É falsa:** o `signal` do `LiveSource` é criado uma só vez e **nunca** é reposto ao `initial` — o `fold` continua a incrementar através das reconexões — e ainda existe um segundo guarda, por `lastEventId` e por tópico, contra a reentrega inclusiva da retoma. 🟢 `packages/transport/src/sse.ts:139-153`

## 20.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R238 | **A resiliência é herdada, não implementada:** reconexão, recuo e retoma vêm do `LiveSource`. | `index.ts:3-5` | 🟢 |
| R239 | **O acoplamento ao transporte é estrutural:** `TerminalSource` declara só o método `signal`, sem importar o pacote. | `index.ts:16-22` | 🟢 |
| R240 | **Sem `source`, o terminal é local** e só anda com `write()`. | `index.ts:25-26`, `:97` | 🟢 |
| R241 | **Tópico por omissão `"output"`**, eco ligado, `maxLines` 1000. | `index.ts:28-35`, `:61-62`, `:99` | 🟢 |
| R242 | **O eco prefixa `"$ "`** e o `onInput` recebe a linha **com** `\n`. | `index.ts:82-85` | 🟢 |
| R243 | **`\r\n` vira `\n` e o `\r` solto é apagado** (decisão explícita de um terminal de linhas). | `index.ts:72-74` | 🟢 |
| R244 | **O tecto corta pelo topo** (*ring buffer*) e conta **linhas completas**. | `index.ts:78` | 🟢 |
| R245 | **A saída é texto pelo sink seguro:** `textContent` do `<pre>`, logo `<img …>` aparece como texto e não como elemento (coberto por teste). | `index.ts:6-8`, `:123`, `test:57-58` | 🟢 |
| R246 | **Só o `Enter` submete**, e o campo é limpo antes de o `onInput` correr. | `index.ts:113-120` | 🟢 |
| R247 | **`dispose()` só pára o efeito do *feed*** — não limpa o *scrollback* nem fecha a fonte. | `index.ts:140-143` | 🟢 |
| R248 | **A saída é uma região viva acessível:** `role="log"`, `aria-live="polite"` e rótulos em ambos os elementos. | `index.ts:123-131` | 🟢 |

## 20.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F118 | **Apagar o `\r` transforma uma barra de progresso numa linha única que cresce sem tecto — e o custo é quadrático.** O `maxLines` conta linhas completas; a linha pendente é uma string só, fora do tecto. **Medido:** 2000 pedaços no formato `\rA descarregar N%` com `maxLines: 10` produzem **1** linha de **36 890** caracteres (`"A descarregar 0%A descarregar 1%A descar…"`). E como cada escrita refaz `(pending + chunk)` e volta a partir tudo, o tempo explode: 2000 pedaços → 26 ms · 4000 → 64 · 8000 → 304 · 16000 → **2352 ms**; os mesmos 16000 pedaços terminados em `\n` custam **124 ms**. | `index.ts:74`, `:78` (medido) | O `\r` sem `\n` é o padrão mais comum de saída de CLI: barras de progresso, *spinners*, `docker pull`, `npm install`. O âmbito exclui emulação de cursor, e isso é legítimo — mas a consequência escrita no comentário («we keep it simple and strip it») é muito mais suave do que a real: uma sessão longa de `docker pull` enche a memória e trava o separador. Tratar `\r` como «limpa a linha pendente» custa uma linha e resolve as duas metades. 🔴 |
| F119 | **Cada pedaço copia o *scrollback* inteiro.** `publish()` faz `[...completed, pending]` em **todas** as escritas: com o tecto por omissão são 1000 referências copiadas por pedaço. **Medido:** 16 000 escritas terminadas em `\n` custam 124 ms com `maxLines: 1000` — 16 milhões de cópias para 16 000 linhas de texto. | `index.ts:67-69`, `:79` (medido) | É a mesma forma do F106 do `@dxjs/devtools`, mas aqui limitada pelo tecto, por isso é linear e não quadrática. Ainda assim, um terminal é o sítio onde se espera saída a alta cadência, e o kit tem `list()` com chave e `virtualList` precisamente para isto. 🟡 |
| F120 | **Não há seguimento automático da saída.** Não existe uma única referência a `scrollTop` ou `scrollIntoView` em todo o pacote, e o `files` do `package.json` não inclui folha de estilo nenhuma. | `index.ts` (todo), `package.json:19-23` (medido por varrimento) | Um terminal que não acompanha a saída deixa de ser um terminal assim que o `<pre>` passa a altura do contentor: o utilizador vê as primeiras linhas e tem de rolar à mão a cada comando. É a funcionalidade mais básica a seguir a mostrar texto. 🟡 |
| F121 | **Só o `Enter` existe.** O `onKey` devolve em tudo o resto: sem histórico nas setas, sem `Ctrl+C`, sem `Tab`, sem `Ctrl+L`. | `index.ts:113-120` | O âmbito exclui VT/ANSI, e bem; não exclui o histórico de uma linha de comandos, que o próprio tipo `Terminal` promete ao chamar-lhe «command line». Com o `scrollback` já em memória, o histórico é uma lista e dois ramos no `onKey`. 🟡 |
| F122 | **`view()` pode ser chamado mais do que uma vez e cada chamada cria outro `<input>`** ligado ao mesmo `onKey` e ao mesmo terminal. | `index.ts:122-132` | Dois campos a escrever no mesmo *scrollback*, e nada que o impeça ou avise. É pouco provável por acidente, mas o tipo de retorno (`view(): TemplateResult`) convida a tratá-lo como uma vista recalculável. 🟡 |
| F123 | **O tecto pode ser excedido em uma linha:** o corte é feito sobre `completed` e a linha pendente é acrescentada **depois**, no `publish`. | `index.ts:68`, `:78` | `maxLines: 10` mostra 11 linhas enquanto houver saída parcial. Trivial, mas o nome da opção diz outra coisa. 🟡 |

## 20.5 Cobertura de testes

3 testes, com um `FakeEventSource` a alimentar o **`createLiveSource` verdadeiro** — a montagem mais honesta possível para provar a integração:

1. a saída pelo `LiveSource` chega ao *buffer*: divisão por linhas, linha parcial exposta, **saída repetida não é engolida** (o truque do `seq`), e `<img …>` renderizado como texto e não como elemento;
2. o *scrollback* é limitado (*ring buffer*): só ficam as últimas `maxLines`;
3. submeter entrada ecoa, chama o `onInput` com a linha terminada em `\n`, limpa o campo, e intercala-se correctamente com saída ao vivo.

**Não está coberto:** `\r` em qualquer forma, isolado ou em `\r\n` (F118) · o custo da publicação (F119) · `clear()` · `dispose()` · `echo: false` · um terminal **sem** `source` · um tópico diferente de `"output"` · e `view()` chamado duas vezes (F122). 🟢

---

# 21. Módulo `k8s` — `@dxjs/k8s`

**Caminho:** `packages/k8s` · **1 ficheiro**, 130 linhas · 2 ficheiros de teste (3 testes + 2 de auditoria).
**Depende de:** `@dxjs/core`, `@dxjs/dom` e `@dxjs/ui`. **É usado por:** nenhum pacote (folha), mas sim pelo `examples/cloud-shell` (`src/app.ts:11`). 🟢 **Complexidade:** baixa.

> «applies watch events with **real watch semantics**: ADDED/MODIFIED upsert, DELETED removes, and the latest `resourceVersion` is tracked as the resume cursor … the store is **transport-agnostic**» 🟢 `index.ts:4-10`

Duas peças de novo: um arquivo chaveado por `uid` com semântica de *watch*, e um explorador que o mostra reutilizando o `dataTable` do `@dxjs/ui` — ordenação, pesquisa e paginação «de graça». O arquivo não sabe nada de rede: alimenta-se por `apply()`, venha de onde vier.

## 21.1 O arquivo

```mermaid
flowchart TD
    A["reset(items, resourceVersion?)"] --> B["map.clear() · map.set(o.metadata.uid, o) por item"]
    B --> C["rv.set(resourceVersion) — undefined APAGA o cursor"]
    C --> D["bump()"]
    E["apply(evento ou lote)"] --> F{"lote vazio?"}
    F -- sim --> G["return"]
    F -- não --> H["por cada evento"]
    H --> I{"uid presente E tipo conhecido?"}
    I -- não --> J["continue — salta (auditoria L7)"]
    I -- sim --> K{"tipo"}
    K -- DELETED --> L["map.delete(uid)"]
    K -- "ADDED / MODIFIED" --> M["map.set(uid, object) — upsert"]
    L --> N{"object.metadata.resourceVersion?"}
    M --> N
    N -- sim --> O["rv.set(next) — o watch é ordenado"]
    H --> P["bump() — uma vez por lote, mesmo que tudo tenha sido saltado"]
    D --> Q["version.set([String(tick++)])"]
    P --> Q
    Q --> R["computed list: [...map.values()].sort(namespace, depois name)"]
    R --> S["resourceExplorer → dataTable(rows: store.list, rowKey: uid)"]
```

## 21.2 Algoritmos

### A97. Semântica de *watch* e cursor de retoma

`ADDED` e `MODIFIED` são o mesmo *upsert* por `uid`; `DELETED` apaga. O `resourceVersion` do **último** evento aplicado é guardado como cursor, apoiado na garantia de ordenação do *watch* do Kubernetes — é o que permite a uma ligação caída voltar com `?resourceVersion=…` sem perder nem repetir. 🟢 `index.ts:72-82`

### A98. Reactividade por sinal-ficha

O estado vive num `Map` (fora do grafo) e a reactividade é dada por um sinal-ficha: `version.set([String(tick++)])` cria sempre um valor novo, e o `computed` da lista lê-o para declarar a dependência. O lote inteiro dá **um** `bump`. 🟢 `index.ts:54-67`, `:82`

### A99. Ordenação estável por *namespace* e nome

Duas comparações por par, ambas com `localeCompare`, com `""` para um *namespace* ausente. 🟢 `index.ts:63-66`

## 21.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R249 | **A chave é o `uid`**, não o par nome/namespace — é a identidade real de um objecto no Kubernetes. | `index.ts:53`, `:77-78` | 🟢 |
| R250 | **`ADDED` e `MODIFIED` são o mesmo *upsert***; só o `DELETED` é diferente. | `index.ts:77-78` | 🟢 |
| R251 | **O cursor é o `resourceVersion` do último evento aplicado**, e só é escrito quando o evento o traz. | `index.ts:79-80` | 🟢 |
| R252 | **Um evento malformado é saltado, não aborta o lote** (auditoria L7). | `index.ts:73-76` | 🟢 |
| R253 | **`reset` substitui tudo** e redefine o cursor para o valor recebido. | `index.ts:85-90` | 🟢 |
| R254 | **A lista sai ordenada por *namespace* e depois por nome**, sempre. | `index.ts:63-66` | 🟢 |
| R255 | **Um lote dá uma só notificação** (`bump` depois do laço). | `index.ts:82` | 🟢 |
| R256 | **O arquivo é agnóstico ao transporte:** nenhuma importação de rede, nenhuma subscrição. | `index.ts:9-10` | 🟢 |
| R257 | **Colunas por omissão:** Name, Namespace, Kind, Status (`status.phase`), todas ordenáveis, com `—` em falta. | `index.ts:114-119` | 🟢 |
| R258 | **A chave da linha do `dataTable` é o `uid`.** | `index.ts:127` | 🟢 |

## 21.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F124 | **A guarda da auditoria L7 valida o `uid` e mais nada, e o campo que falta rebenta na LEITURA.** O `apply` verifica `e?.object?.metadata?.uid` e o tipo; não verifica o `metadata.name`, que o comparador da lista desreferencia sem rede. **Medido:** dois objectos com `uid` e sem `name` entram pelo `apply` sem erro e o `list()` lança `TypeError: Cannot read properties of undefined (reading 'localeCompare')`. | `index.ts:75-76` vs `:65` (medido) | O erro muda de sítio: não acontece ao aplicar o evento, acontece **dentro de um `computed`**, ou seja durante a renderização, longe da origem. O teste de auditoria chega a ler o `list()`, mas só com eventos **sem `uid`**, que são saltados — fica a um passo de apanhar isto. 🔴 |
| F125 | **O `reset` não tem guarda nenhuma.** **Medido:** `reset([{}])` lança `TypeError: Cannot read properties of undefined (reading 'uid')`. | `index.ts:85-87` (medido) | É a assimetria mais clara do pacote: o caminho dos eventos tem auditoria própria e tolera lixo; o caminho do LIST inicial — que vem exactamente da mesma API e do mesmo servidor — rebenta à primeira. Um LIST truncado ou um erro de desserialização derruba o arranque do ecrã inteiro. 🔴 |
| F126 | **`reset(items)` sem `resourceVersion` apaga o cursor de retoma, em silêncio.** O parâmetro é opcional e a atribuição é incondicional (`rv.set(resourceVersion)`). **Medido:** cursor `"1"` antes, `undefined` depois. | `index.ts:85`, `:88` (medido) | O cursor é a razão de ser do arquivo: sem ele, uma reconexão recomeça do zero e repete o mundo todo. Um `reset` feito para «voltar a semear» — o uso natural do nome — desarma a retoma sem dizer nada. Se o valor é opcional, não devia poder apagar. 🟡 |
| F127 | **`get(uid)` não é reactivo.** Lê o `Map` directamente, sem passar pelo sinal-ficha. **Medido:** um efeito que lê `get("u1")?.status?.phase` corre **uma** vez e continua a ver `"Running"` depois de um `MODIFIED` que o põe a `"Failed"`. | `index.ts:96` (medido) | O tipo chama-lhe «Look one up by uid», ao lado de `list` e `resourceVersion`, que são `Accessor`. Um ecrã de detalhe de um recurso — o uso óbvio — fica congelado no primeiro valor, e nada no tipo o avisa. 🟡 |
| F128 | **A lista é reordenada por inteiro a cada lote, e no explorador essa ordenação é redundante.** São dois `localeCompare` por comparação (colação ICU, a mais cara das comparações de texto). **Medido:** 50 lotes sobre 500 objectos custam 13 ms (0,2 ms/lote); sobre 4000, 102 ms (**2,1 ms/lote**). Um *watch* ocupado a 100 eventos por segundo gasta aí um quinto de um núcleo — e o `dataTable` para onde a lista vai **já ordena**. | `index.ts:61-67`, `:123-128` (medido) | O pacote vende «sort/search/paginate for free» do `@dxjs/ui` e, ainda assim, paga a ordenação duas vezes. Ou o arquivo entrega por ordem de inserção e deixa o `dataTable` ordenar, ou mantém a ordem por inserção ordenada em vez de reordenar tudo. 🟡 |
| F129 | **O `bump()` corre mesmo quando o lote inteiro foi descartado.** A única saída antecipada é `events.length === 0`; um lote só com eventos malformados chega ao `bump` e desencadeia a recomputação da lista. | `index.ts:71`, `:76`, `:82` | Pequeno, mas combina-se com o F128: um fluxo de eventos corrompidos custa uma reordenação completa por lote sem mudar nada. Um contador de aplicados resolve. 🟡 |

## 21.5 Cobertura de testes

**3 testes do arquivo e do explorador:** *upsert* em `ADDED`/`MODIFIED`, remoção em `DELETED` e cursor a seguir o último evento (`"11"` → `"12"` → `"13"`) · `reset()` a semear e a ordenar por *namespace* e depois nome, com o cursor `"100"` · o explorador a render e a **actualizar ao vivo** quando chegam eventos (linha a aparecer e a desaparecer).

**2 testes de auditoria (L7):** um evento malformado no meio de um lote é saltado e os válidos aplicam-se; um evento malformado sozinho é um no-op que não lança.

**Não está coberto:** um objecto com `uid` e sem `name` (F124) · `reset` com lixo (F125) · `reset` sem `resourceVersion` (F126) · a reactividade do `get` (F127) · o custo da ordenação (F128) · `clear()` · um lote só de eventos malformados (F129) · colunas personalizadas e `pageSize`. 🟢

---

# 22. Módulo `forms` — `@dxjs/forms`

**Caminho:** `packages/forms` · **1 ficheiro**, 119 linhas · 1 ficheiro de teste (6 testes, 105 linhas).
**Depende de:** `@dxjs/core`. **É usado por:** nenhum pacote (folha), mas sim pelo `examples/delonix-dx-console` e pelo `e2e/consumer`; o `@dxjs/openapi` produz validadores **compatíveis por forma**, sem dependência declarada. 🟢 **Complexidade:** baixa.

> «signal-reactive forms (**the dxjs answer to react-hook-form**) … Validation is a plain `(values) => { field: message }` function — bring your own, or adapt a zod schema with `zodValidate(schema)` (duck-typed; @dxjs/forms does **NOT** depend on zod).» 🟢 `index.ts:1-7`

O desenho é mínimo e coerente: um sinal com os valores, um sinal com os tocados, e **tudo** o resto são computados. A validação é uma função, não um esquema — por isso o `@dxjs/openapi` e o zod entram pela mesma porta sem que o pacote conheça nenhum dos dois.

## 22.1 O modelo

```mermaid
flowchart TD
    A["createForm({initial, validate?})"] --> B["values = signal({...initial}) — cópia RASA"]
    A --> C["touchedMap = signal({})"]
    B --> D["errors = computed(validate(values()))"]
    D --> E["isValid = computed(Object.keys(errors()).length === 0)"]
    B --> F["dirty = computed: alguma chave DE initial difere?"]
    B --> G["value(name) · values"]
    C --> H["touched(name)"]
    D --> I["error(name)"]
    J["field(name)"] --> K["{value, onInput: setValue(name, e.target.value), onBlur: touch(name)}"]
    L["handleSubmit(onValid)"] --> M["event?.preventDefault?.()"]
    M --> N["marca TODAS as chaves DE initial como tocadas"]
    N --> O{"untrack(isValid())?"}
    O -- sim --> P["onValid(untrack(values()))"]
    O -- não --> Q["não submete"]
    R["reset()"] --> S["values.set({...initial}) · touchedMap.set({})"]
```

## 22.2 Algoritmos

### A100. Validação derivada

`errors` é um computado sobre `values()`: corre a cada alteração, sem modos nem atrasos. `isValid` é a contagem das chaves de `errors`. É o que dá actualização cirúrgica — e também o que faz a validação correr a cada tecla. 🟢 `index.ts:54-55`

### A101. `dirty` por comparação com o inicial

`Object.keys(initial).some(k => !Object.is(v[k], initial[k]))` — identidade, não igualdade profunda, e **só** sobre as chaves que o `initial` tinha. 🟢 `index.ts:56-59`

### A102. O adaptador de zod por *duck typing*

`safeParse` é a única coisa exigida. Cada *issue* contribui com `issue.path[0]` como campo e `issue.message` como mensagem, ficando a **primeira** de cada campo. O tipo `ZodLike<V>` usa um campo fantasma `_output` para ligar o esquema a `V` sem importar o zod. 🟢 `index.ts:97-119`

## 22.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R259 | **Os valores vivem num sinal só**, e `errors`, `isValid` e `dirty` são derivados. | `index.ts:3-4`, `:51-59` | 🟢 |
| R260 | **A validação é uma função `(values) => {campo: mensagem}`** — sem esquema, sem dependência. | `index.ts:11-12` | 🟢 |
| R261 | **Sem `validate`, `errors` é `{}` e a forma é sempre válida.** | `index.ts:54` | 🟢 |
| R262 | **`dirty` compara por identidade (`Object.is`)**, não por valor. | `index.ts:58` | 🟢 |
| R263 | **`onInput` lê `event.target.value` sem conversão** — o valor chega como o DOM o dá (string). | `index.ts:17`, `:79` | 🟢 |
| R264 | **`onBlur` marca tocado** e nunca desmarca; a escrita é idempotente (não cria objecto novo se já estava). | `index.ts:64-66`, `:80` | 🟢 |
| R265 | **`handleSubmit` marca tudo tocado antes de decidir**, para os erros aparecerem todos depois de uma tentativa. | `index.ts:84-85` | 🟢 |
| R266 | **A decisão de submeter é `untrack`ada** nas duas leituras (`isValid` e `values`), para o handler não criar dependências. | `index.ts:86` | 🟢 |
| R267 | **`reset` repõe os valores iniciais e limpa os tocados**, mas não mexe nos erros (que são derivados). | `index.ts:88-91` | 🟢 |
| R268 | **No adaptador de zod fica a primeira *issue* de cada campo**, pela ordem em que o esquema as devolve. | `index.ts:105-106`, `:115` | 🟢 |

## 22.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F130 | **Um erro de nível de esquema (um `refine` sem caminho) é engolido e a forma declara-se válida — e submete.** O adaptador salta a *issue* quando `issue.path[0]` é `undefined`, e o `isValid` conta as chaves de `errors`. **Medido:** com uma *issue* `{path: [], message: "as palavras-passe não coincidem"}`, `errors` fica `{}`, `isValid` é `true` e o `handleSubmit` **chamou** o `onValid` com `{p1:"a", p2:"b"}`. | `index.ts:114-115`, `:55`, `:86` (medido) | A validação entre campos — palavras-passe iguais, data fim depois da data início, «pelo menos um contacto» — é o motivo principal para usar um `refine` de zod, e é exactamente a que desaparece. Pior do que não validar: a aplicação recebe o `onValid` e acredita que o esquema aprovou. 🔴 |
| F131 | **Um caminho numérico produz um erro que bloqueia a submissão e que nenhum campo mostra.** `issue.path[0]` pode ser um índice de array. **Medido:** com `{path: [0, "nome"], …}`, `errors` fica `{"0": "linha 0 inválida"}`, `isValid` é `false` e `error("linhas")()` é `undefined`. | `index.ts:114-115` (medido) | A forma fica permanentemente inválida sem mostrar nada: o utilizador carrega em submeter e não acontece coisa nenhuma, sem uma única mensagem no ecrã. É o pior desfecho de UX possível, e vem de uma linha que trata `path[0]` como se fosse sempre o nome de um campo de topo. 🔴 |
| F132 | **Um campo ausente do `initial` nunca fica sujo nem tocado.** As duas rotas percorrem `Object.keys(initial)`. **Medido:** `createForm({initial: {a: ""}})` seguido de `setValue("b", "qualquer coisa")` → `values` tem o `b`, mas `dirty` continua `false`; e depois de um `handleSubmit`, `touched("a")` é `true` e `touched("b")` é `false`, logo um erro no `b` nunca é mostrado por uma UI que respeite o `touched`. | `index.ts:58`, `:85` (medido) | Não é preciso nenhum *cast* para lá chegar: basta um campo **opcional** no tipo que não venha nos valores iniciais — `{a: string; b?: string}` com `initial: {a: ""}`. O aviso de «alterações por guardar» não dispara e a mensagem de erro não aparece. 🟡 |
| F133 | **O objecto `initial` é guardado por referência, não copiado.** A cópia rasa é feita para o sinal (`{...initial}`), mas a *base de comparação* e a base do `reset` são o objecto do chamador. **Medido:** mutar `inicial.nome` depois de criar a forma põe `dirty` a `true` sem qualquer edição, e o `reset()` restaura o valor **mutado**. | `index.ts:50-51`, `:58`, `:89` (medido) | Um objecto de valores iniciais partilhado ou reaproveitado (um `defaults` de módulo, um `props.initial` que o pai actualiza) faz a forma mentir sobre o seu próprio estado. Uma cópia no construtor fecha as duas metades. 🟡 |
| F134 | **Não há estado de submissão.** O `handleSubmit` é síncrono, não espera pelo `onValid`, não tem `isSubmitting` nem bloqueia uma segunda submissão. | `index.ts:36-38`, `:82-87` | O botão não tem como ficar desactivado enquanto o pedido corre, e dois cliques rápidos enviam dois pedidos. É a diferença mais visível face ao `react-hook-form` a que o cabeçalho se compara, e a mais fácil de notar em produção. 🟡 |
| F135 | **A validação corre a cada tecla, sem modos.** `errors` é um computado sobre `values()`: não há `validateOn: "blur"` / `"submit"`, nem atraso. | `index.ts:54` | Com um validador barato é um não-problema e dá a actualização cirúrgica que o pacote vende. Com um `safeParse` de um esquema grande, é um `safeParse` por carácter escrito — e o `touched` existe só para a UI **esconder** o resultado, não para evitar o trabalho. 🟡 |

## 22.5 Cobertura de testes

6 testes: valores, `setValue` e `dirty` · `validate` a mandar em `errors` e `isValid` · a ligação do `field()` (escrita no `onInput`, tocado no `onBlur`) · `handleSubmit` a bloquear o inválido, marcar tudo tocado e correr no válido · `zodValidate` a mapear a primeira *issue* de cada campo com um esquema *duck-typed* · `reset` a repor valores e a limpar tocados.

**Não está coberto:** uma *issue* sem caminho (F130) · um caminho numérico (F131) · um campo fora do `initial` (F132) · a mutação do `initial` (F133) · submissão concorrente (F134) · o custo da validação (F135) · `safeParse` a lançar · `result.success` verdadeiro mas com `error` presente · e `values()` com chaves que o validador não conhece. 🟢

---

# 23. Módulo `logs` — `@dxjs/logs`

**Caminho:** `packages/logs` · **1 ficheiro**, 119 linhas · 1 ficheiro de teste (4 testes).
**Depende de:** `@dxjs/core`, `@dxjs/dom` e `@dxjs/ui`. **É usado por:** nenhum pacote (folha), mas sim pelo `examples/cloud-shell` (`src/app.ts:10`). 🟢 **Complexidade:** baixa.

> «Only the visible window is rendered — it reuses @dxjs/ui's virtualList — so a viewer with **tens of thousands of lines** keeps a handful of DOM nodes.» 🟢 `index.ts:4-6`

A promessa da renderização cumpre-se e está provada por teste (5000 linhas, menos de 60 nós no DOM). A promessa que fica por cumprir é a outra metade do problema: **pôr** lá as dezenas de milhares de linhas.

## 23.1 O modelo

```mermaid
flowchart TD
    A["append(linha ou lote)"] --> B{"lote vazio?"}
    B -- sim --> C["return"]
    B -- não --> D["buffer = buffer.concat(incoming) — CÓPIA 1"]
    D --> E{"order === 'time'?"}
    E -- sim --> F["buffer.sort((a,b) => a.ts - b.ts) — ordenação COMPLETA"]
    E -- não --> G["mantém a ordem de chegada"]
    F --> H{"buffer.length > maxLines?"}
    G --> H
    H -- sim --> I["buffer = buffer.slice(-maxLines) — CÓPIA 2"]
    H -- não --> J[" "]
    I --> K["raw.set(buffer.slice()) — CÓPIA 3"]
    J --> K
    K --> L["computed sources: Set dos l.source, ordenado"]
    K --> M["computed lines: filtra por nível, fontes activas e texto"]
    M --> N["virtualList(rows: lines, key: índice, render: 3 spans)"]
```

## 23.2 Algoritmos

### A104. Ingestão com fusão temporal e anel

Cada `append` concatena, reordena **todo** o *buffer* por `ts` (no modo por omissão), corta pelo tecto e publica uma cópia. É o que dá a fusão de várias fontes em ordem cronológica sem que as fontes precisem de coordenação. 🟢 `index.ts:66-73`

### A105. Filtro composto

Três condições numa só passagem: `RANK[level] >= RANK[minLevel]`, pertença ao conjunto de fontes activas e inclusão da consulta em minúsculas. A ordem dos testes é a mais barata primeiro. 🟢 `index.ts:81-91`

### A106. Virtualização delegada

O `view()` não tem lógica de janela nenhuma: entrega ao `virtualList` do `@dxjs/ui` as linhas, a altura da linha e a altura da janela. A linha é três `<span>` com classes e texto escapado. 🟢 `index.ts:93-104`

## 23.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R269 | **Quatro níveis com ordem:** `debug` 0 · `info` 1 · `warn` 2 · `error` 3. | `index.ts:13-14` | 🟢 |
| R270 | **O filtro de nível é «a partir de»** (`>=`), não igualdade. | `index.ts:87` | 🟢 |
| R271 | **Lista de fontes vazia significa «todas»:** o `setSources` converte `[]` e `null` em `null`. | `index.ts:43-44`, `:111` | 🟢 |
| R272 | **A consulta é aparada e insensível a maiúsculas**, por subcadeia. | `index.ts:84`, `:89` | 🟢 |
| R273 | **Dois modos de ordem:** `time` ordena por `ts` entre fontes; `arrival` mantém a ordem de chegada. | `index.ts:30-31`, `:70` | 🟢 |
| R274 | **O anel corta as mais antigas**, com tecto por omissão de 10 000. | `index.ts:24`, `:71` | 🟢 |
| R275 | **Valores por omissão da vista:** linha de 22 px, janela de 480 px. | `index.ts:26-29`, `:55-56` | 🟢 |
| R276 | **`clear()` esvazia as linhas e não toca nos filtros.** | `index.ts:113-116` | 🟢 |
| R277 | **O texto passa pelo sink seguro** (`textContent`) e o aspecto é só classes. | `index.ts:6-7`, `:99-103` | 🟢 |

## 23.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F136 | **A ingestão é quadrática: três cópias do *buffer* e uma ordenação completa por cada `append`.** **Medido** (uma linha de cada vez, com leitura do `lines()`, tecto de 10 000): 1000 linhas → 27 ms (`time`) / 16 ms (`arrival`); 2000 → 93 / 52; 4000 → 397 / 129; **8000 → 1757 / 499 ms**. Oito vezes mais linhas custam 65 vezes mais tempo no modo por omissão — e mesmo o modo `arrival`, que não ordena, é quadrático por causa das cópias. | `index.ts:69-72` (medido) | O cabeçalho promete «tens of thousands of lines», e a virtualização **cumpre** a sua parte (o 4.º teste prova 5000 linhas com menos de 60 nós). O que não aguenta é chegar lá: 8000 linhas a entrarem uma a uma — um `kubectl logs -f` de dois minutos — custam 1,8 segundos de CPU só a arrumar o *buffer*. O teste do anel usa **10** linhas, por isso nada disto aparece. 🔴 |
| F137 | **Uma linha com um nível desconhecido desaparece em silêncio.** `RANK[l.level]` é `undefined` para um nível fora dos quatro, e `undefined >= min` é `false`. **Medido:** de quatro linhas com níveis `info`, `fatal`, `trace` e `error`, o `lines()` devolve **duas** — `fatal` e `trace` somem. | `index.ts:14`, `:82`, `:87` (medido) | `fatal`, `critical`, `trace` e `verbose` são níveis correntes de syslog, do Python, do Go e do Java — e o visualizador anuncia-se como multi-fonte. A linha mais importante que o sistema pode emitir (`fatal`) é precisamente a que não aparece, e não há guarda de forma nenhuma a avisar, ao contrário do que o `@dxjs/k8s` faz com os eventos malformados (auditoria L7). 🔴 |
| F138 | **`sources()` diz «seen so far» e devolve «as fontes das linhas que ainda estão no anel».** **Medido:** com `maxLines: 5`, duas linhas de `api` seguidas de sete de `db` deixam `sources()` em `["db"]` — a `api` desapareceu. | `index.ts:39`, `:75-79` (medido) | A lista de fontes é o que alimenta os filtros da UI: uma fonte silenciosa há muito tempo deixa de ser filtrável, e um filtro já seleccionado passa a apontar para um nome que a lista já não oferece — sem que nada o desfaça. O comentário promete a semântica certa; o código tem a outra. 🟡 |
| F139 | **A chave da lista virtual é o índice, porque o `LogLine` não tem identidade.** `key: (_row, index) => index`, enquanto o irmão `@dxjs/k8s` usa o `uid` e o `dataTable` pede um `rowKey`. | `index.ts:98`, `:16-21` | Com o anel a rodar, cada linha que sai desloca todas as outras: a reconciliação por chave deixa de poder preservar o que quer que seja. Numa lista virtual o custo é pequeno (as linhas já são recicladas), mas a causa é uma lacuna do **tipo** — nenhum campo de `LogLine` é único, nem sequer o par `ts`+`source`. 🟡 |
| F140 | **Ramo morto no filtro:** `active.size === 0` nunca pode ser verdade, porque o `setSources` já converte a lista vazia em `null`. | `index.ts:88` vs `:111` | Inofensivo, mas é a pista de que a condição foi escrita para um contrato diferente do que o *setter* acabou por impor. 🟡 |
| F141 | **Não há seguimento automático.** Nem o `@dxjs/logs` nem o caminho que ele usa do `virtualList` escrevem em `scrollTop`: o `virtualList` só **lê** o `scrollTop` do *viewport* para calcular a janela. | `packages/logs/src/index.ts` (todo), `packages/ui/src/virtual.ts:56`, `:77` (medido por varrimento) | É o mesmo buraco do F120 do `@dxjs/terminal`, e no mesmo exemplo (`cloud-shell`): o visualizador recebe linhas novas e o utilizador continua a olhar para as antigas. Num visualizador de registos ao vivo, seguir o fim é o comportamento esperado por omissão. 🟡 |

## 23.5 Cobertura de testes

4 testes: fusão de várias fontes por ordem de `ts` e fontes distintas · os três filtros, reactivamente (nível mínimo, fontes activas, texto insensível a maiúsculas, e a consulta limpa a restaurar) · o anel a limitar (com **10** linhas e tecto 3) · **a virtualização provada**: 5000 linhas renderizam menos de 60 nós, e a primeira linha é a `log 0`.

**Não está coberto:** o custo da ingestão (F136) · um nível fora dos quatro (F137) · a perda de fontes pelo anel (F138) · `order: "arrival"` · `clear()` · `setSources` com `null` depois de um conjunto · e o seguimento da saída (F141). 🟢

---

# 24. Módulo `i18n` — `@dxjs/i18n`

**Caminho:** `packages/i18n` · **1 ficheiro**, 115 linhas · 1 ficheiro de teste (4 testes).
**Depende de:** `@dxjs/core`. **É usado por:** nenhum pacote (folha); as docs usam-no (`docs/src/i18n.ts`). 🟢 **Complexidade:** baixa.

> «Defaults to **Angolan Portuguese (pt-AO)** with the **Kwanza (AOA)** as the default currency.» 🟢 `index.ts:2-3`

Vale a pena registar a escolha: o pacote não tem «en-US» como omissão nem a trata como caso especial — a omissão é `pt-AO` e `AOA`, e o teste exige o símbolo `Kz` no resultado. Num kit publicado em inglês, é uma decisão deliberada.

## 24.1 O modelo

```mermaid
flowchart TD
    A["createI18n({locale, fallbackLocale, defaultCurrency, messages})"] --> B["locale = signal(options.locale ?? 'pt-AO')"]
    A --> C["defaultCurrency = options.defaultCurrency ?? 'AOA'"]
    A --> D["numCache e dateCache: Map(locale + '|' + JSON.stringify(opts))"]
    E["t(key, params?)"] --> F["locale() — dependência reactiva"]
    F --> G["resolve(messages[loc], key) por caminho com pontos"]
    G --> H{"encontrou string?"}
    H -- não --> I["resolve(messages[fallbackLocale], key)"]
    I --> J{"encontrou?"}
    J -- não --> K["devolve a PRÓPRIA chave"]
    H -- sim --> L["interpolate: {nome} → params[nome], ou fica como está"]
    I --> L
    K --> L
    M["n / d / currency"] --> N["locale() + formatador em cache"]
    N --> O["Intl.NumberFormat / Intl.DateTimeFormat"]
    P["setLocale(next)"] --> Q["locale.set(next) — SEM validação"]
```

## 24.2 Algoritmos

### A107. Resolução por caminho com pontos

`key.split(".")` e descida passo a passo, com duas guardas: só desce enquanto `cur && typeof cur === "object"`, e só devolve quando a folha é `typeof === "string"`. 🟢 `index.ts:47-54`

> **Refutação — aqui a família do F113 está fechada.** Testei as chaves do protótipo contra este resolvedor, como fiz no `@dxjs/proto` e no `@dxjs/openapi`. **Medido:** `t("constructor")`, `t("constructor.name")`, `t("toString.name")`, `t("valueOf.name")` e `t("__proto__.constructor.name")` devolvem **a própria chave**, todas. A razão é a guarda do meio: `typeof cur === "object"` é **falso** para uma função, por isso a descida pára em `constructor` e nunca chega ao `.name`, que é uma string e teria passado. É o mesmo padrão escrito com o cuidado que falta aos outros dois. 🟢 `index.ts:50`, `:53` (medido)

### A108. Interpolação por substituição

`str.replace(/\{(\w+)\}/g, …)` com `hasOwnProperty` sobre os parâmetros: um marcador sem valor **fica literal** em vez de virar `undefined`. Nunca há compilação nem execução de dados — é o que mantém a CSP estrita. 🟢 `index.ts:56-63`

### A109. Cache de formadores `Intl`

Chave `locale + "|" + JSON.stringify(opts)`, dois mapas (número e data), construção preguiçosa. 🟢 `index.ts:72-93`

## 24.3 Regras de negócio

| # | Regra | Localização | Confiança |
|---|---|---|---|
| R278 | **A omissão é `pt-AO`** e a moeda por omissão é **`AOA`**. | `index.ts:44-45`, `:67`, `:69` | 🟢 |
| R279 | **Três degraus na tradução:** locale activo → `fallbackLocale` → a própria chave. | `index.ts:102` | 🟢 |
| R280 | **A chave é um caminho com pontos** e só resolve se a folha for uma string. | `index.ts:47-54` | 🟢 |
| R281 | **Um marcador sem valor fica literal** (`{name}` continua `{name}`). | `index.ts:60-62` | 🟢 |
| R282 | **`t`, `n`, `d` e `currency` leem o sinal do locale**, logo qualquer ligação que os use volta a derivar na mudança. | `index.ts:7-8`, `:101`, `:106`, `:109`, `:112` | 🟢 |
| R283 | **Só `{\w+}` é substituído** — nada de expressões, nada de compilação. | `index.ts:58-60` | 🟢 |
| R284 | **Os formatadores são cacheados** por locale e opções serializadas. | `index.ts:72-93` | 🟢 |
| R285 | **O `fallbackLocale` só vale para o `t`** — a formatação não o conhece. | `index.ts:102` vs `:106-112` | 🟢 |

## 24.4 Achados 🔴🟡

| # | Achado | Evidência | Porquê importa |
|---|---|---|---|
| F142 | **`setLocale` aceita qualquer texto e a falha aparece mais tarde, dentro de um formatador.** **Medido:** `setLocale("pt_AO")` — com sublinhado, o erro de escrita mais comum em BCP-47 — deixa o `t()` a funcionar normalmente (devolve `"Olá, Ana!"`) e faz o `n()` e o `d()` lançarem `RangeError: Incorrect locale information provided`. | `index.ts:97-99`, `:106`, `:109` (medido) | O `n` e o `d` são lidos **dentro de ligações reactivas** — é essa a razão de ser do pacote (R282). Um locale mal escrito não dá um aviso na troca: dá uma excepção a meio de uma renderização, num sítio que não tem nada a ver com a causa. `Intl.getCanonicalLocales(next)` dentro de um `try` valida no `setLocale`, onde o erro ainda é accionável. 🔴 |
| F143 | **Um locale válido mas desconhecido parte a aplicação em duas línguas.** O `t` cai no `fallbackLocale`; o `Intl` não conhece o `fallbackLocale` e cai no locale do motor. **Medido** com `locale: "xx-YY"` e `fallbackLocale: "pt-AO"`: o texto sai `"Olá!"` (português), mas `n(1234.5)` dá `"1,234.5"` em vez de `"1 234,5"`, e `currency(1234.5)` dá `"AOA 1,234.50"` em vez de `"1 234,50 Kz"`. | `index.ts:102` vs `:106-112` (medido) | É o pior tipo de inconsistência: o ecrã parece traduzido e os números estão noutra convenção — vírgula decimal trocada por ponto e o Kwanza a aparecer como código em vez de símbolo. Em facturação, um `1,234.5` lido como `1234,5` ou como `1,2345` é um erro de três ordens de grandeza. Passar o `fallbackLocale` ao `Intl` como segunda escolha (`[loc, fallback]`, que o `Intl` aceita) resolve numa linha. 🔴 |
| F144 | **Não há pluralização.** O pacote embrulha o `Intl` e não usa o `Intl.PluralRules`; o único mecanismo é `{param}`. O próprio teste mostra o sintoma: `t("items", {count: 3})` → `"3 itens"`, com o plural escrito à mão na mensagem. | `index.ts:35`, `:56-63`; `test:23` | Em português a regra é simples, mas não é «acrescentar s»: `1 item` / `2 itens`, `0 itens`, e há dicionários com línguas de três ou mais formas. Um kit que já tem o `Intl` na mão e que escolheu o pt-AO como omissão não tem desculpa para deixar isto à mensagem. 🟡 |
| F145 | **As caches de formatadores não têm tecto e a chave é sensível à ordem das propriedades.** `JSON.stringify({a:1,b:2})` e `JSON.stringify({b:2,a:1})` dão chaves diferentes para o **mesmo** formatador. | `index.ts:74-77`, `:86` | Um componente que passe opções calculadas (casas decimais variáveis, moedas por linha) enche a cache indefinidamente — por instância, não globalmente, o que limita o estrago. A duplicação por ordem de chaves é só desperdício, mas anula metade do ganho que a cache existe para dar. 🟡 |
| F146 | **Uma chave em falta é indistinguível de uma tradução feita** — `t` devolve a chave e não há gancho de ausência nem contagem. | `index.ts:33-34`, `:102` | É o comportamento certo para não partir o ecrã, e o errado para saber o que falta traduzir: não há forma de medir cobertura nem de falhar num portão de CI. O ecrã mostra `nav.users` e ninguém fica a saber. 🟡 |

## 24.5 Cobertura de testes

4 testes: `t` com interpolação e caminho com pontos, com parâmetros numéricos convertidos · os três degraus (locale activo, `fallbackLocale`, a própria chave) e o marcador literal quando falta o valor · `n`/`d`/`currency` comparados com o `Intl` para `pt-AO`, **exigindo o símbolo `Kz`** · e a troca de locale a re-derivar `t` e `n` **dentro de um efeito**, com a formatação a mudar junto.

**Não está coberto:** um locale inválido (F142) · um locale desconhecido pelo `Intl` (F143) · pluralização (F144) · as caches (F145) · a detecção de chaves em falta (F146) · `messages` vazio ou sem o locale activo · e uma chave cuja folha não seja string (um nó intermédio). 🟢
