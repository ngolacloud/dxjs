# `ui` — `@dxjs/ui`

> **Unit:** módulo `ui` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

O kit de componentes da consola NgolaCloud/Seiva — **43 % do código do monorepo**. O
contrato que atravessa os 38 ficheiros está escrito no cabeçalho do `index.ts` e é
verificável em cada um: **os componentes só alternam classes CSS**; o aspecto vive no
`ui.css` servido. Daí decorre tudo o resto: nada de `style=` inline, nada de `eval`,
saída escapada pelos *sinks* do `@dxjs/dom`, teardown pela árvore de owners do `core`. 🟢

`packages/ui` · 38 ficheiros, 6 603 linhas de `src` · 37 ficheiros de teste · depende
de `core`, `dom`, `component` · usado por `k8s` e `logs` · tecto de **34816 B** gzip,
*tree-shakeable* (`sideEffects: false`). 🟢

**A excepção é deliberada e documentada:** o `virtualList` **escreve dimensões pelo
CSSOM** (`element.style.height = …`), porque uma CSP estrita restringe o **atributo**
`style` em HTML mas **não** a manipulação de estilo por JavaScript. É a peça mais
subtil do módulo: qualquer revisão que confunda as duas coisas parte o componente ou a
CSP. 🟢

## Responsabilidades

- Fornecer o kit de controlo, navegação, feedback, sobreposição, tempo e dados. 🟢
- Manter o contrato «só classes CSS», com a excepção documentada do `virtualList`. 🟢
- Resolver rótulos em três níveis, sem importar o `@dxjs/i18n`. 🟢
- Exportar dados (CSV, XLS, XLSX) sem dependências e sem injecção de fórmulas. 🟢
- Fornecer o calendário de feriados por *locale*. 🟢
- Virtualizar listas longas com matemática de janela testável sem layout. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R1 | **Anti-injecção de fórmulas em CSV (CWE-1236):** valor começado por `= + - @ TAB CR` é prefixado com apóstrofo antes das aspas RFC-4180, porque **aspas não impedem o Excel de avaliar `=…`** (achado H3) | 🟢 |
| R2 | **Busca com *debounce* de 150 ms** no `dataTable` (0 desliga). O `<input>` é **não-controlado**, logo o texto aparece já — só o signal `query` é adiado (achado M10) | 🟢 |
| R3 | **Calendário de feriados de Angola com 12 datas:** Ano Novo, Início da Luta Armada (4 Fev), Carnaval, Dia Internacional da Mulher, Libertação da África Austral (23 Mar), Sexta-feira Santa, Paz e Reconciliação (4 Abr), Dia do Trabalhador, Fundador da Nação (17 Set), Finados, Independência Nacional (11 Nov), Natal e da Família | 🟢 |
| R4 | **Resolução de *locale* dos feriados:** exacto → prefixo de língua → `"en"`; nada a casar devolve `[]` **sem erro** | 🟢 |
| R5 | **Índice de feriados sem duplicados:** só a primeira ocorrência de cada data é escrita | 🟢 |
| R6 | **Numérico implica alinhamento à direita**, salvo `align` explícito — em `dataTable` **e** em `tableList`, com a mesma função duplicada | 🟢 |
| R7 | **Selecção:** no `dataTable` a caixa do cabeçalho alterna **a página corrente**; no `tableList` alterna **todas** as linhas | 🟢 |
| R8 | **Tema:** `"system"` **remove** o atributo `data-theme` para a preferência do SO ganhar; `toggle()` trata `"system"` como início de claro→escuro | 🟢 |
| R9 | **Grelha da `descriptionList` degrada por largura:** 3 → 2 abaixo de 1100 px → 1 abaixo de 760 px; a decisão vive no CSS, o componente só põe `is-cols-N` | 🟢 |
| R10 | **`topbar` e `search` não são alternativas** no `appShell`: o `topbar` é desenhado **antes** da busca e, sozinho, ocupa o lugar dela (`c8b3c07`, PR #20) | 🟢 |
| R11 | **Rótulos em três níveis:** `labels` da chamada → registo (`setUiLabels`) → inglês. Uma função nua **é** o resolvedor; num objecto, a chave escrita por extenso ganha ao `resolve()` — **explícito vence genérico** | 🟢 |
| R12 | **Interpolação por substituição de `{name}`**, nunca por compilação: sem `eval`, sem `new Function`. A reaplicação do `replace` sobre a resposta de um resolvedor é **idempotente** | 🟢 |
| R13 | **Mudar de língua a meio da sessão não exige remontar:** o registo é um signal e os rótulos são lidos dentro de *thunks* | 🟢 |
| R14 | **Custo zero quando não se traduz:** o `labels.ts` **não** importa o `@dxjs/i18n`; a ponte é uma linha escrita pela aplicação | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | Todo o componente altera **só** classes CSS | Must | Nenhum `style=` inline em todo o `src`, salvo o CSSOM do `virtualList` |
| RF-02 | `virtualList` escreve dimensões pelo **CSSOM**, não por atributo | Must | Funciona sob `style-src 'self'` sem `unsafe-inline` |
| RF-03 | `visibleRange` é matemática pura, exportada e testável sem layout | Must | `count === 0 \|\| rowHeight <= 0` ⇒ `{start:0, end:0}`, sem divisão por zero |
| RF-04 | `easterSunday` em aritmética de inteiros, devolvido em **UTC** | Must | Meeus/Jones/Butcher; sem deriva de fuso |
| RF-05 | `easterPlus` dá as festas móveis: −47 Carnaval, −2 Sexta-feira Santa, +1 Segunda de Páscoa | Must | Coincide com o calendário oficial do ano testado |
| RF-06 | Escritor `.xlsx` sem dependências: OOXML mínimo **mas real** | Must | LibreOffice e Excel abrem como livro nativo |
| RF-07 | `zipStore` com CRC-32 IEEE correcto e *offsets* certos | Must | Zip **STORE**, sem compressão; tabela construída uma vez num IIFE |
| RF-08 | `colLetter`: 0→A, 25→Z, 26→AA | Must | Divisão sucessiva com ajuste `-1` |
| RF-09 | Pipeline do `dataTable`: filtrar → ordenar → paginar, em três `computed` encadeados | Must | Cada um lê **só** o anterior |
| RF-10 | A página é **fixada ao máximo a cada leitura** | Must | Encolher o conjunto filtrado nunca deixa a tabela numa página vazia |
| RF-11 | Prefixo de apóstrofo em valores de fórmula na exportação | Must | `=1+1` sai como `'=1+1` |
| RF-12 | `Size` aceita nome (`xs`…`xxl`) ou alias numérico 1–6, **fixado** fora do intervalo | Should | `sizeClass` devolve `""` para `md` |
| RF-13 | Rótulos resolvidos em três níveis, com explícito a vencer genérico | Should | Ver R11 |
| RF-14 | Mudança de língua sem remontar | Should | Cada binding que leu um rótulo re-deriva sozinho |
| RF-15 | Contraste WCAG AA medido a partir do próprio `ui.css` | Must | `packages/ui/test/contrast.test.ts` falha se um par descer abaixo do mínimo |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Só classes CSS; nada de `style=` inline nem `eval` | `index.ts:1-6` | 🟢 |
| Segurança | Anti-injecção de fórmulas na exportação (CWE-1236) | `export.ts:24-31` | 🟢 |
| Segurança | CSSOM em vez de atributo `style`, para a CSP estrita | `virtual.ts:1-6, 74-83` | 🟢 |
| Acessibilidade | Pares de contraste medidos por teste, tons 700 no tema claro | `packages/ui/test/contrast.test.ts` (`6fad4fb`) | 🟢 |
| Performance | *Debounce* de 150 ms sobre um filtro O(n·m) | `index.ts:216-219` | 🟢 |
| Performance | Virtualização: 100 000 linhas, uma mão-cheia de nós no DOM | `virtual.ts:32-49` | 🟢 |
| Performance | Tecto de **34816 B** gzip, *tree-shakeable* | `scripts/size.mjs:36` | 🟢 |
| Robustez | `resolveSize` fixa em vez de rebentar; `visibleRange` guarda a divisão | `base.ts:14-26`, `virtual.ts:43` | 🟢 |
| Internacionalização | Rótulos sem dependência do `@dxjs/i18n` | `labels.ts:21-24` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado uma célula de exportação com o valor "=1+1"
Quando se exporta para CSV
Então o ficheiro contém '=1+1 (prefixado com apóstrofo)

Dado uma tabela na página 5 com 50 linhas filtradas
Quando o filtro passa a devolver 12 linhas
Então a página é fixada ao máximo e a tabela nunca fica vazia

Dado uma rajada de dez teclas na busca do dataTable
Quando passam 150 ms após a última
Então o filtro corre UMA vez e o texto esteve sempre visível no input

Dado rowHeight = 0
Quando se calcula visibleRange
Então devolve {start: 0, end: 0} sem dividir por zero

Dado o ano de 2026 e o locale pt-AO
Quando se pedem os feriados
Então as 12 datas incluem 4 de Fevereiro, 23 de Março, 4 de Abril, 17 de Setembro e 11 de Novembro

Dado dois feriados na mesma data
Quando se constrói o holidayIndex
Então só a primeira ocorrência fica

Dado um locale sem provedor (ex.: fr-FR)
Quando se pedem os feriados
Então devolve [] sem erro

Dado tema "system"
Quando se aplica
Então o atributo data-theme é REMOVIDO e a preferência do sistema ganha

Dado um appShell com topbar E search
Quando é desenhado
Então ambos estão presentes, com o topbar primeiro (compareDocumentPosition)

Dado um ficheiro .xlsx gerado por exportXlsx
Quando é aberto no LibreOffice
Então abre como livro nativo, sem aviso de formato

# --- F148: medido num browser real, hoje falha ---
Dado um modal aberto por um botão que está FORA do modal
Quando o utilizador carrega em Escape
Então o modal fecha
# hoje: NÃO fecha — o foco continua no botão, fora da raiz que ouve o keydown

Dado um modal, um drawer ou uma commandPalette que acabou de abrir
Quando se lê document.activeElement
Então ele está DENTRO da raiz do overlay
# hoje: está fora, nos três

# --- F148: a forma da correcção, decidida pelo dono a 2026-12-14 ---
Dado um modal, um drawer ou uma commandPalette com pelo menos um elemento focável
Quando open passa a verdadeiro
Então document.activeElement é o PRIMEIRO focável do painel na ordem do documento
E não é o painel

Dado um modal sem nenhum elemento focável no painel
Quando open passa a verdadeiro
Então o foco vai para o próprio painel
E o painel tem tabindex igual a -1

Dado um overlay aberto e com o foco lá dentro
Quando o utilizador percorre o painel com Tab até ao fim e carrega em Tab outra vez
Então o foco volta ao primeiro focável do painel, sem sair dele

Dado um overlay que fecha, seja por Escape, por clique no fundo ou por onClose
Quando a transição termina
Então o foco está de volta no elemento que o abriu

## Achado F148 — o Escape não fecha os overlays <a id="f148"></a>

🔴 **Crítico.** Levantado pelo Visor em 2026-12-14, em Chromium 158, não por leitura de código.

Três componentes documentam no próprio comentário que fecham com Escape:

| Componente | Ficheiro | O que o comentário promete |
|---|---|---|
| `modal` | `feedback.ts:51-52` | «Esc + backdrop click call onClose» |
| `drawer` | `overlay.ts` | Escape e clique no fundo |
| `commandPalette` | `command.ts:39` | «Called on Escape, a backdrop click, or after a command runs» |

**Nenhum dos três fecha com Escape num browser.** Medição, com o estado lido do DOM:

| Passo | `hidden` | `activeElement` | dentro do overlay? |
|---|---|---|---|
| antes de abrir | `true` | `BODY` | — |
| modal aberto | `false` | `button.dx-btn.is-primary` («Open modal») | **não** |
| **Escape** | **`false`** | o mesmo botão | **não** |
| clique no fundo | `true` | `BODY` | — |
| reaberto, foco forçado em `.dx-modal-x` | `false` | `button.dx-modal-x` | **sim** |
| **Escape** | **`true`** ✅ | `BODY` | — |

A última linha isola a causa: **o handler está certo; o que falta é o foco entrar no overlay**.
O `@keydown` está na raiz do backdrop, que não é focável e não tem `tabindex`. O evento nasce no
`document.activeElement` — o botão que abriu, que está fora — e nunca sobe por essa raiz.

**Contraprova no mesmo repositório 🟢:** a `commandPalette` do `@dxjs/shell` **fecha com
Escape**, porque dá foco ao seu input ao abrir. Mesmo padrão de handler, resultado oposto.

**Porque é que os testes não viram.** Os seis testes de Escape do pacote disparam o evento
directamente na raiz:

```ts
key(root, "Escape");          // overlay.test.ts:89, command.test.ts:152, sheet.test.ts:59 …
```

Isso contorna exactamente o passo que falha. E o `modal` **nem esse teste tem**: a sua única
cobertura é `kit.test.ts:104`, «alert dismiss + modal hidden toggle», que verifica o atributo
`hidden` e o `aria-modal` e nada mais.

**Impacto.** Teclado e leitor de ecrã: um utilizador que abra um modal fica preso nele sem
rato. O foco também nunca é capturado nem devolvido — não há *focus trap* nem restauro.

**Prova visual:** [`screenshots/ui-estado-modal-aberto.png`](screenshots/ui-estado-modal-aberto.png) —
repare no anel de foco, ainda no botão «Open modal», por trás do fundo escurecido.

### Decisão do dono (2026-12-14) 🟢

Havia duas correcções possíveis e as duas fechavam o defeito. **A escolhida: ao abrir, o foco
vai para o primeiro elemento focável do painel.** A alternativa — dar `tabindex="-1"` ao painel
e focá-lo — fica descartada.

| | Escolhida | Descartada |
|---|---|---|
| Alvo do foco | primeiro focável do painel | o painel |
| Formulário num `drawer` | o cursor já está no 1.º campo | é preciso um Tab antes de escrever |
| `modal` só de leitura | o foco pousa no botão de fechar | nada é roubado a quem só quer ler |
| Leitor de ecrã | anuncia o controlo | anuncia o diálogo inteiro |

A escolha favorece o caso que mais aparece na consola: overlays com formulário dentro. O custo
aceite é que, num `modal` de leitura, o foco pousa num controlo em vez do diálogo.

**Ressalva que a decisão não cobria, e que a implementação tem de cobrir.** Um painel pode não
ter elemento focável nenhum — um `modal` só de texto, sem botão de fechar. Aí não há «primeiro
focável» e, sem saída, o defeito mantém-se exactamente como está hoje. Nesse caso, **e só
nesse**, o foco vai para o painel, que recebe `tabindex="-1"`. Não é a correcção descartada a
entrar pela janela: é o seu mecanismo usado como recurso quando a regra escolhida não tem onde
se aplicar.

Consequências: T-23 e os critérios acima; o teste que separa as duas correcções é o **TT-22**,
que passa com a escolhida e falha com a descartada.

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Contrato «só classes CSS» (RF-01) | **Must** | É o que mantém a CSP estrita em toda a consola |
| CSSOM no `virtualList` (RF-02) | **Must** | Única excepção; confundi-la parte o componente ou a CSP |
| Anti-injecção de fórmulas (RF-11) | **Must** | H3 da auditoria |
| Pipeline e fixação de página (RF-09, RF-10) | **Must** | O `dataTable` é o componente mais usado do kit |
| Contraste medido (RF-15) | **Must** | ADR 0014: a acessibilidade mede-se |
| Escritor `.xlsx` (RF-06…RF-08) | Should | Há a alternativa do CSV |
| Feriados (RF-04, RF-05) | Should | Domínio real, mas de um *locale* |
| Rótulos (RF-13, RF-14) | Should | O inglês por omissão funciona |
| `Size` numérico (RF-12) | Could | Conveniência de API |
| `style=` inline nos componentes | **Won't** | Proibido pelo contrato (RF-01) |
| Importar o `@dxjs/i18n` | **Won't** | Recusado: manteria três dependências em vez de quatro (R14) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts` (457) | `appShell`, `statCard`, `statGrid`, `card`, `pill`, `dataTable` + re-exportação de 29 módulos | 🟢 |
| `base.ts`, `theme.ts` | `Tone`, `Size`, `read`, `cx`, `nextId`, `sizeClass`, controlador de tema | 🟢 |
| `labels.ts` (476) | `setUiLabels`, `uiLabel`, `uiWeekdayNames` | 🟢 |
| `virtual.ts` | `virtualList`, `visibleRange` | 🟢 |
| `export.ts` | `exportCsv`, `exportXls`, `exportXlsx`, `zipStore`, `colLetter` | 🟢 |
| `holidays.ts` | `easterSunday`, `easterPlus`, `holidaysFor`, `holidayIndex`, `REGISTRY` | 🟢 |
| `tables.ts` | `tableList`, `listCell`, `listAlign` | 🟢 |
| restantes 30 ficheiros | controlos, navegação, sobreposições, tempo, widgets | 🟢 |
| `test/*` | 37 ficheiros, incluindo `contrast.test.ts` | 🟢 |

## Referências

`code-analysis.md` cap. 1 (R1–R14, F1–F5, A1–A5) · `flowcharts/ui*.md` (6 ficheiros) ·
[ADR 0014](../adrs/0014-contraste-medido-por-teste.md) ·
[ADR 0015](../adrs/0015-composicao-em-vez-de-exclusao-nas-fatias-do-appshell.md) ·
[ADR 0016](../adrs/0016-templates-aninhados-herdam-o-namespace-svg.md) · `ui/legacy-mapping.md` ·
[`screens.md`](screens.md) · [`inventory.md`](inventory.md) · [`flow.md`](flow.md) (Visor, 2026-12-14)
