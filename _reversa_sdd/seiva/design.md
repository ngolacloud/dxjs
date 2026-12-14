# `seiva` — Design Técnico

> **Unit:** módulo `seiva` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `SeivaError` | `Error` + 8 campos (`kind`, `code`, `fields`, `traceId`, `retryable`, …) |
| `toSeivaError(e)` | Normaliza qualquer valor lançado |
| `seivaErrors()` | `Interceptor` da porta `Transport` |
| `liveInvalidation(transport, method, client, toKeys)` | `{stop}` |

```mermaid
flowchart TD
  subgraph erros["error.ts — normalização"]
    A["qualquer valor lançado"] --> B{"já é SeivaError?<br/>(só pelo name)"}
    B -- sim --> C["devolve tal e qual"]
    B -- não --> D{name}
    D -- "HttpError + status numérico" --> E["kindFromStatus · code (code/type)<br/>fields (3 formas) · traceId (trace_id/traceId)<br/>retryable = server ou rate-limit"]
    D -- "ConnectError / GrpcError" --> F["CONNECT_KIND[code] ?? 'unknown'<br/>— tabela com chaves em TEXTO"]
    D -- "AbortError / TypeError" --> G["kind 'network'<br/>retryable = (name === TypeError)"]
    D -- resto --> H["kind 'unknown', retryable false"]
    E --> I["make(): new Error + 8 campos"]
    F --> I
    G --> I
    H --> I
    J["seivaErrors(): Interceptor"] --> K["embrulha unary e serverStream<br/>→ throw toSeivaError(e)"]
  end
  subgraph eventos["events.ts — invalidação viva"]
    L["liveInvalidation(transport, método, client, toKeys)"] --> M[AbortController]
    M --> N["for await (event of transport.serverStream(...))"]
    N --> O["para cada chave de toKeys(event): void client.invalidate(key)"]
    N --> P["catch { } — engole TUDO"]
    L --> Q["onCleanup(stop) — silencioso fora de um owner"]
    L --> R["devolve { stop }"]
  end
```

## Fluxo Principal

### A79 · `toSeivaError` — a ordem de reconhecimento (`error.ts:109-153`) 🟢

A ordem é **por `name`, não por tipo**: `SeivaError` → `HttpError` (exige `status` numérico)
→ `ConnectError`/`GrpcError` → `AbortError`/`TypeError` → resto. **Nenhum ramo valida a forma
do que encontra para além do `name`.**

### A80 · Extracção dos erros de campo (`error.ts:67-88`) 🟢

Três formas, por esta ordem: `{fields: {campo: msg}}`, `{errors: {campo: msg | [msg]}}`
(RFC-9457) e `{invalid: [{field, message}]}`. Num array de mensagens fica a **primeira**. Um
conjunto vazio devolve `undefined`.

### A81 · Mensagem do erro (`error.ts:90-93`) 🟢

`detail` → `message` → `title` → *fallback* (`HTTP <status>`). Um corpo que seja string é a
própria mensagem.

### A82 · A ponte de eventos (`events.ts:37-52`) 🟢

Um `AbortController` por subscrição; o sinal entra no `CallCtx`; o consumo é um `for await`
dentro de uma assíncrona imediatamente invocada e **descartada**
(`void (async () => {…})()`); cada evento é traduzido em chaves por `toKeys` e cada chave é
invalidada **sem esperar** (`void client.invalidate(key)`).

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Estado HTTP fora da tabela | `unknown`, não retentável (R197) |
| Corpo string | É a própria mensagem (A81) |
| `fields` vazio | 🟡 devolve `undefined` **sem olhar para `errors`** (F93) |
| Stream abortada, terminada ou rebentada | 🔴 tratadas como a mesma coisa (F91) |
| `liveInvalidation` fora de um *owner* | 🟡 `onCleanup` não regista nada, sem aviso (F92) |

## Dependências

`@dxjs/core` (`onCleanup`), `@dxjs/transport` (porta, `Interceptor`) e **`@dxjs/query` só em
tipos** — 🟡 declarado como dependência de execução (F96). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Tradução, nunca protocolo novo | `package.json` | 🟢 |
| Reconhecimento por `name`, não por `instanceof` | `error.ts:109-153` | 🟢 |
| 412 com o mesmo `kind` do 409 | `error.ts:46` | 🟢 |
| 403 distinto do 401 (scope/BOLA) | `error.ts:44` | 🟢 |
| `retryable` é informação, não acção | `error.ts:124` | 🟢 |
| Invalidação sem esperar | `events.ts:44` | 🟢 |
| Duas peças independentes no mesmo pacote | `error.ts` / `events.ts` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `AbortController` | por subscrição | Abortado pelo `stop()` ou pelo *dispose* |
| — | `error.ts` | Sem estado: funções puras sobre o valor lançado |

## Observabilidade

O `traceId` é o único fio para o suporte. A ponte de eventos **não tem observabilidade
nenhuma**: o `catch {}` apaga a causa. 🟡

## Riscos e Lacunas

- 🔴 **F89 — O `GrpcError` do próprio monorepo nunca é reconhecido.** A tabela
  `CONNECT_KIND` tem chaves em texto (`permission_denied`, `unavailable`, …), mas o
  `@dxjs/edge` produz `GrpcError` com **`code: number`** — «Numeric gRPC status code from the
  `grpc-status` trailer». **Medido:** com o código 7 (PERMISSION_DENIED) sai
  `kind: "unknown", retryable: false`; com o 14 (UNAVAILABLE) também; com o 5 e o 16 também.
  O `code` guardado fica `"7"`. **O teste passa porque fabrica
  `{name: "GrpcError", code: "unavailable"}` — uma forma que nenhum adaptador do repo
  produz.** É o caso central do pacote a falhar: um `403` equivalente em gRPC chega como
  «unknown», e um `UNAVAILABLE` — o erro retentável por excelência — chega como **não
  retentável**. O `ConnectError` do `@dxjs/transport` tem mesmo `code: string` e funciona; o
  do `edge`, não. Um teste a fabricar a forma errada é pior do que não haver teste.
- 🔴 **F90 — Um erro de programação vira «erro de rede retentável».** O ramo da rede casa por
  `name === "TypeError"`, que é o `name` do `TypeError` do `fetch` **e** o de qualquer
  `x.y is not a function` dentro do adaptador, de um `invoke` embutido ou de um serializador.
  **Medido:** `new TypeError("cfg.toUpperCase is not a function")` sai `kind: "network",
  retryable: true`, com a mensagem do *bug* intacta. Um defeito determinístico é apresentado
  como falha de rede e marcado como **seguro de repetir** — uma camada de *retry* repete-o até
  desistir, e o suporte recebe «network error». É o inverso do que o cabeçalho promete
  («precise, recoverable errors»).
- 🔴 **F91 — Uma stream de eventos que morre morre em silêncio, e a invalidação viva acaba
  ali.** O `catch {}` trata «abortada», «terminou» e «rebentou» como a mesma coisa.
  **Medido:** o primeiro evento invalida (`hits` 1 → 2); quando a stream lança a meio, `hits`
  fica em **2 para sempre**, a stream **não é reaberta** (1 abertura), e o *handle* devolvido
  só tem `stop` — não há `onError`, não há estado, não há reconexão. O pacote vende «the UI
  stays consistent with the backend **without polling**»: quando o túnel cai — e cai — a UI
  mostra dados velhos indefinidamente, convencida de que está a ser avisada, e a aplicação
  **nem sequer tem como saber** para voltar a subscrever.
- 🟡 **F92 — `onCleanup(stop)` é um no-op silencioso fora de um *owner*.** O `@dxjs/core` faz
  `if (CurrentScope) (CurrentScope.cleanups ||= []).push(fn)` — sem *scope*, nada é registado
  e nada avisa. O comentário diz «it **also** stops on owner dispose»: a promessa é verdadeira
  dentro de um componente e falsa fora dele, sem distinção visível.
- 🟡 **F93 — `fields` vazio esconde `errors` preenchido.** A escolha da fonte é
  `(isObj(body.fields) && body.fields) || (isObj(body.errors) && body.errors)`: um
  `fields: {}` é um objecto, logo ganha, e o ramo devolve `undefined` sem nunca olhar para
  `errors`. **Medido:** `{fields: {}, errors: {name: "demasiado curto"}}` ⇒
  `fields: undefined`. Um envelope com as duas chaves perde os erros de campo todos.
- 🟡 **F94 — Qualquer objecto com `name: "SeivaError"` passa pela porta sem verificação.**
  **Medido:** `toSeivaError({name: "SeivaError", message: "forjado"})` devolve o próprio
  objecto, com `kind` e `retryable` a `undefined` e **sem ser um `Error`**. Um `instanceof
  Error` ou a presença de `kind` resolveria.
- 🟡 **F95 — Estados HTTP retentáveis por norma não o são aqui.** **Medido:** 408 (Request
  Timeout) e 425 (Too Early) saem `unknown`/não retentável, tal como 402, 405, 410, 415, 451
  e 499. O 408 é o caso canónico de «repete». Os restantes são aceitáveis como `unknown`, mas
  então o `unknown` mistura «não sei o que isto é» com «sei, e é definitivo».
- 🟡 **F96 — `@dxjs/query` e `@dxjs/transport` são dependências de execução usadas só em
  tipos.** Os únicos `import` são `import type { QueryClient, QueryKey }` (`events.ts:7`) e
  `import type { Interceptor, Transport }` (`error.ts:7`); **medido:** o `dist/index.js`
  publicado não tem uma única ocorrência de nenhum dos dois — **duas das três dependências
  declaradas desaparecem na compilação** (a medição das duas foi feita na revisão da Fase 5).
  Num kit que mede orçamentos pacote a pacote, isto devia ser `peerDependencies` ou
  `devDependencies`.
