# Sistema de design — dxjs

> Consolidado pelo agente **Design System** em 2026-12-14.
> Fontes: `packages/ui/ui.css` (2537 linhas, 87 tokens), `packages/charts/charts.css`,
> `packages/ui/src/` (37 ficheiros, 115 símbolos exportados) e as 48 capturas do Visor.
>
> Detalhe por categoria: [`color-palette.md`](color-palette.md) · [`typography.md`](typography.md) ·
> [`spacing.md`](spacing.md) · [`tokens.md`](tokens.md)

## O que este sistema é

**Um sistema de design de consola, servido como folha de estilo e conduzido por classes.** 🟢
Não há CSS-in-JS, não há Tailwind, não há tema em JavaScript. Há um ficheiro CSS com 87
variáveis, e componentes que **só alternam classes**.

Essa escolha não é estética — é a condição de segurança do produto. O cabeçalho do ficheiro
di-lo em duas linhas:

> «Served same-origin and linked as a stylesheet, so it satisfies a strict CSP
> (`style-src 'self'`): components only toggle CLASSES, never inline `<style>` or `style=""`
> attributes.»

**Verificado em execução, não aceite de palavra** 🟢: na aplicação `tarefas`, sob a CSP real do
seu servidor, `document.querySelectorAll('[style]')` devolveu **0** e um ouvinte de
`securitypolicyviolation` registou **zero** violações ao carregar a página, criar um registo e
marcar outro.

A única excepção é o CSSOM — dezassete variáveis geométricas escritas com `setProperty()`
(posição de barras de Gantt, deslocamento de gestos, profundidade de árvore). Está declarada,
é verificada pelo teste `TT-17`, e não usa o atributo `style`.

## As quatro decisões que moldam tudo

### 1. O tema escuro é uma troca de paleta 🟢

`:root[data-theme="dark"]` redefine valores; **nenhum componente conhece o tema**. Alterei o
atributo num browser e a galeria inteira mudou sem recarregar e sem repintar lógica.

Consequência: um tema novo são ~40 linhas de CSS, e **nenhuma alteração de código**.

### 2. A cor da marca não é a cor da acção 🟢

`--dx-primary` é tinta de alto contraste — preto no claro, branco no escuro. O azul
(`--dx-accent`) fica para ligações e para o anel de foco. O botão **Primary** da galeria é
branco sobre escuro, não azul.

### 3. O contraste é um portão, não uma intenção 🟢

`contrast.test.ts` lê o **próprio `ui.css`**, extrai os pares de texto e mede cada um contra o
mínimo WCAG AA. Um valor que baixe o contraste parte o teste
(ADR [0014](../adrs/0014-contraste-medido-por-teste.md)).

Vê-se nos comentários do ficheiro, que trazem os números: `--dx-mut` não é `gray-500` porque
`gray-500` dava **4,34:1**; é `#5b6b7f`, que dá **4,97:1** na página e **5,45:1** num painel. As
cores de estado são os tons 700 no claro e 600 no escuro porque «um tom não pode ser ao mesmo
tempo texto sobre a tinta clara e fundo sob texto branco».

**É a única dimensão do sistema com portão.** E é a única que já tinha falhado, no commit
`6fad4fb`. Isso diz como este sistema aprende: tokeniza e verifica onde doeu.

### 4. Movimento reduzido é tratado componente a componente 🟢

Seis blocos `prefers-reduced-motion: reduce`, não um que desligue tudo. O `.dx-spinner` passa a
1,6 s em vez de parar — um indicador de progresso parado seria pior que um lento.

## Inventário

| Categoria | Quantidade | Tokenizada | Com portão |
|---|---:|---|---|
| Cor | 46 tokens, 2 temas | ✅ | ✅ |
| Tipografia | 14 tokens | ✅ | ❌ |
| Espaçamento | 8 tokens (base 4px) | ✅ | ❌ |
| Raio | 4 tokens | ✅ | ❌ |
| Sombra | 4 tokens, 2 temas | ✅ | ❌ |
| Altura de controlo | 6 níveis | ✅ | ❌ |
| Pontos de corte | 6 valores | ❌ | ❌ |
| Transições | 7 padrões | ❌ | ❌ |
| `z-index` | 10 valores | ❌ | ❌ |
| **Componentes** | **115 símbolos exportados**, 37 ficheiros | — | ✅ 37 testes |

### Componentes, por família

**Controlos** — `button`, `buttonGroup`, `input`, `textarea`, `select`, `searchableSelect`,
`checkbox`, `radioGroup`, `switchToggle`, `slider`, `numberInput`, `tagsInput`, `starRating`,
`field`, `fileUpload`

**Sobreposições** — `modal`, `drawer`, `dropdown`, `popover`, `popconfirm`, `contextMenu`,
`tooltip`, `commandPalette`, `bottomSheet`, `actionSheet`, `createToaster`

**Navegação e estrutura** — `appShell`, `tabs`, `tabBar`, `segmented`, `breadcrumb`,
`pagination`, `stepper`, `tree`, `navPanel`, `splitter`, `grid`, `stack`, `space`, `divider`,
`card`, `accordion`

**Dados** — `dataTable`, `tableList`, `descriptionList`, `virtualList`, `searchFilter`,
`matchFacets`, `exportTable`, `exportMenu`, `toCsv`, `toXls`, `toXlsx`

**Métricas e estado** — `statCard`, `statGrid`, `metric`, `metricGrid`, `sparkline`, `meter`,
`progress`, `topProgress`, `badge`, `pill`, `alert`, `emptyState`, `skeleton`, `spinner`

**Tempo** — `calendar`, `datePicker`, `dateRangePicker`, `timePicker`, `pickerWheel`, `timer`,
`timeline`, `holidaysFor`, `holidayIndex`, `registerHolidays`, `easterSunday`, `nthWeekday`

**Planeamento** — `gantt`, `kanban`, `planner`, `project`, `taskPanel`

**Média e móvel** — `image`, `video`, `carousel`, `avatar`, `icon`, `worldMap`, `fab`,
`swipeActions`, `pullToRefresh`

**Infra-estrutura** — `createThemeController`, `setUiLabels`, `uiLabel`, `uiWeekdayNames`

## Os três buracos do sistema

Os três são a mesma forma: **uma dimensão que ninguém tokenizou e que nenhum teste vigia.**

### 🔴 Pontos de corte

Seis valores escritos à mão — 1100px, 860px, 760px, 560px, 480px e `30rem`. O último é o
penúltimo noutra unidade. Um componente novo escolhe o seu, e nada o alinha.

### 🔴 Transições

Sete padrões soltos: `.1s`, `.12s`, `.2s`, `.26s`, e duas curvas `cubic-bezier` diferentes.
Três durações para interacções da mesma família.

### 🔴 `z-index`

Dez valores — `0, 1, 2, 40, 50, 55, 58, 60, 70, 80`. Os degraus de 5 e de 3 entre 50 e 60
mostram valores inseridos à medida que apareceram sobreposições. Para saber o que fica por cima
do quê é preciso ler o ficheiro inteiro.

## Achados deste agente

| # | Achado | Gravidade |
|---|---|---|
| **F149** | **«md» por omissão (34px/13px) e `.dx-sz-md` (32px/12px) não são a mesma coisa**, apesar de dois comentários afirmarem que são. Medido num botão real. Pela API não se alcança (`sizeClass()` devolve `""` para `"md"`), mas o `ui.css` é contrato público e a console Delonix já escreve classes à mão | 🟡 |
| **F150** | **`--dx-tick-pct` é a única variável de execução sem fallback.** Se o `numinputs.ts` não correr — SSR antes da hidratação, erro a meio — o traço da escala não desenha. As outras dezasseis degradam-se | 🟡 |
| — | Sete tokens definidos e nunca usados; aliases legados (`--dx-ctl-h-sm: 30px`) que não batem com a escala actual (`.dx-sz-sm: 27px`) | 🟡 |

### Hipóteses levantadas e refutadas por medição 🟢

| Hipótese | Porque caiu |
|---|---|
| `cdn/dxjs.css` diverge do `ui.css` e serve a paleta que **falha** o WCAG AA | É **gerado** por `scripts/build.mjs:86` e está no `.gitignore`. A cópia obsoleta é artefacto local desta máquina, não do repositório |
| `--dx-dl-term-w` é um token referenciado e nunca definido | Tem fallback (`9.5rem`) e é **ponto de personalização** para quem consome o kit |
| 18 variáveis usadas e não definidas seriam tokens mortos | 17 são escritas por JS com `setProperty()`; estão declaradas e cobertas pelo teste `TT-17` |

## Para quem for reimplementar

1. **Começar pelo `ui.css`.** 87 tokens, dois temas, 2537 linhas. O resto do kit é classes.
2. **O contraste é teste, não revisão.** Copiar o `contrast.test.ts` antes de copiar as cores.
3. **Nunca escrever `style=""`.** É o contrato que sustenta a CSP estrita, e há um portão
   (`gate:no-eval`) e um teste (`TT-17`) a vigiá-lo.
4. **Tokenizar o que o dxjs não tokenizou** — pontos de corte, transições e `z-index` — se não
   quiser repetir os três buracos.
5. **Decidir o F149 antes de copiar a escala de controlos**: ou `.dx-sz-md` passa a 34px/13px,
   ou os comentários deixam de prometer que é o mesmo que a omissão.
