# Mapeamento do legado — módulo `transport`

**Pacote:** `@dxjs/transport@1.5.0` · `packages/transport` · 10 ficheiros, 1 277 linhas · 13 ficheiros de teste · depende só de `@dxjs/core`.
**ADR:** `docs/adr/0001-transport-port-and-adapters.md` — o único do repositório.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createClient` | `packages/transport/src/rest.ts:118` | cliente REST tipado |
| `resource` | `resource.ts:22` | valor assíncrono reactivo, atado ao dono |
| `createLiveSource` | `sse.ts:66` | ligação SSE multiplexada por tópicos |
| `liveSignal` | `live.ts:28` | signal vivo com negociação de capacidade |
| `createConnectClient` | `connect.ts:37` | cliente Connect (gRPC-web) unário |
| `method` | `port.ts:86` | construtor de `MethodDescriptor` |
| `createRpcClient` | `port.ts:127` | fachada tipada sobre a porta |
| `withInterceptors` | `port.ts:113` | composição de interceptores (`reduceRight`) |
| `fromMethod` | `port.ts:138` | cola entre a porta e o `resource()` |
| `transportError` | `port.ts:75` | erro com `code` estável |
| `restAdapter` | `adapters.ts:37` | adaptador REST |
| `connectAdapter` | `adapters.ts:65` | adaptador Connect |
| `sseAdapter` | `adapters.ts:135` | adaptador SSE por `fetch` |
| `wsAdapter` | `ws.ts` | adaptador WebSocket (stream + bidi) |
| `inMemoryAdapter` | `adapters.ts:281` | duplo de teste da porta |
| `embeddedAdapter` | `adapters.ts:266` | delega no `invoke` do hospedeiro |
| `composeTransport` | `adapters.ts:245` | unário de um, stream de outro |
| `attemptSignal` · `backoffDelay` | `retry.ts:23` · `:32` | primitivas de resiliência |
| Tipos | `port.ts:10-121`, `rest.ts:21-56`, `resource.ts:11-19`, `live.ts:11-23`, `sse.ts:34-63`, `ws.ts:17-30` | `Transport`, `MethodDescriptor`, `CallCtx`, `TransportCaps`, `AuthToken`, `MethodKind`, `Interceptor`, `RpcClient`, `TransportError`, `Client`, `ClientOptions`, `RequestOptions`, `HttpError`, `Resource`, `ResourceOptions`, `LiveSignal`, `LiveOptions`, `LiveSource`, `LiveSourceConfig`, `TopicOptions`, `HttpWire`, `Handler`, `InMemoryOptions`, `EmbeddedOptions`, `SseAdapterOptions`, `WsAdapterOptions`, `ResilienceOptions` |

## Internos onde vive a decisão

| Função | Linha | Papel |
|---|---|---|
| `isTrustedOrigin` | `rest.ts:84` | portão H4 do bearer |
| `retriableStatus` | `rest.ts:98` | `>= 500`, `429`, `408` |
| `idempotentMethod` | `rest.ts:102` | `GET`/`HEAD`/`PUT`/`DELETE`/`OPTIONS` |
| `hasHeader` | `rest.ts:108` | detecta `Idempotency-Key` sem distinguir maiúsculas |
| `httpError` | `rest.ts:58` | título de `body.title` (RFC 9457) ou `HTTP <status>` |
| `buildUrl` | `rest.ts:70` | absoluto passa intacto; `undefined` sai da query |
| `scheduleReconnect` · `connect` · `stopReconnect` | `sse.ts:91` · `:101` · `:129` | reconexão com cursor e tecto de tentativas |
| `sleep` | `adapters.ts:115` | espera que acorda no aborto |
| `clampRetry` | `adapters.ts:146` | fixa o `retry:` do servidor entre piso e tecto |
| `resolveAuth` | `adapters.ts:20`, `ws.ts:33` | credencial estática ou preguiçosa |

## Constantes e omissões

| Valor | Onde |
|---|---|
| `NO_STREAM` (todas as capacidades a falso) | `adapters.ts:18` |
| `pollMs` 2 000 ms | `live.ts:82` |
| `reconnectBackoff` 1 000 · `maxReconnectDelay` 30 000 · `maxReconnectAttempts` 10 | `sse.ts:70-72` |
| `minRetryMs` 250 · `maxRetryMs` 30 000 · `maxBufferBytes` 1 MiB | `adapters.ts:145-150` |
| `CLOSED = 2` | `sse.ts:31` |

## Rastreabilidade dos achados

| Achado | Caminho:linha |
|---|---|
| F15 — portão H4 contornado pelos cabeçalhos do adaptador | `rest.ts:135-139` + `adapters.ts:45-53` |
| F16 — duas retomas: cabeçalho vs parâmetro de query | `adapters.ts:169-170` vs `sse.ts:100-104` |
| F17 — `backoffDelay` do `resource` sem sinal | `resource.ts:62` |
| F18 — sondagem do `liveSignal` sem sinal de aborto | `live.ts:75` |
| F19 — `unary` in-process aceita `AsyncIterable` em silêncio | `adapters.ts:288-291` |
