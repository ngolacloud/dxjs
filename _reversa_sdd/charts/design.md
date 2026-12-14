# `charts` — Design Técnico

> **Unit:** módulo `charts` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel | Contrato |
|---|---|---|
| `buildConfig(spec)` | `ChartSpec` → `ChartConfiguration` | Puro; só tipos do `chart.js` |
| `mountChart(canvas, spec)` | Monta e mantém a instância | Imperativo, **auto-suficiente** |
| `chart(spec, opts)` | `TemplateResult` com o `<canvas>` | **Exige** contexto de `mount()` |
| `DX_PALETTE` | 6 cores validadas | Superfície **clara** |

```mermaid
flowchart TD
  subgraph puro["config.ts — puro, sem chart.js em execução"]
    S["ChartSpec {kind, labels, series, options}"] --> B["buildConfig(spec)"]
    B --> C["ChartConfiguration do Chart.js"]
  end
  subgraph imp["chart.ts — as duas camadas"]
    M["mountChart(canvas, spec)"] --> R[createRoot]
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

A separação é o melhor deste pacote: `config.ts` importa **apenas tipos** do `chart.js`
(apagados na compilação), por isso o mapeamento inteiro é testável em `node` sem canvas — e
é exactamente isso que os 4 primeiros testes fazem. 🟢

## Fluxo Principal

### A72 · Do `ChartSpec` à configuração do Chart.js 🟢

| Decisão | Regra medida |
|---|---|
| paleta | `opts.palette` só vence se tiver comprimento; caso contrário `DX_PALETTE` (6 cores) |
| cor da série *i* | `s.color ?? palette[i % palette.length]` — **dá a volta** |
| legenda por omissão | `!cartesiano \|\| ≥2 séries` |
| cartesiano (`bar`/`line`) | um dataset por série; `line`: `borderWidth 2`, `pointRadius 3/5`, `tension 0.25`, `fill false`; `bar`: `borderWidth 0`, `borderRadius 4`, `maxBarThickness 48` |
| circular (`pie`/`doughnut`) | **um só** dataset, vindo de `series[0]`; uma cor por fatia; `borderColor "#ffffff"`, `borderWidth 2` |
| escalas | só cartesiano: `x.stacked`/`y.stacked` do `opts.stacked`, `x.grid.display false`, `y.beginAtZero` por omissão `true` |
| enquadramento | `responsive: true` + `maintainAspectRatio: false` — o tamanho vem do `.dx-chart-wrap` |
| animação | `animate === false` → `animation: false`; caso contrário `undefined` |

### A73 · O laço reactivo do `mountChart` (`chart.ts:66-82`) 🟢

O `effect` lê o `spec` (valor ou acessor) e **remapeia a configuração inteira** a cada
mudança. Na primeira passagem constrói a instância; nas seguintes troca `data` e `options`
no lugar e chama `update()`, mantendo a instância — é isso que dá a transição animada em vez
de um gráfico a piscar. O `onCleanup` destrói a instância.

### A74 · A ligação do `chart()` ao seu canvas (`chart.ts:93-104`) 🟢

`chart()` não tem acesso ao elemento: devolve um `TemplateResult` e marca o canvas com
`data-dxc="dxcN"`, onde `N` vem de um **contador de módulo**. No `onMount`, procura esse
canvas e entrega-o ao `mountChart`. Se não o encontrar, **desiste em silêncio** — é o
caminho que o 5.º teste exercita.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| `palette: []` | Cai no `DX_PALETTE` (R176) |
| Mais de 6 séries | 🟡 as cores dão a volta, sem aviso (F74) |
| `pie` com N séries | 🟡 só a primeira sobrevive (F75) |
| `series: []` num circular | 🟡 dataset vazio, não estado vazio (F80) |
| Canvas não encontrado | Desiste sem erro e **sem registo** (F77) |
| Circular | `scales` nem é escrita (R180) |

## Dependências

`@dxjs/core` (efeitos, raiz), `@dxjs/dom` (`html`), `@dxjs/component` (`onMount`) e
**`chart.js@^4.6.1`** — a única dependência de execução de terceiros em todo o monorepo. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Trocar tamanho por um motor maduro, por escrito | `index.ts:9-11` | 🟢 |
| Registar só 13 peças, para o resto ser podado | `chart.ts:38-52` | 🟢 |
| Mapeador puro, sem o motor em execução | `config.ts:1-6` | 🟢 |
| Reutilizar a instância em vez de recriar | `chart.ts:72-78` | 🟢 |
| Tamanho pelo invólucro CSS, não pelo canvas | `config.ts:119-120` | 🟢 |
| Legenda escondida numa série única | `config.ts:30-32` | 🟢 |
| Paleta validada com um verificador, e o resultado escrito | `config.ts:8-12` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| instância do `Chart` | *closure* do `mountChart` | Criada na 1.ª passagem, actualizada depois, destruída na limpeza |
| `seq` | **módulo** | 🟡 contado em separado no servidor e no cliente (F78) |
| registo das 13 peças | **módulo** | Uma vez, no carregamento |

## Observabilidade

Nenhuma própria — e é parte do problema: os dois caminhos de falha (`chart()` sem canvas, e
a divergência de ids em SSR) **desistem sem uma única pista na consola**. 🟡

## Riscos e Lacunas

- 🟡 **F73 — O `package.json` declara `"sideEffects": false` enquanto `chart.ts` tem um
  `Chart.register(...)` de topo.** A declaração diz ao *bundler* que nenhum módulo do pacote
  tem efeito ao ser carregado; a registação é precisamente isso. **Medido:** o `build` do
  próprio repo mantém a chamada no `dist/index.js` (2013 bytes, `chart.js` fica externo), por
  isso **nada está partido hoje** — e como o `register` vive no mesmo módulo que
  `chart`/`mountChart`, um *bundler* só o deita fora quando ambos já não são usados. Fica
  registado porque é o tipo de afirmação em que um *bundler* futuro tem o direito de
  acreditar, e o sintoma seria «controller not registered» em produção, longe da causa.
- 🟡 **F74 — A paleta dá a volta a partir da 7.ª série, sem aviso.** **Medido:** com 7
  séries, a 1.ª e a 7.ª saem ambas `#2563eb`; com 8 fatias num `pie`, a 7.ª e a 8.ª repetem
  a 1.ª e a 2.ª. O cabeçalho do próprio ficheiro diz o que devia acontecer — «a chart with
  >6 series should fold extras into "Other"» — mas isso é um conselho ao leitor, não código.
  Duas séries com a mesma cor num gráfico com legenda é uma **leitura errada dos dados**.
- 🟡 **F75 — Num `pie`/`doughnut`, todas as séries depois da primeira são descartadas em
  silêncio.** **Medido:** `series: [{label:"primeira",…},{label:"segunda",…}]` produz **1**
  dataset, com o rótulo e os dados da primeira. O tipo é `Series[]` para os quatro formatos;
  a restrição existe só num comentário. O gráfico desenha-se bem, com legenda e tudo, e
  falta-lhe metade dos dados: perda silenciosa e plausível.
- 🟡 **F76 — A cor do intervalo entre fatias é `#ffffff` fixo.** Num tema escuro, cada fatia
  fica com um anel branco de 2 px. O cabeçalho admite o âmbito: «Validated with the dataviz
  skill's checker (**light surface**)». O kit tem tema claro **e** escuro, e o único ponto
  que depende da superfície está escrito à mão em vez de vir de um *token*.
- 🟡 **F77 — O `chart()` procura o seu canvas no `document` inteiro.**
  `document.querySelector('canvas[data-dxc="…"]')` não atravessa um *shadow root* e não vê
  uma subárvore ainda destacada: nesses casos devolve `null` e o `if (!canvas) return`
  desiste **sem erro e sem registo**. Num kit que se vende como «componível», o *shadow DOM*
  não é um caso exótico.
- 🟡 **F78 — O contador `seq` é de módulo, logo o id do servidor e o do cliente são contados
  em separado.** Em SSR, o HTML sai com `data-dxc="dxcN"` do contador do servidor e o
  `onMount` do cliente procura o `dxcM` do seu próprio contador. 🟡 **INFERIDO — não
  medido:** o pacote não tem nenhum teste de SSR nem de hidratação, e a sonda exigiria montar
  `renderToString` com contexto de componente. Se os contadores divergirem (e divergem assim
  que o servidor serve mais do que um gráfico, ou mais do que um pedido), o resultado é o F77
  outra vez. **Merece uma medição antes de qualquer uso em SSR.**
- 🟡 **F79 — Cada mudança substitui o objecto `options` por inteiro**, não o remenda:
  qualquer opção que um *plugin* ou o utilizador tenham alterado na instância viva desaparece
  na primeira actualização reactiva. O modelo «troca cirúrgica» do dxjs é fino nos dados e
  **grosso nas opções**.
- 🟡 **F80 — `series: []` num circular produz um dataset vazio em vez de um estado vazio.**
  **Medido:** `{label:"", data:[], backgroundColor:[], borderColor:"#ffffff", borderWidth:2}`
  — um canvas em branco dentro de um invólucro com altura, sem distinguir «a carregar» de
  «não há dados».
