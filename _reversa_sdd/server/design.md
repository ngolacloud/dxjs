# `server` — Design Técnico

> **Unit:** módulo `server` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

### Seis entradas, três estratégias 🟢

| Entrada | Devolve | Suspense | Ordem |
|---|---|---|---|
| `renderToString` | `string` | mostra o *fallback* | — |
| `renderToStringAsync` | `Promise<string>` | aguarda cada um | documento |
| `renderToChunks` | `AsyncGenerator<string>` | aguarda cada um | documento |
| `renderToStream` | `ReadableStream<Uint8Array>` | aguarda cada um | documento |
| `renderToChunksOOO` | `AsyncGenerator<string>` | resolve em paralelo | **chegada** |
| `renderToStreamOOO` | `ReadableStream<Uint8Array>` | resolve em paralelo | **chegada** |

`StreamOptions { timeout = 30000, concurrency = 8, signal? }` · `hydrate(view, host)` ·
`installStreamClient()`.

## Fluxo Principal

### A29 · Varrimento com estado de *raw text* (`render.ts:27-66`) 🟢

O `scanContexts` do servidor é mais rico que o do cliente: além de «atributo» e
«filho», reconhece **`rawtext`** — uma interpolação dentro de `<script>` ou `<style>`.

> A razão está escrita no código e é a melhor explicação de segurança do repositório:
> dentro de um elemento de texto cru **as entidades HTML não são descodificadas**, logo
> `escape()` nem impede uma fuga por `</script>` nem trava injecção de CSS/JS. Como
> **não existe escape genérico seguro de dados não confiáveis para dentro de CSS ou
> JS**, a interpolação é **recusada** — a mesma postura dos `on*` inline (M1) e das
> propriedades de HTML cru (M2).

A máquina segue o nome da etiqueta depois de `<` e só sai do modo `rawtext` com a
etiqueta de fecho correspondente, sem distinguir maiúsculas.

### A30 · Escrita de atributos por reescrita de cauda (`render.ts:127-163`) 🟢

O servidor não tem DOM: escreve texto. Quando chega uma interpolação em posição de
atributo, o `appendAttr` aplica `/([.@?]?[A-Za-z_][\w:-]*)=("?)$/` ao **fim** do que já
foi emitido, para descobrir que atributo está a ser preenchido, e reescreve essa cauda.

```mermaid
flowchart TD
  A["appendAttr(out, value)"] --> B{"a cauda casa nome=?"}
  B -- não --> C["devolve out intacto — valor DESCARTADO em silêncio (F21)"]
  B -- sim --> D{prefixo}
  D -- "@ ou ref" --> E["corta o atributo: eventos e refs são do cliente.<br/>Descartado ANTES de desembrulhar"]
  D -- "?" --> F["v verdadeiro → escreve o nome; falso → nada"]
  D -- "." --> G{isUnsafeProp?}
  G -- sim --> H["corta por inteiro (nem atributo inerte) — M2"]
  G -- não --> I["escreve nome=\"escape(v)\""]
  D -- "on* sem @" --> J["corta (M1)"]
  D -- normal --> K{"v é null/false?"}
  K -- sim --> L["omite o atributo"]
  K -- não --> M{"v === true?"}
  M -- sim --> N["atributo booleano, só o nome"]
  M -- não --> O["isUrlAttr → sanitizeUrl, depois escape (H1)"]
```

### A31 · Streaming em ordem, sem script de troca (`render.ts:317-337`) 🟢

O `streamView` acumula texto num buffer e **só descarrega em posições de filho** — os
únicos pontos de corte seguros: um atributo **edita o buffer ainda não emitido**
(`:332`), e só uma posição de filho descarrega (`:326-329`).

A garantia está escrita por extenso: «an attribute binding never crosses a chunk
boundary — the buffer is flushed only [at child positions]» (`:197-208`). **É esta
escolha que dispensa qualquer script inline de troca** e mantém o streaming em ordem
compatível com CSP estrita.

### A32 · `loadBounded` (`render.ts:238-267`) 🟢

```mermaid
flowchart TD
  A["loadBounded(load, o)"] --> B{"sem timeout e sem signal?"}
  B -- sim --> C["Promise.resolve().then(load) — caminho directo"]
  B -- não --> D{"signal já abortado?"}
  D -- sim --> E["rejeita SEM invocar load() ← senão daria unhandledRejection"]
  D -- não --> F["p = Promise.resolve().then(load)"]
  F --> G["timer = setTimeout(rejeitar, timeout 30 000 ms)"]
  G --> H["signal.addEventListener(abort, rejeitar)"]
  H --> I["settle: limpa o timer E remove o listener, SEMPRE"]
  I --> J["resolve ou rejeita"]
```

O `settle` garante que um `load()` que nunca resolve **não deixa nada vivo no event
loop** depois de o timeout disparar.

### A33 · Semântica `guarded`: degradar sem truncar (`render.ts:269-275`) 🟢

**A decisão mais fina do módulo.**

| Situação | Comportamento | Porquê |
|---|---|---|
| Suspense falha **com** `errorBoundary` acima | **re-lança** | a fronteira envolvente, que tem a subárvore em buffer, desenha o seu *fallback* de forma **atómica** |
| Suspense falha **sem** fronteira acima | mostra o **seu próprio** *fallback* no lugar | é a única maneira de o stream em ordem ainda emitir o resto do documento, em vez de o truncar no ponto da falha |

A fronteira de erro **acumula a subárvore em `parts[]`** antes de emitir, precisamente
para que um erro a meio produza só o *fallback* e nunca meio filho escrito —
«atomically, never a half-written child», diz o próprio tipo (`:288-298`, `:94-95`).

### A34 · Streaming fora de ordem, com piscina (`render.ts:433-473`) 🟢

```mermaid
flowchart TD
  A["oooChunks(view, o)"] --> B["1) renderTemplateCollecting: cada Suspense vira &lt;dxs-slot data-dxs=N&gt;fallback&lt;/dxs-slot&gt;"]
  B --> C["descarrega o shell INTEIRO já"]
  C --> D["waiting = fila de fronteiras · pool = Set de promessas"]
  D --> E["fill(): arranca até concurrency (8) em voo"]
  E --> F["await Promise.race(pool)"]
  F --> G["pool.delete(settled.ref)"]
  G --> H{resolveu?}
  H -- sim --> I["renderCollecting do conteúdo ← pode conter Suspense ANINHADO → volta a waiting"]
  I --> J["yield &lt;template data-dxs-content=N&gt;…&lt;/template&gt;"]
  H -- "não (timeout/erro/abort)" --> K["não emite nada: o slot fica com o fallback do shell"]
  J --> L["fill() outra vez"]
  K --> L
  L --> F
```

O truque do `ref` auto-referenciado (`let ref!: Promise<Settled>`, atribuído antes de o
corpo assíncrono correr) existe para poder **remover a própria promessa da piscina**
quando ela ganha a corrida (`:445-455`).

### A35 · Hidratação de grão fino (`hydrate.ts:108-250`) 🟢

```mermaid
flowchart TD
  A["hydrate(view, host)"] --> B["parts = planParts(view.strings)"]
  B --> C["collectComments(host)"]
  C --> D["para cada parte i"]
  D --> E{kind}
  E -- attr --> F["procura [data-dxh-i] (ou o próprio host)"]
  F --> G["remove o marcador e liga o binding"]
  E -- child --> H["procura os comentários dx:i e /dx:i"]
  H --> I{"achou os dois?"}
  I -- não --> J["não liga nada — seguro"]
  I -- sim --> K["attachChildRange(open, close, value)"]
  K --> L{"o valor é list()?"}
  L -- sim --> M["apaga o conteúdo do servidor UMA vez e reconcilia por chave"]
  L -- não --> N{"o valor é função?"}
  N -- não --> O["estático: mantém o HTML do servidor"]
  N -- sim --> P["primeira corrida: clearSsr() e materializa fresco (adopted = true); depois é reactivo"]
```

A nota de adopção é honesta e está no cabeçalho: filhos que produzem elementos **não
são adoptados no lugar**, são substituídos, porque o SSR emite os templates aninhados
**sem marcadores** e não há onde pendurar ligações de grão fino. Texto é
re-materializado com o mesmo conteúdo, logo **não há cintilação visível**
(`hydrate.ts:14-23`).

## Fluxos Alternativos

- **Cauda que não casa `nome=`:** o valor é **descartado em silêncio** (F21).
- **Atributo normal com `null`/`false`:** omitido; com `true`: só o nome.
- **`rawtext` no `planParts`:** mantido como posição de filho para alinhar índices; a hidratação não acha marcador e não liga nada (R70).
- **Fronteira OOO que falha:** nada é emitido; o slot fica com o *fallback* do shell (R68).
- **Suspense aninhado no conteúdo OOO:** volta para a fila `waiting`.

## Dependências

- **`@dxjs/core`** — signals e posse, para a hidratação ligar bindings reactivos. 🟢
- **`@dxjs/dom`** — a forma do `TemplateResult`, `escape` e `sanitizeUrl`. 🟢
- **Nenhuma API fora do padrão da Web.** 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Recusar `rawtext` em vez de escapar | `render.ts:21-26` (L1) | 🟢 |
| Decidir pelo **nome** do atributo antes de desembrulhar o valor | `render.ts:140-144` · ADR 0009 | 🟢 |
| Descarregar só em posição de filho, para dispensar script inline | `render.ts:197-208` | 🟢 |
| `settle` que limpa timer **e** *listener*, sempre | `render.ts:234-237` | 🟢 |
| `guarded`: re-lançar com fronteira, degradar sem | `render.ts:269-284` | 🟢 |
| Fronteira de erro em buffer, emissão atómica | `render.ts:288-298` | 🟢 |
| OOO com `<dxs-slot>` + `<template>` e cliente do consumidor | `render.ts:371-379` | 🟢 |
| Substituição gerida em vez de adopção, para templates aninhados | `hydrate.ts:14-23` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| buffer de saída | `streamView` | Acumula; editado por atributos; descarregado em posições de filho |
| `parts[]` | fronteira de erro | Subárvore acumulada; emitida atomicamente no fim |
| `waiting` / `pool` | `oooChunks` | Fila de fronteiras e conjunto de ≤ 8 promessas em voo |
| `timer` / *listener* | `loadBounded` | Criados por `load`; removidos **sempre** no `settle` |
| `adopted` | `hydrate`, por intervalo | Falso até à primeira materialização |
| comentários recolhidos | `hydrate` | `collectComments(host)` uma vez por hidratação |

## Observabilidade

Nenhuma própria. Uma fronteira que degrada **não regista nada** — 🟡 numa consola em
produção, uma secção que falha em silêncio é indistinguível de uma secção vazia. É um
candidato natural a melhoria (ponto de extensão: `StreamOptions`).

## Riscos e Lacunas

- 🔴 **F20 — O cliente de streaming apaga o `<template>` mesmo quando não encontra o slot.** `swapStreamTemplate` faz `tpl.remove()` fora de qualquer condição e devolve `false`; o `installStreamClient` **ignora o valor devolvido**. Se o slot ainda não estiver no documento — por exemplo porque a troca do pai falhou — o conteúdo é **perdido em silêncio**. Guardar o template para uma segunda tentativa, ou pelo menos registar, seria mais defensável. (`stream-client.ts:22-31, 55-66`)
- 🔴 **F21 — Interpolação parcial de atributo: o cliente lança, o servidor cala-se.** No `@dxjs/dom`, `class="a ${b}"` atira a mensagem de erro; no SSR o `appendAttr` não casa a cauda e **devolve `out` intacto**, descartando o valor sem aviso. O mesmo template produz **erro no cliente e HTML silenciosamente errado no servidor**. (`render.ts:129-131` vs `dom.ts:443-447`)
- 🔴 **F23 — `ref` nunca é religado na hidratação — e vira atributo no DOM.** O SSR corta o `ref` de propósito mas **emite na mesma o `data-dxh-i`**; o `attachAttr` só olha para `name[0]` (`@`, `.`, `?`) e **não tem ramo para `ref`**, logo cai no genérico e executa `el.setAttribute("ref", String(fn))`. Num componente renderizado no servidor, um `ref=${fn}` **nunca dispara** — e o elemento fica com a função serializada num atributo. **O mesmo template funciona em CSR puro e falha em silêncio depois do SSR.** (`hydrate.ts:55-91`, `render.ts:143, 173-175`)
- 🟡 **F22 — Hidratação de atributo não reconhecido tenta `setAttribute("")`**, que lança `InvalidCharacterError` **dentro de um efeito**. Encadeia-se com F21. (`render.ts:510-514`, `hydrate.ts:187-193`)
- 🟡 **F24 — Três varrimentos de contexto quase iguais** (`dom.ts`, `render.ts`, e a regex de cauda repetida no `planParts`): qualquer correcção de *parsing* tem de ser feita em dois sítios. Material para `/reversa-refactor`.
- 🟡 **F25 — `collectComments` percorre a subárvore inteira a cada hidratação** e depois faz `find` linear por índice: O(comentários × partes). Irrelevante numa página pequena, mede-se numa tabela grande.
