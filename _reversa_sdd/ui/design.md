# `ui` — Design Técnico

> **Unit:** módulo `ui` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

### Estrutura interna (38 ficheiros) 🟢

| Camada | Ficheiros | Papel |
|---|---|---|
| Base | `base.ts` (41), `theme.ts` (48) | tipos (`Tone`, `Size`, `Maybe`), helpers (`read`, `cx`, `nextId`, `sizeClass`), controlador de tema |
| Fachada | `index.ts` (457) | re-exporta 29 módulos **e** define `appShell`, `statCard`, `statGrid`, `card`, `pill`, `dataTable` |
| Tradução | `labels.ts` (476) | dicionário, `setUiLabels`, `uiLabel`, `uiWeekdayNames` |
| Dados | `tables.ts`, `export.ts`, `virtual.ts`, `pagination.ts`, `searchfilter.ts`, `desclist.ts`, `metrics.ts`, `sparkline.ts` | grelhas, exportação, virtualização, KPIs |
| Tempo | `calendar.ts`, `holidays.ts`, `pickers.ts`, `timepicker.ts`, `gantt.ts`, `planner.ts` | calendário, feriados, selectores |
| Sobreposições | `overlay.ts`, `popover.ts`, `sheet.ts`, `command.ts`, `disclosure.ts`, `feedback.ts` | modais, gavetas, paleta de comandos, toasts |
| Navegação | `nav.ts`, `mobilenav.ts`, `layout.ts`, `tree.ts`, `touch.ts` | navegação desktop e móvel |
| Restantes | `controls.ts`, `numinputs.ts`, `upload.ts`, `media.ts`, `map.ts`, `rating.ts`, `kanban.ts`, `taskpanel.ts`, `icons.ts` | controlos e widgets |

🟡 **Observação de arquitectura:** o `index.ts` acumula dois papéis — fachada de
re-exportação **e** implementação de 6 componentes centrais, incluindo o `dataTable`,
o mais complexo do kit. Um `appshell.ts` e um `datatable.ts` deixariam o `index.ts`
como fachada pura. Registado para `/reversa-refactor`; **não é defeito**.

## Fluxo Principal

### A1 · Janela de virtualização — `visibleRange` (`virtual.ts:32-49`) 🟢

Matemática pura, **exportada de propósito para ser testável sem motor de layout**:

```
first   = floor(scrollTop / rowHeight)
visible = ceil(viewportHeight / rowHeight)
start   = max(0, first - overscan)
end     = min(count, first + visible + overscan)
```

Guarda de entrada: `count === 0 || rowHeight <= 0` devolve `{start: 0, end: 0}` em vez
de dividir por zero (`:43`). `overscan` por omissão: 4 linhas acima e abaixo. Com
altura de linha fixa (v1 declarada), 100 000 linhas mantêm uma mão-cheia de nós no DOM.

### A2 · Computus de Páscoa — `easterSunday` (`holidays.ts:20-37`) 🟢

Algoritmo **Meeus/Jones/Butcher** (gregoriano anónimo), inteiro em aritmética de
inteiros, devolvido em **UTC** para não sofrer deriva de fuso. Sobre ele assenta
`easterPlus(year, offset)`: −47 Carnaval, −2 Sexta-feira Santa, +1 Segunda-feira de
Páscoa.

### A3 · Escritor de `.xlsx` sem dependências (`export.ts:57-110+`) 🟢

Gera **OOXML mínimo mas real**:

- `sheetXml` escreve as células — numéricas como `<v>`, texto como `inlineStr` com `xml:space="preserve"`;
- `colLetter` converte índice em letra (0→A, 25→Z, 26→AA) por divisão sucessiva com ajuste `-1`;
- `zipStore` monta um zip **STORE** (sem compressão) com CRC-32 IEEE correcto e *offsets* certos, para que o LibreOffice e o Excel abram como livro nativo. A tabela de CRC-32 é construída **uma vez**, num IIFE de módulo (`:84-95`).

### A4 · Pipeline do `dataTable` (`index.ts:288-317`) 🟢

Três `computed` encadeados, cada um a ler **só** o anterior:

| Passo | O que faz | Custo |
|---|---|---|
| `filtered` | Busca sem distinção de maiúsculas sobre **todas** as colunas (`columns.some(… includes(q))`) | **O(n·m)** |
| `sorted` | Cópia antes de ordenar (`[...rows].sort`); numérico por subtracção, texto por `localeCompare`; `dir = sortDesc() ? -1 : 1` | O(n log n) |
| `paged` | `Math.min(page(), pageCount() - 1)` — **a página é fixada ao máximo a cada leitura** | O(1) |

A fixação em `paged` é o que garante que encolher o conjunto filtrado **nunca** deixa
a tabela numa página vazia.

### A5 · Normalização de tamanho (`base.ts:14-26`) 🟢

`Size` aceita o nome do escalão (`xs`…`xxl`) **ou** o alias numérico 1–6.
`resolveSize` faz `TIERS[min(6, max(1, s)) - 1] ?? "md"` — um número fora de 1–6 é
**fixado** em vez de rebentar — e `sizeClass` devolve `""` para `md`, para que a regra
base do CSS se aplique sem classe.

## Fluxos Alternativos

- **`debounce: 0`:** a busca aplica-se imediatamente (R2).
- ***Locale* sem provedor:** `holidaysFor` devolve `[]`, sem erro (R4).
- **Tema `"system"`:** o atributo `data-theme` é **removido** (R8).
- **`appShell` só com `topbar`:** ocupa o lugar da busca (R10).
- **Resolvedor de rótulos que devolve texto com `{name}`:** a reaplicação do `replace` é **idempotente** (R12).
- **`align` explícito numa coluna numérica:** ganha ao alinhamento automático (R6).

## Dependências

- **`@dxjs/core`** — signals, `computed`, posse. 🟢
- **`@dxjs/dom`** — templates e *sinks* seguros (incluindo os `icon()`, que dependem do namespace SVG — ADR 0016). 🟢
- **`@dxjs/component`** — `mount`, `onMount`. 🟢
- **Nada mais.** O `labels.ts` **não** importa o `@dxjs/i18n`, de propósito (R14). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Componentes só alternam classes; o aspecto vive no `ui.css` | `index.ts:1-6` | 🟢 |
| CSSOM no `virtualList` — a CSP restringe o atributo, não a API | `virtual.ts:1-6, 74-83` | 🟢 |
| `visibleRange` exportada para ser testável sem layout | `virtual.ts:32-49` | 🟢 |
| Zip **STORE** em vez de DEFLATE (sem dependência de compressão) | `export.ts:57-110+` | 🟢 |
| Página fixada na leitura, não na escrita | `index.ts:288-317` | 🟢 |
| Grelha responsiva decidida no CSS, componente só põe `is-cols-N` | `desclist.ts:1-6` · [ADR 0014](../adrs/0014-contraste-medido-por-teste.md) | 🟢 |
| `topbar` e `search` compõem-se | `index.ts:88-91` · [ADR 0015](../adrs/0015-composicao-em-vez-de-exclusao-nas-fatias-do-appshell.md) | 🟢 |
| Rótulos com explícito a vencer genérico | `labels.ts:463-478` | 🟢 |
| Tamanho fixado em vez de validado | `base.ts:14-26` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `query` | `dataTable` | Signal adiado 150 ms; o `<input>` é **não-controlado** |
| `searchTimer` | `dataTable` | `setTimeout` pendente — 🔴 **não cancelado no teardown** (F1) |
| `page`, `sortKey`, `sortDesc` | `dataTable` | Signals; `page` é fixada na leitura de `paged` |
| selecção | `dataTable` / `tableList` | **Semânticas diferentes:** página corrente vs todas as linhas (R7) |
| registo de rótulos | `labels.ts`, módulo | Signal: mudar de língua re-deriva os bindings sem remontar |
| `data-theme` | documento | `"system"` **remove** o atributo |
| `CRC_TABLE` | `export.ts`, módulo | Construída uma vez num IIFE |

### Constantes de domínio 🟢

| Constante | Valor | Local |
|---|---|---|
| `TIERS` | `["xs","sm","md","lg","xl","xxl"]` | `base.ts:14` |
| `FORMULA_TRIGGER` | `/^[=+\-@\t\r]/` | `export.ts:29` |
| `FORMAT_LABELS` | `{csv, xls, xlsx}` | `tables.ts:13` |
| `DAY` | `86400000` ms | `holidays.ts:18` |
| `REGISTRY` | provedores: `pt-AO`, `en`, `pt-PT` | `holidays.ts:50-85` |
| *debounce* da busca | 150 ms (0 desliga) | `index.ts:218` |
| `pageSize` | 10 | `index.ts:267` |
| `overscan` | 4 linhas | `virtual.ts:57` |

**Não há *feature flags* nem parâmetros por ambiente:** tudo é configuração por
chamada, com valores por omissão no código. 🟢

## Observabilidade

Nenhuma. O kit não regista nem mede nada — o que é coerente com «só altera classes». 🟢

## Riscos e Lacunas

- 🔴 **F148 — O foco nunca entra num overlay, e por isso o Escape nunca o fecha.** <a id="f148"></a> `modal` (`feedback.ts:53`), `drawer` (`overlay.ts`) e `commandPalette` (`command.ts`) põem o `@keydown` na **raiz do backdrop**, que não é focável e não tem `tabindex`. Nenhum dos três chama `focus()` ao abrir. Num browser o `keydown` nasce no `document.activeElement` — o botão que abriu o overlay, que está **fora** da raiz — e nunca sobe por ela. Os três comentários prometem «Esc + backdrop click call onClose»; medido em Chromium 158, **o clique no fundo fecha e o Escape não**. Forçando o foco para `.dx-modal-x`, o Escape **passa a fechar** — logo o handler está certo e o que falta é o foco. A `commandPalette` do `@dxjs/shell` fecha com Escape pela razão inversa: dá foco ao input. **Correcção decidida pelo dono a 2026-12-14:** ao abrir, mover o foco para o **primeiro elemento focável do painel** — a alternativa de focar o painel com `tabindex="-1"` fica descartada —, prender o foco enquanto está aberto e devolvê-lo ao elemento que abriu. Excepção única: um painel **sem** nenhum focável (um `modal` só de texto) recebe `tabindex="-1"` e o foco vai para ele, senão o defeito mantinha-se nesse caso. Ver [`requirements.md`](requirements.md#f148). Levantado pelo Visor; ver [`screens.md`](screens.md#t-03--overlays-e-disclosure--e-o-defeito-f148).
- 🔴 **F1 — O `searchTimer` do `dataTable` não é cancelado no teardown.** Não há `onCleanup(() => clearTimeout(searchTimer))`; um `setTimeout` pendente dispara `applyQuery` **depois de o componente ser desmontado**, escrevendo em signals de um âmbito já disposto. **Candidato a defeito real**, a confirmar com teste de desmontagem a meio da escrita. (`index.ts:280-287`)
- 🔴 **F2 — Falta 4 de Janeiro no calendário pt-AO?** A lista tem 12 datas e **não** inclui o Dia dos Mártires da Repressão Colonial. Se for feriado nacional oficial, o calendário da consola erra um dia por ano. **É pergunta ao humano, não afirmação.** (`holidays.ts:52-65`)
- 🟡 **F3 — `toXls` emite `style="mso-number-format:General"`** — um atributo `style` inline no HTML exportado. **Não viola a CSP da aplicação** (é um ficheiro descarregado, não a página), e o portão `no-eval` só procura `on*=`, `eval(`, `new Function`, `document.write` e `.innerHTML =`. Registado para que ninguém o leia como violação. (`export.ts:46-50`)
- 🟡 **F4 — Alinhamento e leitura de célula duplicados** entre `index.ts` (`cellValue`, `alignClass`) e `tables.ts` (`listCell`, `listAlign`): mesma lógica, duas cópias, que divergem em silêncio quando só uma for corrigida.
- 🟡 **F5 — `tableList` ordena mas não filtra nem pagina**, e exporta `sorted()`; o `dataTable` exporta a vista filtrada+ordenada. Diferença de contrato entre os dois componentes de tabela, **a documentar**.
- 🟡 **F149 — O tamanho «md» por omissão não é o mesmo que `.dx-sz-md`.** O `:root` dá 34px/13px, a classe dá 32px/12px, e dois comentários do `ui.css` afirmam que são o mesmo. Medido num botão real. A API protege: `sizeClass()` devolve `""` para `"md"` (`base.ts:23-26`). O `ui.css` não protege: é contrato público. Ver [`../design-system/spacing.md`](../design-system/spacing.md#f149).
- 🟡 **F150 — `--dx-tick-pct` é a única variável de execução sem fallback.** As outras dezasseis escritas por `setProperty()` são lidas como `var(--dx-x, <valor>)`; esta não. Sem o `numinputs.ts` a correr, o traço da escala não desenha.
- 🟡 **Arquitectura:** o `index.ts` é fachada **e** implementação (ver §Interface).
