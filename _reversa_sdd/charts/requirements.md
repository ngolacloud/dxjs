# `charts` — `@dxjs/charts`

> **Unit:** módulo `charts` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «Unlike the core packages, @dxjs/charts carries a runtime dependency (chart.js) and is
> therefore **EXEMPT from the core size budgets** — a deliberate trade for a mature charting
> engine.» 🟢 `index.ts:9-11`

É o **único pacote dos 24 com uma dependência de execução de terceiros**. A escolha é
assumida por escrito e tem justificação técnica explícita: o Chart.js v4 não usa `eval` nem
`new Function` e desenha em píxeis de `<canvas>`, logo não precisa de estilos em linha para
o gráfico — **passa na mesma CSP estrita** (`script-src 'self'; style-src 'self'`) que o
resto do dxjs. 🟢 `index.ts:1-7`, `chart.ts:3-6`

`packages/charts` · 3 ficheiros de origem, 262 linhas · 1 ficheiro de teste (5 testes) ·
1 folha de estilo (`charts.css`) · depende de `@dxjs/core`, `@dxjs/dom`, `@dxjs/component` e
**`chart.js@^4.6.1`** · nenhum pacote o importa, mas o `examples/delonix-dx-console` e a
demonstração `e2e/csp/chart.app.ts` usam-no. 🟢

## Responsabilidades

- Mapear um `ChartSpec` para a configuração do Chart.js, **sem** importar o motor. 🟢
- Montar e manter uma instância viva, reagindo a sinais e destruindo-a na limpeza. 🟢
- Oferecer duas entradas com contratos diferentes: `mountChart` imperativo e `chart()`
  declarativo. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R170 | **Só 13 peças do Chart.js são registadas** (controladores Bar/Line/Pie/Doughnut, elementos Bar/Line/Point/Arc, escalas Category/Linear, Legend, Tooltip, Title), no carregamento do módulo, para o resto ser podado pelo *bundler* | 🟢 |
| R171 | **Duas camadas com contratos diferentes:** `mountChart` é imperativo e auto-suficiente (cria a sua própria raiz reactiva); `chart()` **exige** contexto de componente, porque depende do `onMount` | 🟢 |
| R172 | **O `spec` pode ser valor ou acessor** e é lido **dentro** do efeito: qualquer sinal lido ao construí-lo passa a disparar o remapeamento | 🟢 |
| R173 | **A instância é reutilizada:** da segunda passagem em diante só `data` e `options` são trocados, seguidos de `update()` | 🟢 |
| R174 | **A limpeza destrói o gráfico** (`chart?.destroy()`), e a raiz reactiva é devolvida como disposer | 🟢 |
| R175 | **`config.ts` é puro e não importa `chart.js` em execução** — só tipos. É o que o torna testável sem canvas | 🟢 |
| R176 | **Uma paleta vazia não conta como paleta:** `palette: []` cai no `DX_PALETTE` | 🟢 medido |
| R177 | **A cor é escolhida por índice e dá a volta** (`i % palette.length`), com `s.color` a vencer sempre | 🟢 |
| R178 | **A legenda aparece por omissão em circulares e em cartesianos com ≥2 séries**; uma série cartesiana única esconde-a («o título já a nomeia») | 🟢 |
| R179 | **`pie` e `doughnut` usam só a primeira série**, com uma cor por fatia e um intervalo branco de 2 px | 🟢 |
| R180 | **Escalas só existem no cartesiano**; no circular a chave `scales` nem é escrita | 🟢 |
| R181 | **`responsive: true` com `maintainAspectRatio: false`** — sem um invólucro com altura, o gráfico não tem tamanho próprio | 🟢 |
| R182 | **A paleta foi validada numa superfície clara**, com banda de luminosidade, piso de croma, separação para daltonismo (pior ΔE **16,2 > 12**) e contraste — tudo aprovado | 🟢 |
| R183 | **O pacote está isento dos orçamentos de tamanho do núcleo**, por decisão escrita | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `buildConfig(spec)` puro | Must | Testável em `node` sem canvas (R175) |
| RF-02 | Cartesiano (`bar`/`line`): um dataset por série | Must | `line`: `borderWidth 2`, `pointRadius 3/5`, `tension 0.25`, `fill false`; `bar`: `borderWidth 0`, `borderRadius 4`, `maxBarThickness 48` |
| RF-03 | Circular (`pie`/`doughnut`): **um só** dataset | Must | 🟡 as séries seguintes são **descartadas em silêncio** (F75) |
| RF-04 | Paleta com `s.color` a vencer | Must | 🟡 **dá a volta a partir da 7.ª série** (F74) |
| RF-05 | Legenda por omissão | Must | `!cartesiano \|\| ≥2 séries` (R178) |
| RF-06 | Escalas só no cartesiano | Must | `stacked` nas duas; `x.grid.display false`; `y.beginAtZero` ⇒ `true` |
| RF-07 | `animate === false` ⇒ `animation: false` | Should | Caso contrário `undefined` (omissão do Chart.js) |
| RF-08 | `mountChart(canvas, spec)` reactivo | Must | 1.ª passagem cria; seguintes trocam `data`/`options` e `update()` (R173) |
| RF-09 | `onCleanup` destrói a instância | Must | R174 |
| RF-10 | `chart(spec, opts)` com `data-dxc` | Should | 🟡 `document.querySelector` não atravessa *shadow root* (F77) |
| RF-11 | Registar só as 13 peças | Must | R170 |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Passa na CSP estrita, mesmo com dependência externa | `chart.ts:3-6` | 🟢 |
| Tamanho | Isento dos orçamentos, por decisão escrita | `index.ts:9-11` | 🟢 |
| Testabilidade | Mapeador puro, sem `chart.js` em execução | `config.ts:1-6` | 🟢 |
| Acessibilidade | Paleta validada (pior ΔE 16,2) — 🟡 **só em superfície clara** | `config.ts:8-12` (F76) | 🟢 |
| Correcção | 🟡 **`sideEffects: false` é falso** (há `Chart.register` de topo) | `package.json`, `chart.ts:38-52` (F73) | 🟢 medido |
| Correcção | 🟡 **Contador `seq` de módulo: ids divergem entre servidor e cliente** | `chart.ts:85`, `:94` (F78) | 🟡 **não medido** |
| Correcção | 🟡 **`options` é substituído por inteiro, não remendado** | `chart.ts:73-77` (F79) | 🟢 |
| UX | 🟡 **`series: []` num circular ⇒ dataset vazio, não estado vazio** | `config.ts:106-109` (F80) | 🟢 medido |

## Critérios de Aceitação

```gherkin
Dado um bar com duas séries
Quando se constrói a configuração
Então há dois datasets, com as cores 0 e 1 da paleta, borderRadius 4 e legenda ligada

Dado um line com uma só série
Quando se constrói a configuração
Então a legenda fica escondida, borderWidth 2 e fill false

Dado um doughnut
Quando se constrói a configuração
Então há um dataset, uma cor por fatia, intervalos brancos de 2 px e scales undefined

Dado stacked
Quando se constrói a configuração
Então x.stacked e y.stacked ficam ligados

Dado palette: []
Quando se escolhe a paleta
Então usa o DX_PALETTE

Dado sete séries
Quando se atribuem cores
Então 🟡 hoje a 1.ª e a 7.ª saem iguais, sem aviso (F74)

Dado um pie com duas séries
Quando se constrói
Então 🟡 hoje a segunda é descartada em silêncio (F75)

Dado um spec que lê um signal
Quando esse signal muda
Então a instância é reutilizada e update() é chamado

Dado que o componente é desmontado
Quando a limpeza corre
Então chart.destroy() é chamado

Dado chart() fora de contexto de mount
Quando se renderiza
Então devolve o canvas sem iniciar o Chart.js
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Mapeador puro (RF-01…RF-07) | **Must** | É o que está coberto por testes |
| Laço reactivo e limpeza (RF-08, RF-09) | **Must** | É a única parte com estado — e **não está coberta** |
| Registo mínimo (RF-11) | **Must** | É o que mantém o *bundle* contido |
| `chart()` declarativo (RF-10) | Should | Precisa de contexto de componente |
| Dobrar séries acima de 6 em «Other» | Could | O cabeçalho aconselha-o; nada o faz |
| Motor de gráficos próprio | **Won't** | A troca pelo Chart.js é decisão escrita |
| Orçamento de tamanho do núcleo | **Won't** | Isento por decisão (R183) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `config.ts` | `buildConfig`, `DX_PALETTE` | 🟢 4 testes |
| `chart.ts:38-52` | `Chart.register` (13 peças) | 🟢 |
| `chart.ts:55-82` | `mountChart`, efeito, `onCleanup` | 🔴 **sem testes** |
| `chart.ts:85-104` | `chart()`, `data-dxc`, `onMount` | 🟡 1 teste (caminho negativo) |
| `charts.css` | `.dx-chart-wrap` | 🟢 |

**Não coberto:** o laço reactivo (construção, actualização, `destroy`), a volta da paleta
(F74), o descarte de séries (F75), o `onMount` com canvas encontrado, SSR/hidratação (F78),
e tudo o que precise de um canvas real. 🟢

## Referências

`code-analysis.md` cap. 14 (R170–R183, F73–F80, A72–A74) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) · `DESIGN.md` §1 ·
[ADR 0005](../adrs/0005-orcamento-de-tamanho-como-portao.md) · `charts/legacy-mapping.md`
