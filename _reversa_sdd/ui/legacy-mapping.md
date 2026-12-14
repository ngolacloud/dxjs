# Mapeamento do legado — módulo `ui`

> Arqueólogo, `granularity = module`. Que ficheiros do legado compõem este módulo, com caminho e linha.
> Preserva a pasta da unit: o Redator e o Visor escrevem aqui ao lado, não por cima.

**Pacote:** `@dxjs/ui@1.5.0` · `packages/ui` · 38 ficheiros, 6 603 linhas · 37 ficheiros de teste em `packages/ui/test`.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `appShell` | `packages/ui/src/index.ts:102` | componente (shell da consola) |
| `statCard` · `statGrid` | `index.ts:166` · `:176` | componentes (KPI) |
| `card` | `index.ts:181` | componente |
| `pill` | `index.ts:190` | componente |
| `dataTable` | `index.ts:262` | componente (o mais complexo do kit) |
| `tableList` · `exportMenu` | `tables.ts:110` · `:28` | componentes (tabela leve, menu de exportação) |
| `virtualList` · `visibleRange` | `virtual.ts:54` · `:36` | componente + matemática pura |
| `descriptionList` | `desclist.ts:32` | componente |
| `metric` · `metricGrid` | `metrics.ts:33` · `:56` | componentes |
| `createThemeController` | `theme.ts:33` | controlador reactivo |
| `toCsv` · `toXls` · `colLetter` | `export.ts:32` · `:43` · `:62` | funções puras de serialização |
| `easterSunday` · `easterPlus` · `nthWeekday` | `holidays.ts:21` · `:39` · `:43` | calendário (UTC) |
| `holidaysFor` · `holidayIndex` · `registerHolidays` | `holidays.ts:94` · `:101` · `:88` | motor de feriados |
| `setUiLabels` · `uiLabel` · `uiLabels` · `uiWeekdayNames` · `DEFAULT_UI_LABELS` | `labels.ts:426` · `:463` · `:431` · `:444` · `:275` | tradução do kit |
| `resolveSize` · `sizeClass` | `base.ts:17` · `:23` | helpers de densidade |
| 29 módulos re-exportados por `export *` | `index.ts:40-76` | `controls`, `feedback`, `nav`, `pickers`, `sparkline`, `export`, `tables`, `holidays`, `calendar`, `metrics`, `media`, `map`, `rating`, `gantt`, `planner`, `searchfilter`, `overlay`, `disclosure`, `kanban`, `icons`, `upload`, `taskpanel`, `command`, `tree`, `pagination`, `popover`, `numinputs`, `timepicker`, `desclist`, `layout`, `sheet`, `mobilenav`, `touch` |

## Ficheiros por papel

| Papel | Ficheiros (linhas) |
|---|---|
| Base e tema | `base.ts` (41) · `theme.ts` (48) |
| Fachada e componentes centrais | `index.ts` (457) |
| Tradução | `labels.ts` (476) |
| Dados e grelhas | `tables.ts` (238) · `export.ts` (230) · `virtual.ts` (99) · `pagination.ts` (176) · `searchfilter.ts` (170) · `desclist.ts` (49) · `metrics.ts` (58) · `sparkline.ts` (62) |
| Tempo | `pickers.ts` (437) · `calendar.ts` (163) · `timepicker.ts` (152) · `gantt.ts` (191) · `planner.ts` (126) · `holidays.ts` (105) |
| Sobreposições | `popover.ts` (258) · `overlay.ts` (241) · `feedback.ts` (198) · `command.ts` (183) · `disclosure.ts` (151) · `sheet.ts` (115) |
| Navegação | `nav.ts` (141) · `tree.ts` (140) · `mobilenav.ts` (129) · `layout.ts` (191) · `touch.ts` (278) |
| Controlos e widgets | `controls.ts` (333) · `numinputs.ts` (155) · `media.ts` (169) · `upload.ts` (135) · `kanban.ts` (136) · `taskpanel.ts` (111) · `rating.ts` (91) · `icons.ts` (90) · `map.ts` (80) |

## Pontos de entrada e artefactos

| Caminho | Papel |
|---|---|
| `packages/ui/src/index.ts` | entrada do pacote (`main: ./dist/index.js`) |
| `packages/ui/test/*.test.ts` | 37 ficheiros, corridos por `node --test` sobre `.ts` nativo |
| `cdn/dxjs.js` | bundle de ficheiro único que **inclui** o `ui` (core+dom+component+ui) 🟢 `README.md` |
| `examples/ui-gallery` | galeria viva do kit (`npm run gallery:serve`) |
| `docs/components.html` | uma página por componente, gerada pelo site de documentação |

## Rastreabilidade dos achados

| Achado | Caminho:linha |
|---|---|
| F1 — `searchTimer` sem `onCleanup` | `index.ts:280-287` |
| F2 — calendário pt-AO com 12 datas, 4 de Janeiro ausente | `holidays.ts:52-65` |
| F3 — `style="mso-number-format:General"` no `.xls` exportado | `export.ts:46-50` |
| F4 — leitura de célula e alinhamento duplicados | `index.ts:241-248` e `tables.ts:90-97` |
| F5 — contrato diferente entre `tableList` e `dataTable` | `tables.ts:226` e `index.ts:226` |
