# `transport` — Design Técnico

> **Unit:** módulo `transport` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

### A porta (`port.ts:1-17`) 🟢

```
Transport
  ├── unary(method, req, ctx) → Promise<Res>
  ├── serverStream(method, req, ctx) → AsyncIterable<Res>
  └── caps: { serverStream, bidi, binary, inProcess }
```

**A aplicação nunca lê `wire`** — esse campo é o único ponto onde o protocolo aparece,
e quem o lê são os adaptadores.

### Capacidades por adaptador 🟢

| Adaptador | `serverStream` | `bidi` | `binary` | `inProcess` | Notas |
|---|:--:|:--:|:--:|:--:|---|
| `restAdapter` | ✗ | ✗ | ✗ | ✗ | lança `unimplemented` no stream |
| `connectAdapter` | ✗ | ✗ | ✗ | ✗ | unário por agora |
| `sseAdapter` | ✓ | ✗ | ✗ | ✗ | só stream; compõe-se com o REST |
| `wsAdapter` | ✓ | ✓ | ✗ | ✗ | credencial em frame, não em cabeçalho |
| `inMemoryAdapter` | ✓ | ✗ | ✓ | ✓ | duplo de teste da porta |
| `embeddedAdapter` | ✓ | ✗ | ✓ | ✓ | delega no `invoke` do hospedeiro (Seiva) |

### Símbolos principais

| Símbolo | Assinatura | Observação |
|---|---|---|
| `method` | `({ id, kind? })` | Parte o id pelo **último** ponto; `kind` por omissão `"unary"` |
| `withInterceptors` | `(base, ...mw)` | `reduceRight`: **o primeiro da lista é o mais exterior** |
| `createClient` | `(options)` | Cliente REST tipado sobre `fetch` |
| `createLiveSource` | `(url, config)` | Uma `EventSource` multiplexada por tópicos |
| `resource` | `(fetcher, opts)` | Valor assíncrono atado ao dono |
| `liveSignal` | `(transport, m, req, opts)` | Stream nativo **ou** sondagem, consoante `caps` |
| `composeTransport` | `(unaryFrom, streamFrom)` | Unário de um, stream de outro |

## Fluxo Principal

### A20 · Repetição com portão de idempotência (`rest.ts`) 🟢

```
canRetry   = opts.idempotent ?? (método idempotente OU existe cabeçalho Idempotency-Key)
maxRetries = canRetry ? retries : 0
```

Idempotentes: `GET`, `HEAD`, `PUT`, `DELETE`, `OPTIONS` (`rest.ts:102-106`).
Repetíveis por estado: `>= 500`, `429`, `408`; um 4xx que não seja esses **nunca** é
repetido (`rest.ts:97-100`).

O raciocínio está escrito no cabeçalho: uma tentativa falhada **pode ter chegado ao
servidor e produzido efeito** antes de a resposta se perder, por isso repetir um
`POST`/`PATCH` arrisca escrita dupla (`rest.ts:12-17`).

### A21 · Composição de sinais de cancelamento (`retry.ts:21-27`) 🟢

`attemptSignal(outer, timeout)` devolve `AbortSignal.any([outer, AbortSignal.timeout(timeout)])`
— ou só um deles, ou nenhum. A distinção é fina e deliberada:

- **o cancelamento do chamador é final** — nunca repete, nunca é engolido;
- **o timeout por tentativa é repetível**.

### A22 · O bearer não sai da origem de confiança (`rest.ts:81-94`) 🟢

```mermaid
flowchart TD
  A["token = options.auth()"] --> B{"isTrustedOrigin(base, url)?"}
  B -- "URL relativa" --> C["verdadeiro: é a origem da app"]
  B -- "absoluta e base absoluta" --> D["compara target.origin com new URL(base).origin"]
  B -- "absoluta sem base absoluta" --> E["falso: não há origem de confiança"]
  C --> F["headers.authorization = Bearer …"]
  D -- igual --> F
  D -- diferente --> G["NÃO anexa o bearer"]
  E --> G
```

### A23 · SSE multiplexado com retoma por cursor (`sse.ts`) 🟢

Uma só `EventSource` por URL carrega **todos** os tópicos; o servidor empurra um delta
quando algo muda, sem sondagem.

O problema difícil está documentado no cabeçalho: a `EventSource` nativa reconecta
sozinha e reenvia o `Last-Event-ID`, **mas** quando desiste (`readyState === CLOSED`)
é preciso abrir uma nova — e o browser **proíbe** definir o `Last-Event-ID` à mão. A
solução é levar o cursor no URL (`?lastEventId=…`), para um servidor que saiba retomar.

**Três guardas em camadas:**

| Guarda | Mecanismo | Linha |
|---|---|---|
| Não contar duas vezes numa retoma inclusiva | cada tópico guarda o `topicLastId` que dobrou e ignora a redelivery | `sse.ts:143-147` |
| Não martelar um servidor em baixo | *backoff* `base * 2^n`, tecto `maxReconnectDelay`, desistência ao fim de `maxReconnectAttempts` | `sse.ts:91-99` |
| Não reconectar o que já está a reconectar | só age em `CLOSED`; em `CONNECTING` deixa a nativa trabalhar | `sse.ts:110-121` |

Um `open` limpo repõe o contador a zero (`sse.ts:106-109`).

### A24 · Leitor de frames SSE por `fetch` — o **outro** caminho (`adapters.ts`) 🟢

O `sseAdapter` **não** usa `EventSource`: lê o corpo com `fetch` em streaming, o que
lhe permite cabeçalhos e autenticação próprios.

```mermaid
flowchart TD
  A["reader.read()"] --> B["buf += decode(value, stream:true); \\r\\n → \\n"]
  B --> C{"existe \\n\\n no buffer?"}
  C -- sim --> D["corta o frame"]
  D --> E["por linha: data: acumula · id: → lastId · retry: → clampRetry"]
  E --> F{"houve data:?"}
  F -- não --> C
  F -- sim --> G["tenta JSON.parse; falhando, devolve a string crua"]
  G --> H[yield]
  H --> C
  C -- não --> I{"buf > maxBufferBytes (1 MiB)?"}
  I -- sim --> J["lança: frame excedeu N bytes sem fronteira (M7)"]
  I -- não --> A
```

No fim de cada ligação, com `reconnect` ligado:
`ceil = min(retryMs * 2^attempt, maxRetryMs)` e
`delay = minRetryMs + random() * (ceil - minRetryMs)` — ***full jitter***, para
descorrelacionar clientes que reconectam ao mesmo tempo.

### A25 · `resource`: geração e aborto (`resource.ts:40-82`) 🟢

```
run():  my = ++gen · aborta o controller anterior · novo AbortController
        então/erro:  if (my !== gen || outer.aborted) return   ← resposta velha não escreve
dispose: gen++ e aborta
```

O `outer` cancela o recurso inteiro (refetch, desmontagem); o timeout por tentativa
cancela **uma** tentativa e é repetido enquanto houver orçamento.

### A26 · `liveSignal`: negociação de capacidade (`live.ts:54-92`) 🟢

```mermaid
flowchart TD
  A["liveSignal(transport, m, req, opts)"] --> B{"transport.caps.serverStream?"}
  B -- sim --> C["for await do serverStream; cada valor: untrack(value.set(v))"]
  B -- não --> D["poll imediato + setInterval(pollMs, omissão 2000)"]
  C --> E["guarda de geração: if (my !== gen) return"]
  D --> E
  E --> F["effect(() => { readReq(); untrack(start) }) ← re-subscreve quando o req muda"]
  F --> G["onCleanup(stop): aborta e limpa o intervalo"]
```

Uma única API serve stream nativo e sondagem; **a aplicação não sabe qual está a correr**.

## Fluxos Alternativos

- **Stream num adaptador que não o suporta:** `restAdapter`/`connectAdapter` lançam `unimplemented`.
- **Descritor sem `wire`:** o `restAdapter` aplica as omissões de R53 (verbo, caminho, corpo).
- **WebSocket:** a credencial vai como **primeiro frame**; o servidor tem de validar antes de emitir seja o que for.
- **`retry: 0` do servidor:** fixado em 250 ms.
- **`idempotent: false` num `resource`:** sem repetição, mas o timeout por tentativa continua a cancelar.

## Dependências

- **`@dxjs/core`** — signals e posse (`resource` e `liveSignal` atam-se ao dono). 🟢
- Nada mais. Os IDL (`openapi`, `proto`, `soap`) e o `edge` dependem **deste**, nunca o contrário. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Porta + adaptadores (hexagonal na fronteira de transporte) | `port.ts:1-7` · ADR 0001 | 🟢 |
| Auth/retry/tracing como **interceptores**, não como código de adaptador | `port.ts:111-115` | 🟢 |
| Repetição condicionada por idempotência, não por código de estado apenas | `rest.ts:12-17, 102-106` | 🟢 |
| Cancelamento do chamador distinto do timeout por tentativa | `retry.ts:21-27` | 🟢 |
| Cursor de retoma **próprio**, porque o browser proíbe o cabeçalho | `sse.ts:9-18` | 🟢 |
| Dois caminhos de SSE (EventSource e `fetch`), por razões técnicas distintas | `sse.ts` vs `adapters.ts:127-131` | 🟢 |
| *Full jitter* em vez de *backoff* puro | `adapters.ts:233-239` | 🟢 |
| Guarda de geração em vez de cancelamento cooperativo para o estado | `resource.ts`, `live.ts` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `gen` / `my` | `resource`, `liveSignal` | Incrementa a cada corrida; resposta com `my !== gen` é descartada |
| `AbortController` | `resource` | O anterior é abortado a cada nova corrida |
| `topicLastId` | `createLiveSource`, por tópico | Último id dobrado; ignora a redelivery |
| contador de reconexões | `createLiveSource` | `0` após `open` limpo; cresce a cada falha antes de abrir |
| `buf` | leitor de frames | Acumula até à fronteira `\n\n`; tecto 1 MiB |
| `value` | `liveSignal` | Signal escrito sob `untrack` |

## Observabilidade

Não emite registos. A via de observação prevista é o **interceptor de tracing** sobre
a porta (R39): quem quiser observar, empilha um interceptor — e passa a observar
**todos** os adaptadores de uma vez. 🟢

## Riscos e Lacunas

- 🔴 **F15 — O portão H4 protege `options.auth`, mas não a credencial que passa pelo adaptador.** A ordem no `rest.ts` é: anexar o bearer **se** a origem for de confiança → `Object.assign(headers, options.headers())` → `Object.assign(headers, opts.headers)`. O `restAdapter` constrói `authorization` a partir de `ctx.auth` e entrega-o em `opts.headers`, **fundido sem passar pela verificação**. Um `wire.http.path` absoluto para outra origem levaria o bearer consigo. A exploração depende de quem escreve os descritores — normalmente codegen de confiança — por isso **não é vulnerabilidade, é guarda incompleta**. Merece teste e decisão. (`rest.ts:135-139`, `adapters.ts:45-53`)
- 🟡 **F16 — Duas retomas diferentes para o mesmo problema:** o `sseAdapter` manda `last-event-id` como **cabeçalho** (pode, porque usa `fetch`); o `createLiveSource` manda `?lastEventId=` como **parâmetro** (tem de, porque usa `EventSource`). Um servidor que só saiba um dos dois **perde eventos pelo outro caminho, em silêncio**. A spec do backend tem de exigir os dois. (`adapters.ts:169-170` vs `sse.ts:100-104`)
- 🟡 **F17 — O `backoffDelay` do `resource` não recebe o sinal.** No `rest.ts` a espera é interrompível; no `resource.ts` é chamada **sem** sinal, logo o `setTimeout` fica pendente até ao fim mesmo depois de desmontar. A guarda de geração impede a escrita; o temporizador sobrevive. (`resource.ts:62` vs `rest.ts:161,172`)
- 🟡 **F18 — A sondagem do `liveSignal` não leva sinal de aborto:** `transport.unary(m, r, { ...opts.ctx })` não inclui `controller.signal`, ao contrário do caminho de stream. Um `stop()` limpa o intervalo mas deixa o pedido em voo terminar. (`live.ts:75` vs `:61`)
- 🟡 **F19 — `unary` do adaptador in-process aceita um `AsyncIterable` em silêncio:** `(await find(m)(req, ctx)) as Res` não distingue um manipulador que devolva stream. Um erro de configuração do duplo de teste passa por valor válido. (`adapters.ts:288-291, 267-270`)
