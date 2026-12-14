# Dicionário de Dados — dxjs

> Gerado pelo **Arqueólogo** (Reversa 1.3.7). Nível: `detalhado`.
> Este projecto **não tem base de dados**: as "entidades" são as estruturas de dados públicas de cada pacote — o contrato que as aplicações consumidoras escrevem à mão.
> Escala: 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA
> Convenção: `Maybe<T>` = `T` ou `() => T` (acessor reactivo, lido por `read`). 🟢 `packages/ui/src/base.ts:29-32`

---

# Módulo `ui` — `@dxjs/ui`

## Tipos de base 🟢 `base.ts`

| Tipo | Valores | Omissão |
|---|---|---|
| `Tone` | `"pos"` · `"neg"` · `"warn"` · `"mut"` · `"info"` | `"mut"` onde aplicável |
| `SizeTier` | `"xs"` · `"sm"` · `"md"` · `"lg"` · `"xl"` · `"xxl"` | `"md"` |
| `Size` | `SizeTier` ou o alias numérico `1`–`6` (1≡xs, 3≡md, 6≡xxl) | `"md"` |
| `Theme` | `"light"` · `"dark"` · `"system"` | `"system"` 🟢 `theme.ts:33` |
| `HolidayType` | `"public"` · `"bank"` · `"observance"` · `"special"` | — 🟢 `holidays.ts:7` |
| `ExportFormat` | `"csv"` · `"xls"` · `"xlsx"` | os três 🟢 `tables.ts:30` |
| `MethodKind` *(transport, citado por contexto)* | `"unary"` · `"serverStream"` | — 🟢 `transport/src/port.ts:10` |

## `NavItem` 🟢 `index.ts:79-83`

| Campo | Tipo | Obrigatório | Omissão | Nota |
|---|---|---|---|---|
| `label` | `string` | sim | — | também serve de chave na `list` do `appShell` |
| `active` | `boolean` | não | `false` | põe `is-active` e `aria-current="page"` |
| `onSelect` | `() => void` | não | — | ao disparar, fecha a gaveta móvel |

## `AppShellOptions` 🟢 `index.ts:84-101`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `brand` | `string` | sim | marca na barra lateral |
| `nav` | `Maybe<NavItem[]>` | sim | navegação da barra lateral |
| `user` | `{ name: string; initials: string }` | não | avatar e nome na barra de topo |
| `search` | `{ placeholder?: string; onInput?: (v: string) => void }` | não | campo de busca |
| `topbar` | `Maybe<TemplateResult>` | não | conteúdo extra à esquerda; desenhado **antes** da busca e, sozinho, ocupa o lugar dela (R10) |
| `content` | `Maybe<TemplateResult>` | sim | corpo da página |
| `labels` | `UiLabelOverrides` | não | ganha ao registo global |

## `StatCardOptions` 🟢 `index.ts:157-162` · `MetricOptions` 🟢 `metrics.ts:11-27`

| Campo | Tipo | `statCard` | `metric` | Nota |
|---|---|---|---|---|
| `label` | `string` | sim | sim | chave da `list` na grelha |
| `value` | `Maybe<string>` / `Maybe<string \| number>` | sim | sim | o `metric` aceita número |
| `delta` | `Maybe<string>` | não | não | ex. `"+12%"` |
| `tone` | `Tone` | não (`"mut"`) | não (`"mut"`) | no `metric` deriva a seta: `pos`→▲, `neg`→▼ |
| `trend` | `Maybe<number[]>` | — | não | desenha `sparkline` à direita |
| `icon` | `TemplateResult \| string` | — | não | glifo inicial |
| `hint` | `string` | — | não | sub-legenda |
| `onClick` | `() => void` | — | não | torna o mosaico um `<button>` |
| `size` | `Size` | — | não | via `sizeClass` |

## `Column<T>` (dataTable) 🟢 `index.ts:195-206` e `ListColumn<T>` (tableList) 🟢 `tables.ts:53-63`

| Campo | Tipo | Obrigatório | Omissão | Em qual |
|---|---|---|---|---|
| `key` | `string` | sim | — | ambos — chave da coluna e caminho no objecto |
| `label` | `string` | sim | — | ambos |
| `sortable` | `boolean` | não | `false` | ambos — liga clique, `aria-sort` e Enter/Espaço |
| `numeric` | `boolean` | não | `false` | ambos — ordena por subtracção e alinha à direita |
| `align` | `"left" \| "center" \| "right"` | não | `numeric ? "right" : —` | ambos |
| `value` | `(row: T) => string \| number` | não | `row[key] ?? ""` | ambos — é o valor de ordenação, filtro e exportação |
| `render` | `(row: T) => TemplateResult \| string` | não | `String(value)` | ambos — só afecta a apresentação |

## `DataTableOptions<T>` 🟢 `index.ts:207-240`

| Campo | Tipo | Obrigatório | Omissão | Nota |
|---|---|---|---|---|
| `columns` | `Column<T>[]` | sim | — | |
| `rows` | `Maybe<T[]>` | sim | — | |
| `rowKey` | `(row: T) => string \| number` | sim | — | identidade estável para a reconciliação com chave |
| `title` | `string` | não | — | |
| `search` | `boolean` | não | `false` | busca em **todas** as colunas |
| `debounce` | `number` (ms) | não | `150` | `0` filtra já (R2) |
| `pageSize` | `number` | não | `10` | |
| `exportable` | `boolean \| { filename?; formats? }` | não | `false` | exporta a vista filtrada+ordenada |
| `toolbar` | `TemplateResult` | não | — | |
| `selectable` | `boolean` | não | `false` | cabeçalho alterna **a página corrente** (R7) |
| `onSelectionChange` | `(keys: Array<string \| number>) => void` | não | — | |
| `onRow` | `(row: T) => void` | não | — | linha ganha `tabindex` e cursor |
| `loading` | `Maybe<boolean>` | não | `false` | linhas-esqueleto |
| `density` | `"compact" \| "comfortable"` | não | `"comfortable"` | |
| `striped` | `boolean` | não | `false` | |
| `stickyHeader` | `boolean` | não | `false` | |
| `labels` | `UiLabelOverrides` | não | — | |

`TableListOptions<T>` 🟢 `tables.ts:64-88` repete este contrato **sem** `search`, `debounce` e `pageSize`, e o cabeçalho da selecção alterna **todas** as linhas.

## `ExportColumn<T>` 🟢 `export.ts:7-12`

| Campo | Tipo | Obrigatório | Omissão |
|---|---|---|---|
| `key` | `string` | sim | — |
| `label` | `string` | sim | — |
| `value` | `(row: T) => string \| number` | não | `row[key] ?? ""` |

## `VirtualListOptions<T>` 🟢 `virtual.ts:15-25` · `VisibleRange` 🟢 `virtual.ts:27-30`

| Campo | Tipo | Obrigatório | Omissão | Nota |
|---|---|---|---|---|
| `rows` | `Maybe<T[]>` | sim | — | |
| `rowHeight` | `number` (px) | sim | — | **fixo** (v1); `<= 0` devolve janela vazia |
| `height` | `number` (px) | sim | — | altura do viewport |
| `key` | `(row: T, index: number) => string \| number` | sim | — | |
| `render` | `(row: T, index: number) => TemplateResult` | sim | — | |
| `overscan` | `number` | não | `4` | linhas extra acima e abaixo |
| `VisibleRange.start` | `number` | — | — | inclusivo |
| `VisibleRange.end` | `number` | — | — | **exclusivo** |

## `Holiday` 🟢 `holidays.ts:8-13`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `date` | `string` | sim | ISO `YYYY-MM-DD`, **sempre UTC** |
| `name` | `string` | sim | no idioma do provedor |
| `type` | `HolidayType` | sim | em `pt-AO` são as 12 `"public"` |

`HolidayProvider = (year: number) => Holiday[]`; o registo aceita qualquer locale por `registerHolidays`. 🟢 `holidays.ts:14`, `holidays.ts:88-90`

## `DescItem` / `DescriptionListOptions` 🟢 `desclist.ts:12-29`

| Campo | Tipo | Obrigatório | Omissão |
|---|---|---|---|
| `term` | `string` | sim | — |
| `value` | `Maybe<TemplateResult \| string>` | sim | — |
| `span` | `boolean` | não | `false` (ocupa todas as colunas) |
| `columns` | `1 \| 2 \| 3` | não | `1` |
| `layout` | `"stacked" \| "inline"` | não | `"inline"` |
| `bordered` | `boolean` | não | `false` |

## Rótulos 🟢 `labels.ts`

| Estrutura | Descrição |
|---|---|
| `UiLabels` | **86 chaves** de texto visível, todas com omissão em inglês em `DEFAULT_UI_LABELS` (objecto congelado) 🟢 `labels.ts:275` |
| `UiLabelKey` | `keyof UiLabels` |
| `UiLabelParams` | parâmetros de interpolação `{name}` |
| `UiLabelResolver` | `(key, params) => string` — uma função nua **é** o resolvedor |
| `UiDictionary` | objecto parcial de chaves, podendo trazer um `resolve()` |
| `UiLabelOverrides` | sobreposição por chamada; ganha ao registo |

Ordem de resolução: `overrides[key]` → registo (função, ou `src[key]`, ou `src.resolve(key)`) → `DEFAULT_UI_LABELS[key]`; em todos os caminhos passa por `interpolate`. 🟢 `labels.ts:463-478`

---

# Módulo `core` — `@dxjs/core`

## `Signal<T>` 🟢 `graph.ts:15-25`

| Membro | Assinatura | Nota |
|---|---|---|
| chamada sem argumentos | `(): T` | lê **e** cria dependência se houver `Listener` |
| chamada com argumento | `(next: T \| ((prev: T) => T)): T` | uma **função é tratada como actualizador** (R17) |
| `set` | `(next: T) => T` | nunca interpreta função como actualizador |
| `update` | `(fn: (prev: T) => T) => T` | deriva do anterior |
| `peek` | `() => T` | lê **sem** criar dependência |

## `SignalOptions<T>` 🟢 `graph.ts:28-33`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `equals` | `EqualsFn<T> \| false` | `Object.is` | `false` desliga a memoização: cada escrita notifica |
| `name` | `string` | — | só usado quando há inspector instalado |

## `Node` — a estrutura interna do grafo 🟢 `graph.ts:40-62` *(não exportada)*

| Campo | Tipo | Para quê |
|---|---|---|
| `value` | `unknown` | o valor actual |
| `fn` | `(() => unknown) \| null` | `null` ⇒ signal puro, nunca recomputa |
| `state` | `0 CLEAN \| 1 CHECK \| 2 DIRTY` | coloração da validação |
| `sources` | `Set<Node> \| null` | dependências (só computações) |
| `observers` | `Set<Node> \| null` | dependentes |
| `equals` | `EqualsFn<unknown>` | comparação de valor |
| `effect` | `boolean` | efeito (vai à fila) vs computed (recalcula a pedido) |
| `init` | `boolean` | o computed já produziu pelo menos um valor |
| `disposed` · `queued` | `boolean` | teardown e fila |
| `owned` · `cleanups` · `parent` · `errorHandlers` | árvore de donos | teardown determinístico e subida até à fronteira de erro |
| `ignored` | `boolean` | subárvore invisível ao inspector (herdado do dono) |
| `inspect` | `InspectNode \| null` | **null em produção** — o caminho quente é um `if` |

## `Context<T>` 🟢 `context.ts:11-14`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | `symbol` | `Symbol("dx-context")`, chave do `Map` de pilhas |
| `defaultValue` | `T` | devolvido quando nada foi fornecido |

Resolução: `inject` lê o topo da pilha desse `id` (o `provide` mais interno), ou o valor por omissão. As pilhas são `Map` de âmbito de módulo, **nunca** no `window`. 🟢 `context.ts:16-47`

## `DxInspector` / `InspectNode` 🟢 `graph.ts:64-80`

| Estrutura | Campos |
|---|---|
| `InspectNode` | `id: number` · `kind: "signal" \| "computed" \| "effect"` · `name?: string` |
| `DxInspector` | `onCreate?` · `onUpdate?` · `onRun?` · `onDispose?` |

---

# Módulo `dom` — `@dxjs/dom`

## `TemplateResult` 🟢 `dom.ts:23-27` · `ElementResult` 🟢 `dom.ts:49-54` · `ListResult<T>` 🟢 `dom.ts:314-319`

| Estrutura | Campos | Papel |
|---|---|---|
| `TemplateResult` | `_dx: true` · `strings: TemplateStringsArray` · `values: unknown[]` | descritor de `` html`…` ``; a identidade de `strings` é a chave da cache |
| `ElementResult` | `_dxel: true` · `type: string \| Fragment \| função` · `props: Record<string, unknown>` | descritor JSX (receita, não VDOM) |
| `ListResult<T>` | `_dxlist: true` · `items: (() => T[]) \| T[]` · `key: (item, i) => unknown` · `render: (item, i) => TemplateResult` | lista com chave |

## Prefixos de ligação no `html` 🟢 `dom.ts:139-193`

| Forma | Sink | Reactivo | Recusa |
|---|---|---|---|
| `attr=${}` | `setAttribute` (URL saneada) | sim | — |
| `.prop=${}` | propriedade | sim | `innerHTML`, `outerHTML`, `srcdoc` (M2) |
| `?attr=${}` | `toggleAttribute` | sim | — |
| `@event=${}` | `addEventListener` | não (liga uma vez) | — |
| `ref=${}` | chamada com o nó | **não** | — |
| `on*=${}` sem `@` | — | — | **recusado e removido** (M1) |

## Props especiais no caminho JSX 🟢 `dom.ts:215-251`

| Prop | Tratamento |
|---|---|
| `key` | consumido pela camada de lista |
| `ref` | chamado com o elemento |
| `onClick` / `on:click` | `addEventListener("click", …)` |
| `onclick` (minúsculo) | **ignorado** (M1) |
| `className` | reescrito para `class` |
| `style` como objecto | `style.setProperty(dashCase(k), …)` pelo CSSOM |
| `value` · `checked` · `selected` · `indeterminate` | ligados como **propriedade** viva |

## `AsyncSource<T>` / `AsyncInput<T>` 🟢 `async.ts:14-28`

| Campo | Tipo | Significado |
|---|---|---|
| `data` | `() => T \| undefined` | valor corrente |
| `error` | `() => unknown` | erro corrente |
| `pending` | `() => boolean` | **só** enquanto carrega o primeiro valor |

`AsyncInput` aceita, por detecção de forma (nunca `instanceof`): um `AsyncSource` pronto, ou um acessor chamável com `.error` e `.loading`/`.isLoading`. 🟢 `async.ts:30-60`

## Constantes de marcação 🟢 `dom.ts:17-21`

| Constante | Valor |
|---|---|
| `ATTR_MARKER` | `"__dxm_attr__"` |
| `CHILD_MARKER` | `"dxm"` (dentro de um comentário) |
| `Fragment` | `Symbol.for("dxjs.Fragment")` |

---

# Módulo `component` — `@dxjs/component`

## `Component<P>` 🟢 `index.ts:14`

`(props: P) => TemplateResult | ElementResult` — corre **uma vez**.

## `Route` 🟢 `router.ts:53-66`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `path` | `string` | sim | segmentos `:param` e `*` (nome `rest`) |
| `component` | `Component<RouteContext>` | não | síncrono |
| `load` | `() => Promise<{ default: Component<RouteContext> }>` | não | preguiçoso, para divisão de código |
| `loader` | `(ctx) => unknown \| Promise<unknown>` | não | **corre antes das guardas** (F12); resultado em `ctx.data()` |
| `guard` | `Guard` | não | `true` permite · `false` bloqueia · `string` redirecciona |
| `children` | `Route[]` | não | torna a rota um *layout* com `Outlet()` |

## `RouteContext` 🟢 `router.ts:42-48` · `MatchLevel` 🟢 `router.ts:74-80` · `Match` 🟢 `:81-84`

| Estrutura | Campos |
|---|---|
| `RouteContext` | `path: string` · `params: Record<string,string>` · `query: URLSearchParams` · `data: Accessor<unknown>` |
| `MatchLevel` | `route: Route` · `ctx: RouteContext` · `key: string` (identidade de remontagem **desse** nível) |
| `Match` | `route` · `ctx` — só a folha |

## `Router` 🟢 `router.ts:86-96`

| Membro | Assinatura | Nota |
|---|---|---|
| `current` | `Accessor<Match | null>` | folha corrente; `null` antes do primeiro resolve ou quando bloqueado |
| `matches` | `Accessor<MatchLevel[]>` | cadeia completa, raiz → folha |
| `navigate` | `(to: string, opts?: { replace?: boolean }) => void` | `pushState` ou `replaceState`, depois `resolve()` |
| `outlet` | `(host: Element) => () => void` | monta a cadeia; devolve disposer |
| `dispose` | `() => void` | retira o listener de `popstate` |

`RouterOptions.fallback`: caminho para onde ir quando nada casa ou uma guarda bloqueia. Sem ele, bloqueio ⇒ ecrã vazio (F14). 🟢 `router.ts:67-70`

## `DefineElementOptions` / `ElementProps` 🟢 `element.ts:13-22`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `attributes` | `string[]` | `[]` | observados e passados como props reactivas, em camelCase |
| `shadow` | `boolean \| ShadowRootInit` | `false` | por omissão monta no *light DOM* |
| `ElementProps` | `Record<string, Accessor<string \| null>>` | — | um acessor de string por atributo observado |

---

# Módulo `transport` — `@dxjs/transport`

## `MethodDescriptor<Req, Res>` 🟢 `port.ts:18-33`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `id` | `string` | sim | id estável e único, ex. `"accounts.create"` |
| `service` | `string` | sim | deriva do id pelo **último** ponto se omitido no construtor |
| `method` | `string` | sim | idem |
| `kind` | `"unary" \| "serverStream"` | sim | omissão `"unary"` |
| `wire` | `Readonly<Record<string, unknown>>` | não | pistas por protocolo, ex. `{ http: { method, path, query } }`. **A app nunca lê isto** |
| `idempotent` | `boolean` | não | permite repetição segura e chave de idempotência |
| `__req` / `__res` | âncoras de tipo | não | apagadas em tempo de execução; existem para inferência |

## `CallCtx` 🟢 `port.ts:36-49`

| Campo | Tipo | Para quê |
|---|---|---|
| `signal` | `AbortSignal` | cancelamento; o `resource` ata-o ao dono → aborta ao desmontar |
| `meta` | `Record<string, string>` | metadados neutros; cada adaptador traduz para a sua forma de fio |
| `auth` | `AuthToken` = `string \| (() => string \| null \| undefined)` | credencial a injectar |
| `traceId` | `string` | `traceparent` do W3C, para correlação |
| `idempotencyKey` | `string` | permite reenvio seguro de uma mutação |
| `timeoutMs` | `number` | tecto de tempo por chamada |

## `TransportCaps` 🟢 `port.ts:52-61` · `Transport` 🟢 `:64-68`

| Capacidade | Significado |
|---|---|
| `serverStream` | stream nativo servidor→cliente (gRPC-stream, SSE) |
| `bidi` | bidireccional (WebSocket, gRPC-bidi) |
| `binary` | carga binária (protobuf, in-process) vs só JSON/texto |
| `inProcess` | sem salto de rede |

| Método | Assinatura |
|---|---|
| `unary` | `<Req, Res>(m, req, ctx?) => Promise<Res>` |
| `serverStream` | `<Req, Res>(m, req, ctx?) => AsyncIterable<Res>` |
| `caps` | `TransportCaps` (só leitura) |

## `ResilienceOptions` 🟢 `retry.ts:6-19` *(base de `ClientOptions`, `RequestOptions` e `ResourceOptions`)*

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `timeout` | `number` (ms) | `0` (sem tecto) | aborta **a tentativa** |
| `retries` | `number` | `0` | tentativas extra depois da primeira |
| `backoff` | `number` (ms) | `0` | base da progressão `base * 2^(n-1)` |
| `idempotent` | `boolean` | varia: `resource` assume `true`; o cliente REST decide pelo método HTTP | `false` suprime a repetição mesmo com `retries > 0` |

## `ClientOptions` / `RequestOptions` / `Client` 🟢 `rest.ts:26-56`

| Campo | Onde | Nota |
|---|---|---|
| `baseUrl` | cliente | define a **origem de confiança** do bearer (H4) |
| `auth` | cliente | `() => string \| null \| undefined`; só no cabeçalho `Authorization` |
| `headers` | cliente | função chamada por pedido |
| `fetch` | cliente e pedido | injectável para testes |
| `signal` | pedido | cancelamento do chamador — **final** |
| `query` | pedido | `Record<string, string \| number \| boolean \| undefined>`; `undefined` é omitido |
| `idempotent` | pedido | força ou proíbe a repetição, contra a omissão do método |
| `HttpError` | erro | `status: number` · `body: unknown`; título lido de `body.title` (RFC 9457) ou `"HTTP <status>"` |

Métodos do `Client`: `request` · `get` · `post` · `put` · `patch` · `delete`.

## `Resource<T>` 🟢 `resource.ts:11-19`

| Membro | Tipo | Nota |
|---|---|---|
| chamada | `() => T \| undefined` | o valor |
| `loading` | `Accessor<boolean>` | verdadeiro durante a corrida |
| `error` | `Accessor<unknown>` | último erro |
| `refetch` | `() => void` | re-corre, abortando o anterior |
| `ResourceOptions.initial` | `T` | valor antes da primeira resposta |

## `LiveSignal<Res>` / `LiveOptions<Res>` 🟢 `live.ts:11-23`

| Membro | Tipo | Omissão |
|---|---|---|
| chamada | `() => Res \| undefined` | `opts.initial` |
| `error` | `Accessor<unknown>` | — |
| `stop` | `() => void` | também corre no dispose do dono |
| `pollMs` | `number` | `2000` (só sem stream nativo) |
| `ctx` | `CallCtx` | — |

## `LiveSourceConfig` / `TopicOptions<T>` / `LiveSource` 🟢 `sse.ts:34-63`

| Campo | Tipo | Omissão |
|---|---|---|
| `EventSource` | construtor injectável | global |
| `resumeParam` | `string` | `"lastEventId"` |
| `reconnectBackoff` | `number` (ms) | `1000` |
| `maxReconnectDelay` | `number` (ms) | `30000` |
| `maxReconnectAttempts` | `number` | `10` |
| `schedule` | `(fn, ms) => () => void` | `setTimeout` com cancelamento |
| `TopicOptions.initial` | `T` | obrigatório |
| `TopicOptions.parse` | `(raw: string) => unknown` | `JSON.parse` |
| `TopicOptions.fold` | `(prev: T, delta: unknown) => T` | sem dobra: cada evento substitui |

## `SseAdapterOptions` 🟢 `adapters.ts:89-112`

| Campo | Omissão | Nota |
|---|---|---|
| `reconnect` | `false` | sem isto, um erro de stream propaga ao consumidor |
| `retryMs` | `1000` | base do *backoff*; o `retry:` do servidor substitui-o, fixado |
| `minRetryMs` | `250` | piso de qualquer espera — mata o ciclo quente de um `retry: 0` |
| `maxRetryMs` | `30000` | tecto |
| `maxBufferBytes` | `1 048 576` | frame sem fronteira acima disto aborta o stream (M7); `0` desliga |

## `HttpWire` 🟢 `adapters.ts:26-33` · `WsAdapterOptions` 🟢 `ws.ts:17-30` · `EmbeddedOptions` 🟢 `adapters.ts:255-260`

| Estrutura | Campos |
|---|---|
| `HttpWire` | `method?: string` · `path?: string \| ((req) => string)` · `query?: boolean` |
| `WsAdapterOptions` | `url` (ws/wss) · `protocols?` · `WebSocket?` · `auth?` — enviada como **primeiro frame** `{type: "authorization", authorization: "Bearer …"}` (M9) |
| `EmbeddedOptions` | `invoke(m, req, ctx)` do hospedeiro · `caps?: Partial<TransportCaps>` |
| `InMemoryOptions` | `handlers: Record<string, Handler>` por `MethodDescriptor.id` · `caps?` |
| `TransportError` | `Error` com `code: string`; construído por `transportError(code, message)` |

---

# 6. Módulo `server` — `@dxjs/server`

## `RenderOptions` 🟢 `render.ts:68-71`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `hydratable` | `boolean` | `false` | emite `<!--dx:i-->…<!--/dx:i-->` e `data-dxh-i` para a hidratação de grão fino |

## `StreamOptions` 🟢 `render.ts:203-232`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `hydratable` | `boolean` | `false` | herdado de `RenderOptions` |
| `timeout` | `number` | `30000` ms | tecto por fronteira de Suspense; `0` desliga |
| `concurrency` | `number` | `8` | **só** no caminho fora de ordem; `0` ou negativo = sem limite |
| `signal` | `AbortSignal` | — | aborta todas as fronteiras pendentes |

Garantia declarada: uma fronteira que falhe **degrada para o seu *fallback*** — nunca pendura a resposta nem trunca o que já foi emitido (M11). 🟢 `render.ts:224-231`

## Marcadores de Suspense e de fronteira de erro 🟢 `render.ts:73-124`

| Estrutura | Campos | Criada por |
|---|---|---|
| `SuspenseResult` | `readonly _dxsuspense: true` · `fallback: unknown` · `load: () => unknown \| Promise<unknown>` | `suspense(fallback, load)` 🟢 `:82-89` |
| `ErrorBoundaryResult` | `readonly _dxerror: true` · `children: unknown` · `fallback: (err: unknown) => unknown` | `errorBoundary(children, fallback)` 🟢 `:96-103` |

O *fallback* do Suspense é **valor**; o da fronteira de erro é **sempre função** do erro — o tipo não admite outra coisa. O reconhecimento é por marca nominal (`_dxsuspense` / `_dxerror`), não por `instanceof`, para atravessar fronteiras de módulo. 🟢 `render.ts:90-92`, `:104-106`

## Protocolo do streaming fora de ordem 🟢 `render.ts:371-379`, `stream-client.ts:13-31`

| Elemento | Forma | Papel |
|---|---|---|
| Buraco no shell | `<dxs-slot data-dxs="N">…fallback…</dxs-slot>` | reserva o lugar, já com conteúdo visível |
| Conteúdo resolvido | `<template data-dxs-content="N">…</template>` | chega depois, em qualquer ordem |
| Troca | `slot.replaceChildren(tpl.content.cloneNode(true))` e `tpl.remove()` | `swapStreamTemplate(tpl: HTMLTemplateElement, root?)` → `boolean` |
| Passagem inicial | varre `template[data-dxs-content]` já presentes | `swapStreamSlots(root?)` → quantos trocou |
| Activação | `MutationObserver` sobre `document.documentElement`, `{childList, subtree}` | `installStreamClient(root?)` → devolve o `disconnect` |

Zero `eval`, zero script inline, zero `innerHTML` com dados: carrega sob `script-src 'self'`. 🟢 `stream-client.ts:1-11`

## `planParts` 🟢 `render.ts:498-520`

Devolve `Array<{ kind: "child" } | { kind: "attr"; name: string }>` — **não há campo `prefix`**: o prefixo faz parte do `name`, e quem o lê é o `attachAttr` por `name[0]`.

| Campo | Tipo | Nota |
|---|---|---|
| `kind` | `"attr" \| "child"` | `rawtext` é classificado **`child`** só para manter os índices alinhados |
| `name` | `string` | nome **com** prefixo (`.prop`, `@click`, `?disabled`); `""` quando a cauda não casa (ver F21/F22) |

## Superfície pública 🟢 `index.ts:1-20`

`renderToString` · `renderToStringAsync` · `renderToChunks` · `renderToStream` · `renderToChunksOOO` · `renderToStreamOOO` · `suspense` · `errorBoundary` · `hydrate` · `hydrateReplace` · `swapStreamTemplate` · `swapStreamSlots` · `installStreamClient` · tipos `RenderOptions` e `StreamOptions`.

---

# 7. Módulo `dev` — `@dxjs/dev`

## `DevServerOptions` 🟢 `server.ts:34-49`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `entry` | `string` | **obrigatório** | módulo de entrada (`.ts`/`.tsx`), carregado como `<script type=module>` |
| `root` | `string` | `dirname(entryAbs)` | raiz dos assets estáticos **e o único lugar vigiado pelo watcher** (F30); o `dxdev` usa `dirname(dirname(entry))` (F31) |
| `css` | `string[]` | `[]` | folhas relativas à `root`, ligadas no index e servidas por `/@app/` |
| `title` | `string` | `"dxjs dev"` | título do documento |
| `port` | `number` | `0` (efémera); o `dxdev` usa `5173` | — |
| `host` | `string` | `"127.0.0.1"` | é acrescentado à allowlist de `Host` |

## `DevServer` 🟢 `server.ts:51-60`

| Membro | Tipo | Nota |
|---|---|---|
| `listen()` | `Promise<number>` | arma o watcher e resolve com a porta ligada |
| `close()` | `Promise<void>` | desarma *debounce*, timers das esperas, watcher e servidor |
| `handler` | `FetchHandler` | o handler Web-fetch composto — é por aqui que os testes entram, sem abrir socket |
| `port` | `number` | válido depois do `listen` |

## `DEV_CSP` 🟢 `server.ts:30-32`

```
default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self';
img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
```

Vai em **todas** as respostas, erros incluídos. Sem `unsafe-eval`, sem `unsafe-inline`.

## Rotas 🟢 `server.ts:264-306`, `:322-355`

| Rota | Resposta | `cache-control` |
|---|---|---|
| `/` e `/index.html` | index gerado, com o `<script type=module>` do entry versionado | — |
| `/@dx/client.js` | o cliente de HMR, transpilado e **empacotado** (para os imports locais entrarem no mesmo ficheiro) | `no-store` |
| `/@dx/hmr?since=N` | long-poll: `200` com `{epoch, updates}`, ou `204` (janela fechada ou acima do tecto) | `no-store` |
| `/@fs<abs>?v=N` | módulo transpilado com o banner do `import.meta.hot`; `403` fora do repo ou de extensão errada; `500` genérico se a transformação falhar | `no-store` |
| `/@app/<rel>` | asset estático da `root`; `403` fora da raiz ou dotfile; `404` se não existir | — |
| Host fora da allowlist | `403`, antes de qualquer routing | — |

## Estado interno do servidor 🟢 `server.ts:118-161`

| Estrutura | Tipo | Papel |
|---|---|---|
| `versions` | `Map<string, number>` | versão por ficheiro absoluto; omissão `1` |
| `served` | `Set<string>` | ficheiros que fazem parte do grafo vivo; o watcher ignora tudo o resto |
| `epoch` | `number` | cursor monotónico, +1 por ficheiro alterado |
| `changeLog` | `Array<{epoch, path, version}>` | histórico limitado a 500 entradas; **não é consumido pelos polls** (F27) |
| `waiters` | `Waiter[]` | esperas em curso; `MAX_WAITERS = 256`, janela de `25 000 ms` |
| `pending` + `debounce` | `Set<string>` + timer | lote do watcher, `30 ms` |
| `DX_RESOLVE_SKIP` | `symbol` | marca o `build.resolve` aninhado para o plugin não recorrer infinitamente |

## `DxHot` — o contexto hot no browser 🟢 `client.ts:14-25`

| Membro | Tipo | Nota |
|---|---|---|
| `data` | `Record<string, unknown>` (leitura) | **sobrevive às re-importações** do mesmo id: é aqui que um componente guarda os seus signals |
| `accept(cb?)` | `(cb?: (mod: unknown) => void) => void` | marca o módulo como fronteira hot; sem callback é auto-aceite |
| `dispose(cb)` | `(cb: (data) => void) => void` | teardown corrido imediatamente antes da troca; só um por corrida |
| `invalidate()` | `() => void` | força `location.reload()` |

## Mensagens do protocolo de HMR 🟢 `client.ts:34-37`, `:103-106`

| Estrutura | Campos |
|---|---|
| `Update` | `path: string` (`/@fs<abs>`, sem `?v=`) · `version: number` |
| `PollMessage` | `epoch: number` · `updates: Update[]` |
| `Registration` (interna) | `data` · `accepted: boolean` · `cb` · `disposeCb` |

## Guardas puras 🟢 `hmr-guard.ts:9-24`

| Função | Aceita | Recusa |
|---|---|---|
| `isTrustedModuleUrl(path)` | string que começa por `/@fs/` ou `/@app/` | `://`, `//` inicial, `\`, `\0`, qualquer outro caminho, não-strings |
| `isValidVersion(version)` | número finito ≥ 0 | `-1`, `NaN`, `Infinity`, `"3"`, `null`, `undefined` |

## MIME servidos 🟢 `server.ts:75-84`

`.js`/`.mjs` → `text/javascript` · `.css` → `text/css` · `.html` → `text/html` · `.json` → `application/json` · `.svg` · `.png` · `.ico`. Extensão desconhecida → `application/octet-stream`.

## Configuração do esbuild por módulo 🟢 `server.ts:201-215`

`bundle: true` (só para o plugin ver os imports) · `write: false` · `format: "esm"` · `platform: "browser"` · `target: "es2021"` · `jsx: "automatic"` · `jsxImportSource: "@dxjs/jsx"` · `conditions: ["development", "browser"]` · `sourcemap: "inline"` · `logLevel: "silent"`.

## Superfície pública 🟢 `index.ts:1-8`

`createDevServer` · `DEV_CSP` · tipos `DevServer`, `DevServerOptions`, `DxHot`. O CLI `dxdev` entra por `bin/dxdev.mjs`.

---

# 8. Módulo `stream` — `@dxjs/stream`

## `StreamFeedOptions<T, K>` 🟢 `feed.ts:22-38`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `source` | `StreamSource<T> \| AsyncIterable<T>` | **obrigatório** | um `AsyncIterable` cru é embrulhado por `fromAsyncIterable` |
| `key` | `(item: T) => K` | — | **activa** a coalescência: upsert last-write-wins |
| `order` | `(a: T, b: T) => number` | ordem de inserção | só no modo com chave; `sort` estável |
| `window` | `number` | **sem limite** (F36) | anel: mantém os N mais recentes; evicções contam como `dropped` |
| `flush` | `FlushMode` | `"microtask"` | cadência do lote |
| `backpressure` | `Backpressure` | sem tecto | limita o buffer **pendente**, não o visível |
| `initial` | `T[]` | `[]` | semente, copiada com `slice()` |
| `paused` | `boolean` | `false` | arranca a acumular sem reflectir em `items()` |

## `Backpressure` 🟢 `feed.ts:20`

| Campo | Valores |
|---|---|
| `max` | `number` — tecto do buffer pendente |
| `policy` | `"drop-oldest"` · `"drop-newest"` · `"bounded"` — **`bounded` é alias de `drop-oldest`** (F37) |

## `StreamFeed<T>` 🟢 `feed.ts:40-52`

Estende `Accessor<T[]>`: o próprio feed é chamável e devolve `items()`.

| Membro | Tipo | Nota |
|---|---|---|
| `items` | `Accessor<T[]>` | o array visível; referência nova a cada flush |
| `size` | `Accessor<number>` | `items().length` |
| `lastBatch` | `Accessor<T[]>` | o que foi dobrado no flush mais recente; **não é reposto pelo `clear()`** (F41) |
| `dropped` | `Accessor<number>` | contrapressão **+** evicções da janela |
| `paused` | `Accessor<boolean>` | — |
| `pause()` / `resume()` | `() => void` | o `resume` faz flush imediato |
| `clear()` | `() => void` | esvazia visível e pendente; preserva `dropped` |
| `stop()` | `() => void` | idempotente; cancela o escalonador e faz unsubscribe |

## `FlushMode` e `Scheduler` 🟢 `schedule.ts:13-18`

| `FlushMode` | Comportamento |
|---|---|
| `"microtask"` | `queueMicrotask`; `cancel()` baixa a flag, logo um microtask já em fila torna-se no-op |
| `"raf"` | `requestAnimationFrame`; **sem relógio de frames degrada para microtask** |
| `number` | *debounce* de cauda: dispara `ms` depois do ÚLTIMO pedido da rajada |

`Scheduler` = `{ request(): void; cancel(): void }`, com `request()` idempotente enquanto houver flush pendente.

## `StreamSource<T>` e `StreamController` 🟢 `sources.ts:11-19`

| Estrutura | Forma |
|---|---|
| `StreamSource<T>` | `subscribe(sink: (item: T) => void, ctl: StreamController): () => void` — o retorno **tem** de parar a produção e libertar recursos |
| `StreamController` | `error(e: unknown): void` · `done(): void` |

## Opções dos adaptadores 🟢 `sources.ts:83-147`

| Estrutura | Campos |
|---|---|
| `WsSourceOptions<T>` | `WebSocket?` (injectável) · `protocols?` · `parse?` (omissão: JSON com recurso à string crua) · `open?` — enviado como JSON no `onopen` |
| `SseSourceOptions<T>` | `EventSource?` (injectável) · `event?` (omissão `"message"`) · `parse?` |

## `KafkaRecord<V>` 🟢 `kafka.ts:19-27`

| Campo | Tipo | Obrigatório |
|---|---|---|
| `topic` | `string` | sim |
| `partition` | `number` | sim |
| `offset` | `number` | sim |
| `key` | `string \| null` | sim |
| `value` | `V` | sim |
| `timestamp` | `number` | não |
| `headers` | `Record<string, string>` | não |

## `KafkaFeedOptions<V>` 🟢 `kafka.ts:36-41`

`source` · `window?` · `flush?` · `backpressure?`. O `kafkaFeed` fixa `key: (r) => r.key ?? \`${r.partition}:${r.offset}\`` (F35) e `order: (a, b) => a.offset - b.offset`.

**Contrato de gateway** 🟢 `kafka.ts:4-13`: o browser não fala o protocolo Kafka. Um gateway do lado do servidor consome o tópico e faz a ponte para SSE ou WebSocket, emitindo **um `KafkaRecord` JSON por mensagem**.

## Superfície pública 🟢 `index.ts:11-25`

`makeScheduler` · `fromAsyncIterable` · `fromEventTarget` · `fromWebSocket` · `fromEventSource` · `streamFeed` · `kafkaSource` · `kafkaFeed`, mais os tipos `FlushMode`, `Scheduler`, `StreamSource`, `StreamController`, `WsSourceOptions`, `SseSourceOptions`, `Backpressure`, `StreamFeedOptions`, `StreamFeed`, `KafkaRecord`, `KafkaFeedOptions`.

---

# 9. Módulo `edge` — `@dxjs/edge`

## Tipos do handler 🟢 `edge.ts:12-27`

| Tipo | Forma |
|---|---|
| `EdgeHandler` | `(req: Request) => Response \| Promise<Response>` |
| `FetchHandler` | `(request: Request) => Promise<Response>` |
| `Routes` | `Record<string, EdgeHandler>` — chave é o `URL.pathname` **exacto**, com barra inicial |
| `HtmlResponseOptions` | `status?: number` · `csp?: string` (emitido verbatim) · `headers?: HeadersInit` |

## Cabeçalhos que o `htmlResponse` escreve 🟢 `edge.ts:34-41`

| Cabeçalho | Valor | Sobreponível |
|---|---|---|
| `content-type` | `text/html; charset=utf-8` | não (é sempre reescrito) |
| `x-content-type-options` | `nosniff` | sim (guarda por `has()`) |
| `referrer-policy` | `strict-origin-when-cross-origin` | sim |
| `content-security-policy` | o `csp` dado | só existe se for passado (F47) |

## `HOST_RE` 🟢 `edge.ts:65`

```
/^(\[[0-9a-fA-F:]+\]|[a-zA-Z0-9._-]+)(:(\d{1,5}))?$/
```

Aceita nome de anfitrião (incluindo `_`, comum em redes de contentores) ou IPv6 entre parênteses rectos, com porta opcional. Recusa CRLF, espaços, caminho, *userinfo* e vazio. A porta é ainda verificada contra 65535 porque `new Request` lança acima disso.

## `GrpcChannelOptions` 🟢 `grpc.ts:15-31`

| Campo | Tipo | Omissão | Nota |
|---|---|---|---|
| `url` | `string` | **obrigatório** | autoridade HTTP/2, ex. `http://127.0.0.1:50051` |
| `fetchImpl` | `typeof http2.connect` | `node:http2` | costura de injecção para testes |
| `keepAlive` | `boolean` | `false` | reutiliza uma sessão multiplexada; **obriga a chamar `close()`** (L11) |

## `GrpcUnaryOptions` · `GrpcError` · `GrpcChannel` 🟢 `grpc.ts:33-54`

| Estrutura | Campos |
|---|---|
| `GrpcUnaryOptions` | `deadlineMs?: number` — prazo **só do lado do cliente** (F46) |
| `GrpcError` | `Error` com `code: number` (do trailer `grpc-status`) e `details: string` (de `grpc-message`); `name = "GrpcError"` |
| `GrpcChannel` | `unary(service, method, bytes, opts?): Promise<Uint8Array>` · `close?(): void` |

## Enquadramento gRPC 🟢 `grpc.ts:64-86`

| Posição | Conteúdo |
|---|---|
| byte 0 | flag de compressão; sempre `0` (identity) |
| bytes 1–4 | comprimento do payload, **big-endian** |
| bytes 5+ | o payload, bytes opacos |

Erros de enquadramento usam o código gRPC **13** (INTERNAL): `short gRPC frame (missing 5-byte prefix)` e `truncated gRPC message body`.

## Cabeçalhos da chamada unária 🟢 `grpc.ts:145-150`

`:method: POST` · `:path: /<service>/<method>` · `content-type: application/grpc+proto` · `te: trailers`.
**Não é enviado `grpc-timeout`** (F46).

## `GrpcCodec` e `GrpcNativeAdapterOptions` 🟢 `grpc-adapter.ts:19-29`

| Estrutura | Campos |
|---|---|
| `GrpcCodec` | `encode(method: MethodDescriptor, req: unknown): Uint8Array` · `decode(method, bytes): unknown` |
| `GrpcNativeAdapterOptions` | estende `GrpcChannelOptions` com `codec: GrpcCodec` e `channel?: GrpcChannel` (injectável) |
| `CAPS` do adaptador | `{serverStream: false, bidi: false, binary: true, inProcess: false}` |
| `wire.grpc` | `{service?: string, method?: string}` — sobrepõe os do descritor |

## Superfície pública 🟢 `index.ts:5-23`

`createEdgeHandler` · `htmlResponse` · `nodeListener` · `createGrpcChannel` · `grpcNativeAdapter`, mais os tipos `EdgeHandler`, `FetchHandler`, `Routes`, `HtmlResponseOptions`, `GrpcChannel`, `GrpcChannelOptions`, `GrpcUnaryOptions`, `GrpcError`, `GrpcCodec`, `GrpcNativeAdapterOptions`.

---

# 10. Módulo `canvas` — `@dxjs/canvas`

## Entidades do modelo 🟢 `model.ts:8-36`

| Estrutura | Campos |
|---|---|
| `PortKind` | `"in" \| "out"` |
| `Port` | `id: string` · `kind: PortKind` · `name?: string` |
| `GraphNode` | `id` · `x` · `y` · `width` · `height` · `label` · `ports: Port[]` · `data?: unknown` |
| `EndPoint` | `node: string` · `port: string` |
| `Edge` | `id: string` · `from: EndPoint` · `to: EndPoint` |
| `GraphState` | `nodes: GraphNode[]` · `edges: Edge[]` |

O `id` da aresta é **derivado**: `` `${from.node}:${from.port}->${to.node}:${to.port}` `` (F54).

## `Graph` 🟢 `model.ts:38-51`

| Membro | Assinatura | Nota |
|---|---|---|
| `nodes` / `edges` | `Accessor<…[]>` | leitura reactiva |
| `node(id)` | `=> GraphNode \| undefined` | busca linear; **lê o signal**, logo rastreia |
| `addNode(node)` | `=> void` | **lança** em id duplicado |
| `updateNode(id, patch)` | `patch: Partial<Omit<GraphNode,"id">>` | pode trocar `ports` sem limpar arestas (F50) |
| `moveNode(id, x, y)` | `=> void` | atalho de `updateNode` |
| `removeNode(id)` | `=> void` | remove também as arestas que lhe tocam; **dois `set` sem `batch`** (F49) |
| `connect(from, to)` | `=> Edge \| null` | `null` em auto-laço, porta inexistente, direcção errada ou duplicado |
| `disconnect(edgeId)` | `=> void` | — |
| `toJSON()` | `=> GraphState` | **cópia rasa** (F52) |
| `load(state)` | `=> void` | **sem validação** (F51); dois `set` sem `batch` |

## Geometria 🟢 `geometry.ts:6-20`, `:75-84`

| Estrutura | Campos |
|---|---|
| `Viewport` | `x`, `y` (deslocamento em **pixéis de ecrã**) · `zoom` |
| `Point` | `x` · `y` |
| `Rect` | `x` · `y` · `w` · `h` |
| `BezierPath` | `x1 y1` · `c1x c1y` · `c2x c2y` · `x2 y2` — tudo em **mundo** |

| Função | Fórmula |
|---|---|
| `screenToWorld(v, px, py)` | `((px − v.x) / v.zoom, (py − v.y) / v.zoom)` |
| `worldToScreen(v, wx, wy)` | `(wx × v.zoom + v.x, wy × v.zoom + v.y)` |
| `portPosition` | `y = node.y + ((i+1)/(n+1)) × height`; `x` = bordo esquerdo (`in`) ou direito (`out`) |
| `hitTestPort` | `(p.x−wx)² + (p.y−wy)² ≤ raio²`, raio em mundo, omissão **8** |
| `edgePath` | `dx = max(40, |b.x − a.x| × 0.5)`, pegas horizontais |
| `boundingBox` | `null` se não houver nós |

## Renderizador 🟢 `render.ts:8-49`

`Ctx2D` é o **subconjunto declarado** da API 2D: `canvas?`, `fillStyle`, `strokeStyle`, `lineWidth`, `font`, `clearRect`, `save`, `restore`, `translate`, `scale`, `beginPath`, `moveTo`, `bezierCurveTo`, `arc`, `rect`, `fill`, `stroke`, `fillText`.

| `Theme` | Omissão (`defaultTheme`) |
|---|---|
| `node` | `#1f2937` |
| `nodeBorder` | `#374151` |
| `text` | `#e5e7eb` |
| `edge` | `#60a5fa` |
| `port` | `#93c5fd` |

`DrawOptions`: `width?` · `height?` · `theme?`. As dimensões vêm de `ctx.canvas` e só depois das opções (omissão `0`).
Constantes desenhadas: aresta `lineWidth 2`, contorno do nó `lineWidth 1`, rótulo a `13px system-ui, sans-serif` em `(x+8, y+16)`, porta como arco de **raio 4**.

## Controlador 🟢 `interaction.ts:15-34`

| Estrutura | Campos / valores |
|---|---|
| `ControllerOptions` | `minZoom?` (0.2) · `maxZoom?` (4) · `portRadius?` (8) |
| `PendingConnection` | `from: EndPoint` · `cursor: Point` — **não é reactivo** (F48) |
| `Controller` | `pointerDown(px, py)` · `pointerMove` · `pointerUp` · `zoomAt(px, py, factor)` · `pending()` |
| `Mode` (interno) | `"idle" \| "drag" \| "pan" \| "connect"` |

## Superfície pública 🟢 `index.ts:4-23`

`createGraph` · `screenToWorld` · `worldToScreen` · `nodeBounds` · `hitTestNode` · `hitTestPort` · `portPosition` · `edgePath` · `boundingBox` · `draw` · `defaultTheme` · `createController`, mais os tipos `Graph`, `GraphNode`, `Port`, `PortKind`, `Edge`, `EndPoint`, `GraphState`, `Viewport`, `Point`, `Rect`, `BezierPath`, `Ctx2D`, `Theme`, `DrawOptions`, `Controller`, `ControllerOptions`, `PendingConnection`.

---

# 11. Módulo `shell` — `@dxjs/shell`

## Paleta de comandos 🟢 `index.ts:10-35`

| Estrutura | Campos |
|---|---|
| `Command` | `id: string` · `title: string` · `keywords?: string` (sinónimos, caminho) · `group?: string` · `run: () => void` |
| `FuzzyMatch` | `score: number` · `positions: number[]` — **índices no texto em minúsculas** (F56) |
| `CommandPalette` | `open` · `query` · `results` · `active` (acessores) · `show()` · `hide()` · `toggle()` · `setQuery(q)` · `moveSelection(delta)` · `runActive()` · `view()` |

O campo `group` existe no tipo e **não é usado em lado nenhum** da vista nem do ranking. 🟢 medido

### Pontuação da correspondência difusa 🟢 `index.ts:71-89`

| Componente | Valor |
|---|---|
| base, por carácter da consulta | `+1` |
| contíguo com o carácter anterior | `+3` |
| em fronteira de palavra (`␣ - / _ : .` ou início) | `+5` |
| salto desde o último acerto | `− min(3, salto × 0,5)` |
| a consulta inteira aparece contígua | `+10` |
| …e essa substring começa numa fronteira | `+10` |

Valores medidos para `"term"`: `Terminal` **41** · `Open Terminal` **38** · `Trace memory` **null**.

## Toasts 🟢 `index.ts:227-244`

| Estrutura | Campos |
|---|---|
| `ToastLevel` | `"info" \| "success" \| "warn" \| "error"` |
| `Toast` | `key: string` (chave de idempotência) · `level: ToastLevel` · `text: string` |
| `Toaster` | `toasts: Accessor<Toast[]>` · `notify(toast)` · `dismiss(key)` · `clear()` · `view()` |

## Topologia 🟢 `index.ts:286-299`

| Estrutura | Campos | Omissão |
|---|---|---|
| `TopologyService` | `id` · `label` | — |
| `TopologyLink` | `from` · `to` | — |
| `TopologyOptions` | `perColumn?` · `colGap?` · `rowGap?` | `4` · `220` · `110` |

Nós gerados: `160 × 64`, origem em `(40, 40)`, portas `{id: "in", kind: "in", name: "in"}` e `{id: "out", kind: "out", name: "out"}`.

## Classes de CSS que a vista emite 🟢 `index.ts:180-202`, `:265-274`

`dx-cmdk` · `dx-cmdk-input` · `dx-cmdk-list` · `dx-cmdk-item` · `is-active` · `dx-cmdk-hl` · `dx-toasts` · `dx-toast` · `is-<level>` · `dx-toast-text` · `dx-toast-x`.

Nenhum estilo é fornecido pelo pacote: as classes são o contrato com a folha de estilos da aplicação.

## Atributos de acessibilidade emitidos 🟢 `index.ts:180-199`, `:265-271`

| Elemento | Atributos |
|---|---|
| contentor da paleta | `role="dialog"` · `aria-label="Command palette"` · `?hidden` ligado a `!open()` |
| campo | `aria-label="Type a command"` · `autocomplete="off"` |
| lista | `role="listbox"` |
| item | `role="option"` · `aria-selected` |
| contentor dos toasts | `role="region"` · `aria-label="Notifications"` |
| toast | `role="status"` |
| botão de dispensa | `aria-label="Dismiss"` |

**Em falta** (F58): `role="combobox"`, `aria-controls` e `aria-activedescendant` no campo.

## Superfície pública 🟢 `index.ts`

`fuzzyMatch` · `fuzzyScore` · `createCommandPalette` · `createToaster` · `topologyGraph`, mais os tipos `Command`, `CommandPalette`, `FuzzyMatch`, `Toast`, `ToastLevel`, `Toaster`, `TopologyService`, `TopologyLink`, `TopologyOptions`.

---

# 12. Módulo `soap` — `@dxjs/soap`

## `SoapAdapterOptions` 🟢 `soap.ts:24-35`

| Campo | Tipo | Omissão |
|---|---|---|
| `endpoint` | `string` | **obrigatório** |
| `fetch` | `typeof fetch` | `globalThis.fetch` |
| `soapVersion` | `"1.1" \| "1.2"` | `"1.1"` |
| `targetNamespace` | `string` | nenhum (`xmlns` não é emitido) |
| `codec` | `SoapCodec` | `flatXmlCodec` |

## `SoapCodec` e `wire.soap` 🟢 `soap.ts:19-22`, `:37-43`

| Estrutura | Campos |
|---|---|
| `SoapCodec` | `decode(method: MethodDescriptor, xml: string): unknown` — recebe o **envelope inteiro** |
| `SoapWire` | `operation?: string` (omissão `m.method`) · `action?: string` (omissão `""`, **só usado na 1.1** — F64) |
| `CAPS` | `{serverStream: false, bidi: false, binary: false, inProcess: false}` |

## Espaços de nomes e cabeçalhos 🟢 `soap.ts:47-48`, `:180-184`

| Versão | `xmlns:soap` | `content-type` | `SOAPAction` |
|---|---|---|---|
| 1.1 | `http://schemas.xmlsoap.org/soap/envelope/` | `text/xml; charset=utf-8` | sim (`wire.action ?? ""`) |
| 1.2 | `http://www.w3.org/2003/05/soap-envelope` | `application/soap+xml` | **não** |

## Envelope emitido 🟢 `soap.ts:95-106`

```xml
<?xml version="1.0"?><soap:Envelope xmlns:soap="NS"><soap:Body><Operação xmlns="targetNamespace">
  <chave>valor escapado</chave>…
</Operação></soap:Body></soap:Envelope>
```

## Guardas 🟢 `soap.ts:50-76`

| Função | Contrato |
|---|---|
| `escapeXml(s)` | `&` → `&amp;` (**primeiro**), depois `<`, `>`, `"`, `'` |
| `isXmlName(s)` | `/^[A-Za-z_][\w.:-]*$/` — recusa `x><script`, `a xmlns=…`, `a/`, `""` |
| `assertXmlName` | lança `transportError("soap", …)` **antes** de qualquer envelope sair |
| `unescapeXml` | inverso, com `&amp;` em **último** |

## Detecção de falha 🟢 `soap.ts:108-121`

| Função | Expressão |
|---|---|
| `hasFault` | `/<(?:\w+:)?Fault[\s>]/i` sobre **todo o documento** (F65) |
| `extractFault` | `<faultstring>` (1.1), senão `<Text>` (1.2), senão `undefined` |

## `WsdlOptions` e o que o leitor produz 🟢 `wsdl.ts:10-13`, `:66-85`

| Campo | Omissão |
|---|---|
| `service` | `"soap"` (só usado se não houver `portType` nem `service` no documento) |

Cada operação vira `method({id: nome, service, method: nome, wire: {soap: {operation, action?}}, idempotent: false})`. O `action` só aparece se tiver sido encontrado no *binding*.

## Superfície pública 🟢 `index.ts`

`soapAdapter` · `flatXmlCodec` · `escapeXml` · `isXmlName` · `wsdlOperations`, mais os tipos `SoapCodec`, `SoapAdapterOptions`, `WsdlOptions`.

---

# 13. Módulo `openapi` — `@dxjs/openapi`

## `OpenApiDocument` e `Operation` 🟢 `openapi.ts:9-20`

| Estrutura | Campos lidos |
|---|---|
| `OpenApiDocument` | `openapi?` · `paths?: Record<string, Record<string, unknown>>` · `components?.schemas?` |
| `Operation` (interno) | `operationId?` · `tags?` · `parameters?: Array<{name, in, required?, schema?}>` · `requestBody?.content?` |

Tudo o resto do documento — servidores, respostas, segurança, cabeçalhos — é ignorado.

## Tabela de verbos 🟢 `openapi.ts:22-24`

| Conjunto | Valores |
|---|---|
| `VERBS` | `get` `post` `put` `patch` `delete` `head` `options` |
| `IDEMPOTENT` | `get` `head` `put` `delete` `options` |
| `BODY_VERBS` | `post` `put` `patch` |

## `OpenApiResult` / `OpenApiClient` 🟢 `openapi.ts:74-81`, `:119-122`

| Membro | Comportamento |
|---|---|
| `methods` | mapa por `operationId` |
| `method(id)` | **lança** `openapi: no operation "<id>"` |
| `validator(id)` | devolve `() => ({})` para id desconhecido (assimétrico, F72) |
| `call(id, req?, ctx?)` | `transport.unary(method(id), req, ctx)` |

## `JsonSchema` suportado 🟢 `schema.ts:7-23`

| Campo | Usado em |
|---|---|
| `type` (ou array de tipos) | verificação de tipo, com `integer` distinto de `number` |
| `properties` · `required` | o laço do validador |
| `enum` | `includes(value)` |
| `format` | **só `email`** (`/^[^\s@]+@[^\s@]+\.[^\s@]+$/`) |
| `pattern` | através do portão `safePattern` |
| `minLength` · `maxLength` | só para strings |
| `minimum` · `maximum` | só para números |
| `$ref` | `#/components/schemas/<nome>`, até 10 níveis |
| `items` · `nullable` | **declarados e não usados** |

## Mensagens do validador 🟢 `schema.ts:82-100`, `:116`

| Condição | Mensagem |
|---|---|
| tipo errado | `must be <tipos unidos por " or ">` |
| obrigatório em falta | `is required` |
| curto / longo demais | `must be at least N characters` / `must be at most N characters` |
| email inválido | `must be a valid email` |
| `pattern` falha | `has an invalid format` |
| fora do intervalo | `must be ≥ N` / `must be ≤ N` |
| fora do `enum` | `must be one of: a, b, c` |

## O portão anti-ReDoS 🟢 `schema.ts:40-42`

| Constante | Valor | Medido |
|---|---|---|
| `NESTED_QUANTIFIER` | `/\([^()]*[+*{][^()]*\)[+*{?]/` | apanha `(a+)+$` e `(a*)*$`; **não** apanha `((a+))+$`, `(a\|a)*$` nem `^(([a-z])+.)+[A-Z]([a-z])+$` (F67) |
| `MAX_PATTERN_INPUT` | `2048` | insuficiente: 22 caracteres já custam 1,17 s num padrão que passa |
| `reCache` | `Map<string, RegExp \| null>` de módulo | sem tecto (F72) |

## Superfície pública 🟢 `index.ts`

`openapi` · `openapiClient` · `compileValidator`, mais os tipos `OpenApiDocument`, `OpenApiResult`, `OpenApiClient`, `JsonSchema`, `JsonType`, `SchemaValidator`, `Resolver`.

---

# 14. Módulo `charts` — `@dxjs/charts`

## `ChartSpec` 🟢 `config.ts:43-49`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `kind` | `"bar" \| "line" \| "pie" \| "doughnut"` | sim | os quatro formatos suportados |
| `labels` | `string[]` | sim | categorias do eixo x (cartesiano) ou nomes das fatias (circular) |
| `series` | `Series[]` | sim | **no circular só a primeira é usada** (F75) |
| `options` | `ChartOptions` | não | por omissão `{}` |

## `Series` 🟢 `config.ts:20-25`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `label` | `string` | sim | nome da série na legenda e no *tooltip* |
| `data` | `number[]` | sim | sem alinhamento verificado contra `labels` |
| `color` | `string` | não | vence sempre sobre a paleta |

## `ChartOptions` 🟢 `config.ts:27-40`

| Campo | Tipo | Por omissão | Nota |
|---|---|---|---|
| `stacked` | `boolean` | `false` | só cartesiano; liga as duas escalas |
| `legend` | `boolean` | `!cartesiano \|\| ≥2 séries` | |
| `palette` | `string[]` | `DX_PALETTE` | lista **vazia** não conta (medido) |
| `yBeginAtZero` | `boolean` | `true` | só cartesiano |
| `animate` | `boolean` | `true` | `false` → `animation: false` |

## `DX_PALETTE` 🟢 `config.ts:52-59`

| # | Cor | Papel |
|---|---|---|
| 0 | `#2563eb` | accent (azul) |
| 1 | `#16a34a` | positivo (verde) |
| 2 | `#d97706` | aviso (âmbar) |
| 3 | `#dc2626` | negativo (vermelho) |
| 4 | `#7c3aed` | violeta |
| 5 | `#0891b2` | ciano |

Validada em superfície **clara**: banda de luminosidade, piso de croma, separação para daltonismo (pior ΔE 16,2 > 12) e contraste — tudo aprovado. **Dá a volta** a partir do índice 6 (F74).

## Peças do Chart.js registadas 🟢 `chart.ts:38-52`

| Categoria | Peças |
|---|---|
| controladores | `BarController` `LineController` `PieController` `DoughnutController` |
| elementos | `BarElement` `LineElement` `PointElement` `ArcElement` |
| escalas | `CategoryScale` `LinearScale` |
| *plugins* | `Legend` `Tooltip` `Title` |

## Marcas no DOM 🟢 `chart.ts:94-103`

| Marca | Valor | Para quê |
|---|---|---|
| `data-dxc` | `dxc<N>`, `N` de um contador de módulo | o `onMount` encontra o canvas por `document.querySelector` (F77, F78) |
| classe do invólucro | `dx-chart-wrap` | dá altura (o gráfico tem `maintainAspectRatio: false`) |
| classe do canvas | `dx-chart` + `opts.class` | |

## Superfície pública 🟢 `index.ts:13-21`

`chart` · `mountChart` · `buildConfig` · `DX_PALETTE`, mais os tipos `MaybeSpec`, `ChartSpec`, `ChartKind`, `ChartOptions`, `Series`.

---

# 15. Módulo `jsx` — `@dxjs/jsx`

## `ElementResult` — o descritor 🟢 `dom.ts:49-53`

| Campo | Tipo | Nota |
|---|---|---|
| `_dxel` | `true` | a marca que o `renderOne` testa |
| `type` | `string \| typeof Fragment \| (props) => unknown` | etiqueta, fragmento ou componente |
| `props` | `Record<string, unknown>` | `children` incluído; `props ?? {}` |

## Tipos do runtime 🟢 `jsx-runtime.ts:29-46`

| Tipo | Definição |
|---|---|
| `Reactive<T>` | `T \| (() => T)` — o contrato «valor ou acessor» de **todos** os atributos excepto `style` (F83) |
| `DxChild` | `JSX.Element \| ListResult<any> \| string \| number \| bigint \| boolean \| null \| undefined \| (() => unknown)` |
| `DxChildren` | `DxChild \| DxChild[]` |
| `Handler<E>` | `(event: E) => void` |

## Props comuns 🟢 `jsx-runtime.ts:77-94`

| Grupo | Props |
|---|---|
| `DxDOMAttributes` | `children` · `ref: (el: Element) => void` · `key` (**ignorada**, R186) |
| `AriaData` | `aria-${string}` · `data-${string}` (sempre permitidos) |
| `HTMLAttributes` | `class` · `className` · `id` · `title` · `role` · `tabindex` · `hidden` · `slot` · `part` · `style` |

## Eventos tipados 🟢 `jsx-runtime.ts:48-68`

| Evento | Tipo do argumento |
|---|---|
| `onClick` `onDblClick` `onMouseDown` `onMouseUp` `onMouseEnter` `onMouseLeave` `onMouseMove` `onContextMenu` | `MouseEvent` |
| `onPointerDown` `onPointerUp` `onPointerMove` | `PointerEvent` |
| `onKeyDown` `onKeyUp` | `KeyboardEvent` |
| `onSubmit` | `SubmitEvent` |
| `onFocus` `onBlur` | `FocusEvent` |
| `onInput` `onChange` `onScroll` | `Event` |

**19 nomes, e nada mais passa** — `onDrop`, `onWheel` e `onPaste` são rejeitados pelo `tsc` embora o runtime os aceite (F86).

## Elementos com atributos próprios 🟢 `jsx-runtime.ts:96-156`

| Etiqueta | Atributos além dos comuns |
|---|---|
| `a` | `href` `target` `rel` `download` |
| `img` | `src` `alt` `width` `height` `loading` |
| `input` | `type` `value` `checked` `placeholder` `name` `disabled` `readonly` `required` `min` `max` `step` `autocomplete` |
| `button` | `type` (`button\|submit\|reset`) `disabled` `name` `value` |
| `label` | `for` |
| `form` | `action` `method` `novalidate` |
| `option` | `value` `selected` `disabled` |
| `select` | `value` `name` `disabled` `multiple` |
| `textarea` | `value` `placeholder` `name` `rows` `cols` `disabled` `readonly` |

As restantes 29 (`div` `span` `p` `section` `article` `header` `footer` `nav` `main` `aside` `h1`–`h6` `ul` `ol` `li` `table` `thead` `tbody` `tr` `th` `td` `pre` `code` `small` `strong` `em` `hr` `br` **`svg`** **`path`**) levam só `HTMLAttributes` — e as duas últimas não levam nenhum atributo de SVG (F81).

## Despacho das props no renderer 🟢 `dom.ts:213-263`

| Nome | Destino |
|---|---|
| `key` | descartado |
| `ref` | chamado uma vez com o elemento |
| `onX` / `on:x` | `addEventListener(x.toLowerCase())` + remoção no disposer |
| `onx` (minúsculo) | **recusado**, nunca vira atributo (M1) |
| `className` | reescrito para `class` |
| `style` objecto | `style.setProperty(dashCase(k), …)` **uma vez**, sem efeito (F83) |
| `value` `checked` `selected` `indeterminate` | propriedade viva, dentro de um efeito |
| resto | `setAttribute` dentro de um efeito; `null`/`false` removem, `true` → `""`; URLs saneadas (H1) |

## Superfície pública 🟢 `index.ts`, `jsx-runtime.ts`, `jsx-dev-runtime.ts`

`jsx` · `jsxs` · `Fragment` · `jsxDEV` (só no subcaminho de desenvolvimento) e o *namespace* de tipos `JSX` (`Element`, `ElementType`, `ElementChildrenAttribute`, `IntrinsicAttributes`, `IntrinsicElements`).

---

# 16. Módulo `seiva` — `@dxjs/seiva`

## `SeivaError` 🟢 `error.ts:20-35`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `name` | `"SeivaError"` | sim | é **por este campo** que a idempotência é decidida (F94) |
| `kind` | `SeivaErrorKind` | sim | 9 valores |
| `status` | `number` | não | só quando a falha veio por HTTP |
| `code` | `string` | não | de `code` ou `type` do envelope |
| `fields` | `Record<string, string>` | não | pronto para o `createForm` do `@dxjs/forms` |
| `traceId` | `string` | não | de `trace_id` ou `traceId` |
| `retryable` | `boolean` | sim | `server`, `rate-limit` ou `TypeError` |
| `cause` | `unknown` | não | o valor originalmente lançado |

## `SeivaErrorKind` 🟢 `error.ts:9-18`

`validation` · `unauthorized` · `forbidden` · `conflict` · `not-found` · `rate-limit` · `server` · `network` · `unknown`

## Mapa de estado HTTP 🟢 `error.ts:41-50`

| Estado | `kind` | `retryable` |
|---|---|---|
| 400, 422 | `validation` | não |
| 401 | `unauthorized` | não |
| 403 | `forbidden` (scope/BOLA) | não |
| 404 | `not-found` | não |
| 409, 412 | `conflict` (concorrência optimista) | não |
| 429 | `rate-limit` | **sim** |
| ≥ 500 | `server` | **sim** |
| **tudo o resto** (402, 405, 408, 410, 415, 425, 451, 499 …) | `unknown` | não (F95) |

## `CONNECT_KIND` 🟢 `error.ts:53-65`

| Código (texto) | `kind` |
|---|---|
| `invalid_argument` | `validation` |
| `unauthenticated` | `unauthorized` |
| `permission_denied` | `forbidden` |
| `not_found` | `not-found` |
| `already_exists` · `aborted` · `failed_precondition` | `conflict` |
| `resource_exhausted` | `rate-limit` |
| `unavailable` · `internal` · `deadline_exceeded` | `server` |

**11 chaves, todas em texto.** O `ConnectError` do `@dxjs/transport` tem `code: string` e case; o `GrpcError` do `@dxjs/edge` tem `code: number` e **nunca** case (F89).

## Formas de envelope aceites 🟢 `error.ts:67-93`

| Forma | Exemplo | Resultado |
|---|---|---|
| `fields` | `{fields: {email: "is required"}}` | directo |
| `errors` (RFC-9457) | `{errors: {name: ["too short", "bad"]}}` | fica a **primeira** mensagem |
| `invalid` | `{invalid: [{field, message}]}` | `message ?? "invalid"` · **sem teste** |
| mensagem | `detail` → `message` → `title` → `HTTP <status>` | |

Um `fields` vazio **ganha** ao `errors` e devolve `undefined` (F93).

## `SeivaEvent` e a invalidação 🟢 `events.ts:9-36`

| Estrutura | Campos |
|---|---|
| `SeivaEvent` | `type: string` · `resource?: string` · `id?: string \| number` · `[k: string]: unknown` |
| `LiveInvalidationOptions<Req>` | `req?: Req` (por omissão `{}`) · `ctx?: CallCtx` |
| `LiveInvalidationHandle` | `stop(): void` — **e nada mais**: sem `onError`, sem estado, sem reabertura (F91) |
| `toKeys` | `(event: E) => QueryKey[]` — contrato de tradução evento → chaves |

## Superfície pública 🟢 `index.ts:4-8`

`toSeivaError` · `seivaErrors` · `liveInvalidation`, mais os tipos `SeivaError`, `SeivaErrorKind`, `SeivaEvent`, `LiveInvalidationHandle`, `LiveInvalidationOptions`.

---

# 17. Módulo `query` — `@dxjs/query`

## `QueryKey` e `keyOf` 🟢 `index.ts:16`, `:75-82`

| Entrada | Chave produzida | Nota |
|---|---|---|
| `"todos"` | `todos` | a própria string, sem aspas |
| `["todos", 1]` | `["todos",1]` | JSON |
| `[{b:2, a:1}]` | `[{"o":[["a",1],["b",2]]}]` | objectos simples viram `{o: pares ordenados}` |
| `[{__proto__:"a"}]` (própria) | mantém `__proto__` como dado | auditoria L8 |
| `[new Set([1])]` | `[{"o":[]}]` | **colapsa** (F102) |
| `["a", undefined]` | `["a",null]` | **colapsa** com `null` (F102) |
| `'["todos",1]'` (string) | `["todos",1]` | **alia** a chave em array (F101) |

## `Entry` (interno) 🟢 `index.ts:38-49`

| Campo | Tipo | Papel |
|---|---|---|
| `key` | `string` | a chave serializada |
| `data` · `error` · `isFetching` · `hasData` | sinais | o estado exposto pelo handle |
| `fetcher` | `() => Promise<T>` | **reescrito** por cada observador novo (F97) |
| `promise` | `Promise<void> \| null` | a promessa em voo (dedupe) |
| `updatedAt` | `number` | epoch da última carga com sucesso; `0` = obsoleto |
| `observers` | `number` | contagem de observadores vivos |
| `staleTime` | `number` | **reescrito** por cada observador novo (F97) |

## `QueryOptions<T>` 🟢 `index.ts:18-24`

| Campo | Tipo | Por omissão | Nota |
|---|---|---|---|
| `initialData` | `T` | — | conta como carga bem-sucedida (`updatedAt = now`) |
| `staleTime` | `number` | `0` | `Infinity` fixa a entrada |

## `Query<T>` — o handle 🟢 `index.ts:27-36`

| Membro | Tipo | Semântica |
|---|---|---|
| (chamada) / `data` | `Accessor<T \| undefined>` | o valor em cache |
| `error` | `Accessor<unknown>` | **só limpo no sucesso seguinte** (R213) |
| `isLoading` | `Accessor<boolean>` | `isFetching && !hasData` |
| `isFetching` | `Accessor<boolean>` | qualquer *fetch*, inicial ou de fundo |
| `refetch` | `() => Promise<void>` | põe `updatedAt = 0` e busca (pode cair no dedupe) |

## `QueryClient` 🟢 `index.ts:51-66`

| Método | Comportamento |
|---|---|
| `invalidate(key)` | marca por **prefixo** e refaz só quem tem observadores; **resolve sempre** (F105) |
| `prefetch(key, fetcher, options?)` | aquece sem observador, só se obsoleto · **sem teste** |
| `getData(key)` | lê sem subscrever (`untrack`) |
| `setData(key, data)` | escreve e notifica; **no-op** se a entrada não existir (F103) |
| `clear()` | esvazia o `Map`; **órfã os handles vivos** (F98) |
| `_query(...)` | interno; é o que o `query()` chama |

## Correspondência por prefixo 🟢 `index.ts:200-208`

| Prefixo | Case com |
|---|---|
| `["todos"]` | `["todos"]`, `["todos",1]`, `["todos",2]`, `["todos",{…}]` |
| `todos` (string) | **só** `todos` (igualdade exacta) |

## Superfície pública 🟢 `index.ts`

`createQueryClient` · `query` · `keyOf`, mais os tipos `QueryKey`, `QueryOptions`, `Query`, `QueryClient`.

---

# 18. Módulo `devtools` — `@dxjs/devtools`

## `DevtoolsNode` 🟢 `index.ts:13-22`

| Campo | Tipo | Nota |
|---|---|---|
| `id` | `number` | o id do nó no `@dxjs/core`; chave do `Map` **e** chave pronta para um `list()` (F111) |
| `kind` | `"signal" \| "computed" \| "effect"` | |
| `name` | `string` | opcional; o painel mostra `—` quando falta |
| `value` | `unknown` | último valor visto; **sempre `undefined` nos efeitos**; retido para sempre (F110) |
| `runs` | `number` | recomputações; `0` num sinal simples |
| `disposed` | `boolean` | o nó fica na lista; só o `live()` o filtra |

## `Devtools` 🟢 `index.ts:24-33`

| Membro | Tipo | Semântica |
|---|---|---|
| `nodes` | `Accessor<DevtoolsNode[]>` | instantâneo reactivo, por ordem de inserção |
| `live` | `Accessor<DevtoolsNode[]>` | `nodes().filter(n => !n.disposed)`, recalculado a cada chamada |
| `clear` | `() => void` | esvazia o `Map` e publica |
| `stop` | `() => void` | `setInspector(null)` — **global** (F108) |

## Ganchos do inspector do `@dxjs/core` 🟢 `index.ts:48-74`

| Gancho | Efeito no nó | Publica? |
|---|---|---|
| `onCreate(n)` | cria a entrada | sim |
| `onUpdate(n, value)` | `d.value = value` | sim |
| `onRun(n)` | `d.runs += 1` | sim |
| `onDispose(n)` | `d.disposed = true` | sim |

**Quatro de quatro publicam**, e cada publicação reconstrói o array todo (F106).

## Painel 🟢 `index.ts:90-155`

| Elemento | Classe / forma |
|---|---|
| raiz | `section.dx-devtools` |
| barra | `header.dx-dt-bar` com `strong.dx-dt-brand`, `span.dx-dt-count` |
| filtros de tipo | `button.dx-dt-chip` + `is-active`, `data-kind` em `all\|signal\|computed\|effect` · **sem `type`** (F112) |
| esconder descartados | `label.dx-dt-toggle` com `input[type=checkbox]` e `@change` |
| tabela | `table.dx-dt-tbl`, colunas `Kind · Name · Value · Runs · State` |
| linha | `tr.dx-dt-row` + `is-disposed`; `td.dx-dt-kind.is-<kind>`, `td.dx-dt-val`, `td.dx-num` |

## `formatValue` 🟢 `index.ts:96-105`

| Entrada | Saída |
|---|---|
| `undefined` | `—` |
| serializável | `JSON.stringify`, cortado a 48 caracteres com `…` |
| `JSON.stringify` devolve `undefined` (função, símbolo) | `String(v)` |
| lança (circular, `BigInt`) | `String(v)` |

## `DevtoolsPanelOptions` 🟢 `index.ts:92-94`

| Campo | Tipo | Por omissão |
|---|---|---|
| `title` | `string` | `dxjs devtools` |

## Superfície pública 🟢 `index.ts`

`createDevtools` · `devtoolsPanel` · `renderPanel`, mais os tipos `DevtoolsNode`, `Devtools`, `DevtoolsPanelOptions`.

---

# 19. Módulo `proto` — `@dxjs/proto`

## `ProtoMethod` 🟢 `proto.ts:28-40`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `name` | `string` | sim | nome do RPC, p. ex. `GetUser` |
| `requestStream` | `boolean` | não | **aceite e descartado** — não chega ao descritor (F114) |
| `responseStream` | `boolean` | não | é o único que decide o `kind` |
| `idempotencyLevel` | `"IDEMPOTENT" \| "NO_SIDE_EFFECTS" \| "IDEMPOTENCY_UNKNOWN"` | não | os dois primeiros dão `idempotent: true` |

## `ProtoService` 🟢 `proto.ts:43-49`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `name` | `string` | sim | nome qualificado; **é** o id do serviço |
| `package` | `string` | não | informativo (R237) |
| `methods` | `ProtoMethod[]` | sim | |

## `ProtoResult` 🟢 `proto.ts:51-56`

| Membro | Comportamento |
|---|---|
| `methods` | `Record<string, MethodDescriptor>` com o id qualificado **e** o nome simples não ambíguo |
| `method(id)` | lança `proto: no method "<id>"` — **excepto** nas chaves do protótipo (F113) |

## `FileDescriptorJson` 🟢 `proto.ts:113-126`

| Campo | Usado? |
|---|---|
| `package` | sim — prefixa o nome do serviço |
| `service[].name` | sim — sem ele, o serviço é saltado |
| `service[].method[].name` | sim — sem ele, o método é saltado |
| `client_streaming` | lido para `requestStream` e depois **perdido** (F114) |
| `server_streaming` | sim — decide o `kind` |
| `options.idempotency_level` | sim |
| `input_type` · `output_type` | **declarados e descartados** (F117) |

## Descritor produzido 🟢 `proto.ts:81-88` (medido)

```json
{"id":"chat.Chat.Upload","service":"chat.Chat","method":"Upload",
 "kind":"unary","wire":{"grpc":{"service":"chat.Chat","method":"Upload"}},
 "idempotent":false}
```

| Campo | Origem |
|---|---|
| `id` | `Serviço.Método` |
| `service` · `method` | o serviço e o RPC |
| `kind` | `responseStream ? "serverStream" : "unary"` |
| `wire.grpc` | `{service, method}` — **tudo** o que o adaptador recebe |
| `idempotent` | da opção de idempotência |

## Superfície pública 🟢 `index.ts:7-14`

`protoServices` · `fromFileDescriptorJson`, mais os tipos `ProtoMethod`, `ProtoService`, `ProtoResult`, `FileDescriptorJson`.

---

# 20. Módulo `terminal` — `@dxjs/terminal`

## `TerminalOptions` 🟢 `index.ts:24-36`

| Campo | Tipo | Por omissão | Nota |
|---|---|---|---|
| `source` | `TerminalSource` | — | sem ele o terminal é local, só com `write()` |
| `topic` | `string` | `"output"` | evento/tópico da fonte |
| `onInput` | `(data: string) => void` | — | recebe a linha **com** `\n` |
| `echo` | `boolean` | `true` | ecoa com o prefixo `"$ "` |
| `maxLines` | `number` | `1000` | conta **linhas completas**; a pendente fica de fora (F118, F123) |

## `Terminal` 🟢 `index.ts:38-51`

| Membro | Tipo | Semântica |
|---|---|---|
| `lines` | `Accessor<string[]>` | completas **+** a parcial em curso |
| `write` | `(chunk: string) => void` | trata linhas parciais, `\r\n` e `\r` solto |
| `input` | `(line: string) => void` | eco + `onInput(line + "\n")` |
| `clear` | `() => void` | esvazia `completed` e `pending` |
| `view` | `() => TemplateResult` | **cada chamada cria outro `<input>`** (F122) |
| `dispose` | `() => void` | só pára o efeito do *feed* (R247) |

## `TerminalSource` — a fatia do `LiveSource` 🟢 `index.ts:16-22`

| Membro | Assinatura |
|---|---|
| `signal<T>` | `(topic: string, options: {initial: T, parse?: (raw: string) => unknown, fold?: (prev: T, delta: unknown) => T}) => Accessor<T>` |

Acoplamento **estrutural**: o pacote não importa o `@dxjs/transport`.

## `SeqChunk` (interno) 🟢 `index.ts:53-56`

| Campo | Tipo | Para quê |
|---|---|---|
| `seq` | `number` | incrementado pelo `fold` para garantir um valor novo a cada evento |
| `chunk` | `string` | o texto bruto do evento (`parse: raw => raw`) |

## Normalização da saída 🟢 `index.ts:72-78`

| Entrada | Resultado |
|---|---|
| `\r\n` | `\n` |
| `\r` solto | **apagado** (a linha continua a crescer, F118) |
| último pedaço sem `\n` | fica em `pending` e é exibido como última linha |
| `completed.length > maxLines` | `slice(-maxLines)` — corta pelo topo |

## Estrutura da vista 🟢 `index.ts:122-132`

| Elemento | Atributos |
|---|---|
| `div.dx-term` | — |
| `pre.dx-term-out` | `role="log"`, `aria-label="Terminal output"`, `aria-live="polite"`; texto por `textContent` |
| `input.dx-term-in` | `aria-label="Terminal input"`, `autocomplete="off"`, `spellcheck="false"`, `@keydown` |

## Superfície pública 🟢 `index.ts`

`createTerminal`, mais os tipos `Terminal`, `TerminalOptions`, `TerminalSource`.

---

# 21. Módulo `k8s` — `@dxjs/k8s`

## `K8sObject` 🟢 `index.ts:18-30`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `kind` | `string` | não | coluna Kind, `—` em falta |
| `apiVersion` | `string` | não | declarado, não usado pelo arquivo |
| `metadata.name` | `string` | **sim pelo tipo** | o comparador desreferencia-o sem rede (F124) |
| `metadata.namespace` | `string` | não | `""` na ordenação |
| `metadata.uid` | `string` | **sim** | a chave do arquivo (R249) |
| `metadata.resourceVersion` | `string` | não | o cursor de retoma |
| `metadata.creationTimestamp` | `string` | não | declarado, não usado |
| `status.phase` | `string` | não | coluna Status |
| `[key: string]` | `unknown` | — | o resto do objecto passa intacto |

## `WatchEvent` 🟢 `index.ts:16`, `:32-35`

| Campo | Tipo | Valores |
|---|---|---|
| `type` | `WatchEventType` | `ADDED` · `MODIFIED` · `DELETED` — qualquer outro é saltado |
| `object` | `K8sObject` | sem `metadata.uid` o evento é saltado (L7) |

## `ResourceStore` 🟢 `index.ts:37-50`

| Membro | Tipo | Semântica |
|---|---|---|
| `apply` | `(WatchEvent \| WatchEvent[]) => void` | *upsert*/remoção + cursor; um `bump` por lote |
| `reset` | `(items, resourceVersion?) => void` | substitui tudo; **sem guarda** (F125) e **apaga o cursor** se o RV faltar (F126) |
| `list` | `Accessor<K8sObject[]>` | ordenado por *namespace*, depois nome |
| `get` | `(uid) => K8sObject \| undefined` | **não reactivo** (F127) |
| `resourceVersion` | `Accessor<string \| undefined>` | o cursor de retoma |
| `clear` | `() => void` | esvazia e põe o cursor a `undefined` |

## Estado interno 🟢 `index.ts:53-59`

| Peça | Tipo | Papel |
|---|---|---|
| `map` | `Map<string, K8sObject>` | o estado, **fora** do grafo reactivo |
| `version` | `signal<string[]>` | ficha: `[String(tick++)]` garante valor novo |
| `rv` | `signal<string \| undefined>` | o cursor |
| `tick` | `number` | contador do sinal-ficha |

## `ResourceExplorerOptions` 🟢 `index.ts:106-112`

| Campo | Tipo | Por omissão |
|---|---|---|
| `store` | `ResourceStore` | — (obrigatório) |
| `title` | `string` | `"Resources"` |
| `columns` | `Column<K8sObject>[]` | as quatro por omissão |
| `pageSize` | `number` | o do `dataTable` |

## Colunas por omissão 🟢 `index.ts:114-119`

| `key` | `label` | `value` | ordenável |
|---|---|---|---|
| `name` | Name | `metadata.name` | sim |
| `namespace` | Namespace | `metadata.namespace ?? "—"` | sim |
| `kind` | Kind | `kind ?? "—"` | sim |
| `status` | Status | `status?.phase ?? "—"` | sim |

## Superfície pública 🟢 `index.ts`

`createResourceStore` · `resourceExplorer`, mais os tipos `K8sObject`, `WatchEvent`, `WatchEventType`, `ResourceStore`, `ResourceExplorerOptions`.

---

# 22. Módulo `forms` — `@dxjs/forms`

## `FormOptions<V>` 🟢 `index.ts:43-46`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `initial` | `V` | sim | **guardado por referência**; é a base do `dirty` e do `reset` (F133) |
| `validate` | `Validator<V>` | não | sem ele a forma é sempre válida |

## Tipos da validação 🟢 `index.ts:11-12`

| Tipo | Definição |
|---|---|
| `FieldErrors<V>` | `Partial<Record<keyof V, string>>` |
| `Validator<V>` | `(values: V) => FieldErrors<V>` |

## `Form<V>` 🟢 `index.ts:22-41`

| Membro | Tipo | Semântica |
|---|---|---|
| `values` | `Accessor<V>` | instantâneo reactivo |
| `value(name)` | `Accessor<V[K]>` | um campo |
| `setValue(name, v)` | `void` | substitui o objecto todo (`{...o, [name]: v}`) |
| `errors` | `Accessor<FieldErrors<V>>` | computado sobre `values()` |
| `error(name)` | `Accessor<string \| undefined>` | |
| `touched(name)` | `Accessor<boolean>` | marcado no `onBlur` e no submit |
| `dirty` | `Accessor<boolean>` | **só sobre as chaves do `initial`** (F132) |
| `isValid` | `Accessor<boolean>` | `Object.keys(errors()).length === 0` |
| `field(name)` | `FieldBinding<V[K]>` | `{value, onInput, onBlur}` |
| `handleSubmit(onValid)` | `(event?) => void` | síncrono, **sem `isSubmitting`** (F134) |
| `reset()` | `void` | repõe `{...initial}` e limpa tocados |

## `FieldBinding<T>` 🟢 `index.ts:14-20`

| Membro | Assinatura | Nota |
|---|---|---|
| `value` | `Accessor<T>` | |
| `onInput` | `(event: {target: {value: unknown}}) => void` | sem conversão de tipo |
| `onBlur` | `() => void` | marca tocado |

## `ZodLike<V>` — o contrato *duck-typed* 🟢 `index.ts:97-102`

| Membro | Assinatura |
|---|---|
| `safeParse` | `(value: unknown) => {success: boolean, error?: {issues: Array<{path: Array<string \| number>, message: string}>}}` |
| `_output` | fantasma, só para ligar o esquema a `V` |

## Mapeamento das *issues* do zod 🟢 `index.ts:113-116`

| `issue.path` | Resultado |
|---|---|
| `["email"]` | `errors.email = message` ✓ |
| `["user", "email"]` | `errors.user` (o aninhado colapsa no topo) |
| `[0, "nome"]` | `errors["0"]` — chave que nenhum campo mostra (F131) |
| `[]` (refine de esquema) | **descartada**, e a forma diz-se válida (F130) |
| segunda *issue* do mesmo campo | ignorada (fica a primeira) |

## Superfície pública 🟢 `index.ts`

`createForm` · `zodValidate`, mais os tipos `Form`, `FormOptions`, `FieldBinding`, `FieldErrors`, `Validator`, `ZodLike`.

---

# 23. Módulo `logs` — `@dxjs/logs`

## `LogLine` 🟢 `index.ts:16-21`

| Campo | Tipo | Obrigatório | Nota |
|---|---|---|---|
| `ts` | `number` | sim | chave da ordenação no modo `time` |
| `source` | `string` | sim | alimenta `sources()` e o filtro por fonte |
| `level` | `LogLevel` | sim | fora dos quatro, a linha **desaparece** (F137) |
| `text` | `string` | sim | alvo do filtro de texto; renderizado por `textContent` |

**Sem identidade:** nenhum campo é único, por isso a lista virtual chaveia por índice (F139).

## `LogLevel` e `RANK` 🟢 `index.ts:13-14`

| Nível | Rank |
|---|---|
| `debug` | 0 |
| `info` | 1 |
| `warn` | 2 |
| `error` | 3 |
| qualquer outro (`fatal`, `trace`, `critical`…) | `undefined` → filtrado para fora |

## `LogViewerOptions` 🟢 `index.ts:23-32`

| Campo | Tipo | Por omissão |
|---|---|---|
| `maxLines` | `number` | `10000` |
| `rowHeight` | `number` | `22` (px) |
| `height` | `number` | `480` (px) |
| `order` | `"time" \| "arrival"` | `"time"` |

## `LogViewer` 🟢 `index.ts:34-51`

| Membro | Tipo | Semântica |
|---|---|---|
| `append` | `(LogLine \| LogLine[]) => void` | 3 cópias + ordenação por chamada (F136) |
| `lines` | `Accessor<LogLine[]>` | filtradas e ordenadas — o modelo da vista |
| `sources` | `Accessor<string[]>` | as fontes **ainda no anel**, ordenadas (F138) |
| `setMinLevel` | `(LogLevel) => void` | filtro «a partir de» |
| `setSources` | `(string[] \| null) => void` | `[]` e `null` significam todas |
| `setQuery` | `(string) => void` | subcadeia, aparada, insensível a maiúsculas |
| `clear` | `() => void` | esvazia as linhas, mantém os filtros |
| `view` | `() => TemplateResult` | `virtualList`, sem lógica própria de janela |

## Estado interno 🟢 `index.ts:59-64`

| Peça | Tipo | Papel |
|---|---|---|
| `buffer` | `LogLine[]` (fora do grafo) | o anel verdadeiro |
| `raw` | `signal<LogLine[]>` | a cópia publicada |
| `minLevel` | `signal<LogLevel>` | por omissão `"debug"` |
| `activeSources` | `signal<Set<string> \| null>` | `null` = todas |
| `query` | `signal<string>` | `""` = sem filtro |

## Estrutura da linha renderizada 🟢 `index.ts:99-103`

| Elemento | Conteúdo |
|---|---|
| `div.dx-log-row.is-<level>` | a linha |
| `span.dx-log-src` | `l.source` |
| `span.dx-log-lvl` | `l.level` |
| `span.dx-log-txt` | `l.text` |

## Superfície pública 🟢 `index.ts`

`createLogViewer`, mais os tipos `LogLine`, `LogLevel`, `LogViewer`, `LogViewerOptions`.

---

# 24. Módulo `i18n` — `@dxjs/i18n`

## `I18nOptions` 🟢 `index.ts:17-26`

| Campo | Tipo | Por omissão | Nota |
|---|---|---|---|
| `locale` | `string` (BCP-47) | `"pt-AO"` | **não é validado** (F142) |
| `fallbackLocale` | `string` | — | **só vale para o `t`** (R285, F143) |
| `defaultCurrency` | `string` | `"AOA"` | o Kwanza |
| `messages` | `Record<string, Messages>` | — (obrigatório) | locale → dicionário |

## `Messages` 🟢 `index.ts:12-15`

`{ [key: string]: string \| Messages }` — aninhável; as folhas são strings e só uma folha string resolve.

## `I18n` 🟢 `index.ts:28-42`

| Membro | Assinatura | Semântica |
|---|---|---|
| `locale` | `Accessor<string>` | reactivo |
| `setLocale` | `(locale: string) => void` | sem validação |
| `t` | `(key, params?) => string` | caminho com pontos + `{param}`; três degraus |
| `n` | `(value, options?) => string` | `Intl.NumberFormat` |
| `d` | `(value: Date \| number, options?) => string` | `Intl.DateTimeFormat` |
| `currency` | `(value, currency?) => string` | `style: "currency"` com o `defaultCurrency` |

## Resolução de chave 🟢 `index.ts:47-54`

| Passo | Guarda |
|---|---|
| descida | `cur && typeof cur === "object"` — **falso para funções**, o que fecha as chaves do protótipo (refutação do F113) |
| folha | `typeof cur === "string"` — um nó intermédio não resolve |

## Interpolação 🟢 `index.ts:56-63`

| Caso | Resultado |
|---|---|
| `{name}` com valor | `String(params.name)` |
| `{name}` sem valor | fica literal `{name}` |
| `{não-palavra}` | não corresponde ao padrão `\{(\w+)\}`, fica literal |
| sem `params` | a string devolvida tal e qual |

## Cache de formatadores 🟢 `index.ts:72-93`

| Mapa | Chave | Tecto |
|---|---|---|
| `numCache` | `locale + "\|" + JSON.stringify(opts)` | **nenhum** (F145) |
| `dateCache` | idem | **nenhum** (F145) |

## Valores por omissão 🟢 `index.ts:44-45`

| Constante | Valor |
|---|---|
| `DEFAULT_LOCALE` | `"pt-AO"` |
| `DEFAULT_CURRENCY` | `"AOA"` |

## Superfície pública 🟢 `index.ts`

`createI18n`, mais os tipos `I18n`, `I18nOptions`, `Messages`.
