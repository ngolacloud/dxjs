# `devtools` — Design Técnico

> **Unit:** módulo `devtools` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createDevtools()` | `{nodes, live, clear, stop}` |
| `devtoolsPanel(dev)` | `TemplateResult` com a tabela e os filtros |
| `renderPanel(dev, host)` | Monta o painel **sem auto-observação** |

```mermaid
flowchart TD
  A["createDevtools()"] --> B["Map&lt;id, DevtoolsNode&gt; + signal([])<br/>criados ANTES do setInspector<br/>→ não se instrumentam a si próprios"]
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

## Fluxo Principal

### A87 · Captura e publicação (`index.ts:44-74`) 🟢

Cada um dos quatro eventos do inspector muta o objecto do nó **no sítio** e chama
`publish()`, que **reconstrói o array inteiro** a partir do `Map`. O sinal do instantâneo
troca de identidade a cada evento; os objectos dos nós, não.

### A88 · O painel, em dxjs (`index.ts:96-155`) 🟢

Dois sinais locais (`kind`, `hideDisposed`), uma função `rows()` que filtra por tipo e por
descartado, *chips* com classe activa calculada, e uma tabela cujo `<tbody>` é uma ligação
de filho que remapeia as linhas todas. Os valores passam por `formatValue`: `JSON.stringify`
com corte aos 48 caracteres, `—` para `undefined` e `String(v)` quando o `stringify` falha
(circular, `BigInt`).

### A89 · A montagem sem auto-observação (`index.ts:162-164`) 🟢

`renderPanel` embrulha **a construção e a renderização** em `withoutInspector`, para os
sinais próprios do painel e os efeitos do renderer ficarem fora da captura.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Nó descartado | Fica na lista com `disposed: true` (R225) |
| Valor circular ou `BigInt` | `String(v)`, sem lançar (R227) |
| `undefined` | `—` |
| Depois do `stop()` | Nada é capturado — 🟡 **nem pelo outro inspector** (F108) |
| Painel montado com `render(devtoolsPanel(dev), host)` | Correcto |
| Painel montado com `render(() => devtoolsPanel(dev), host)` | 🔴 **rende o código-fonte como texto** (F107) |

## Dependências

`@dxjs/core` (`setInspector`, `withoutInspector`, sinais) e `@dxjs/dom` (`html`, `render`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Custo zero no núcleo quando não há inspector | `index.ts:7-8` | 🟢 |
| Mapa e sinal criados antes do `setInspector` | `index.ts:40-43` | 🟢 |
| O painel escrito no próprio dxjs | `index.ts:108-155` | 🟢 |
| Descartados ficam na lista, e o filtro é do `live()` | `index.ts:70`, `:78` | 🟢 |
| Corte dos valores aos 48 caracteres | `index.ts:96-105` | 🟢 |
| `withoutInspector` à volta da construção **e** da renderização | `index.ts:162-164` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `map` | por instância | Só cresce; 🟡 nunca liberta (F110) |
| `snap` | por instância | Novo array a cada evento (F106) |
| `kind` / `hideDisposed` | painel | Sinais locais, fora da captura |
| inspector | **global no `@dxjs/core`** | 🟡 *slot* único (F108) |

## Observabilidade

É a própria ferramenta de observabilidade do kit — e não tem observabilidade sobre si
mesma: nem avisa que outro inspector a substituiu, nem que está a publicar em O(n²). 🟡

## Riscos e Lacunas

- 🔴 **F106 — Cada evento do grafo reconstrói o array inteiro: o inspector é quadrático.**
  `publish()` faz `snap.set([...map.values()])` nas quatro rotas. **Medido** (criação + uma
  escrita por sinal, **sem painel montado**): `n=1000` ⇒ 5 ms com devtools contra 0,5 ms sem
  (**10×**); `n=2000` ⇒ 24 ms (**43×**); `n=4000` ⇒ 60 ms (**71×**); `n=8000` ⇒ **261 ms**
  (**273×**). Oito vezes mais nós custam **52 vezes** mais tempo — a forma é inequivocamente
  O(n²). É «dev-only», mas é justamente numa aplicação grande que se liga um inspector, e é lá
  que ele a torna inutilizável. O remédio é conhecido e barato: publicar por lote num
  microtask, ou expor o `Map` e um contador de versão em vez de um array novo.
- 🔴 **F107 — O comentário público do `devtoolsPanel` documenta uma chamada que não rende
  painel nenhum.** Diz «Mount it anywhere with `render(() => devtoolsPanel(dev), host)`», mas
  o `render` aceita `TemplateResult | ElementResult` — uma **função** cai no ramo do texto do
  `renderOne`. **Medido:** o host fica com `() => devtoolsPanel(d1)`, o código-fonte da
  função, como texto escapado. Quem seguir o comentário vê uma linha de código no ecrã e não
  percebe porquê. A forma correcta está três linhas abaixo, no `renderPanel`, e é a única que
  também resolve a auto-observação.
- 🟡 **F108 — O inspector é global e de instância única, e o `stop()` de um desliga o
  outro.** **Medido:** com A e B criados por esta ordem, A só vê **o sinal interno de B** (o
  `setInspector` de B substituiu o de A no acto da criação) e B vê o nó alvo; depois de
  `a.stop()`, **B deixa de capturar**. Dois painéis abertos, ou uma biblioteca com o seu
  próprio inspector, dão um captador mudo sem nada que o indique.
- 🟡 **F109 — Refutação parcial de uma afirmação do próprio código.** O comentário do
  `renderPanel` diz que sem `withoutInspector` «the panel would observe itself **and loop**».
  **Medido: não faz ciclo** — `render(devtoolsPanel(dev), host)` renderizou sem pendurar.
  Observar-se, observa: ficaram **168** nós capturados, incluindo os 2 sinais próprios do
  painel. A intenção do embrulho está certa e deve ficar; a **justificação escrita** é que
  está meia errada. A consequência real não é um ciclo infinito, é um painel que mostra 168
  linhas do seu próprio renderer e afoga o grafo da aplicação.
- 🟡 **F110 — Nada sai do mapa, e cada nó segura o seu último valor.** Um nó descartado fica
  com `value` a apontar para o que lá estava; só o `clear()` manual liberta. O inspector passa
  a reter objectos — e, num kit de UI, **nós do DOM** — que a aplicação já libertou: é a
  própria ferramenta a inventar uma fuga de memória que não existe no produto.
- 🟡 **F111 — A tabela é reconstruída por inteiro a cada evento.** O `<tbody>` é
  `${() => rows().map((n) => html\`<tr>…\`)}` — uma ligação de filho **sem `list()` com
  chave**, num pacote cujo próprio kit tem `list()` exactamente para isto. Soma-se ao F106:
  com o painel montado, cada escrita de sinal da aplicação refaz todas as linhas do DOM. O
  `id` do nó é uma chave pronta a usar.
- 🟡 **F112 — Os botões dos filtros não declaram `type`.** Um `<button>` sem `type` é
  `submit`: montado dentro de um `<form>`, carregar num filtro submete o formulário. Pequeno,
  mas o painel anuncia-se como «mount it anywhere».
