# Mapeamento do legado — módulo `edge`

**Pacote:** `@dxjs/edge@1.5.0` · `packages/edge` · 4 ficheiros, 452 linhas · 5 ficheiros de teste · depende de `@dxjs/transport` (só o adaptador) e de `node:http2`/`node:http` (só por tipos no `edge.ts`).
**ADR:** `docs/adr/0001-transport-port-and-adapters.md` — o `grpcNativeAdapter` é um dos adaptadores da porta.
**Referência de desenho:** `DESIGN.md` §8. 🟢 `index.ts:3`

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createEdgeHandler` | `edge.ts:48` | mapa `pathname → handler`, devolve `FetchHandler` |
| `htmlResponse` | `edge.ts:34` | `Response` de HTML com cabeçalhos de segurança e CSP opcional |
| `nodeListener` | `edge.ts:111` | adapta o `FetchHandler` a `http.createServer` |
| `createGrpcChannel` | `grpc.ts:95` | canal gRPC unário sobre HTTP/2 |
| `grpcNativeAdapter` | `grpc-adapter.ts:40` | o canal por detrás da porta `Transport` |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `HOST_RE` | `edge.ts:65` | autoridade válida: nome ou IPv6 entre `[]`, porta opcional |
| `originFromHeaders` | `edge.ts:67` | a guarda L10 do `Host` e do `x-forwarded-proto` |
| `toWebRequest` | `edge.ts:82` | `IncomingMessage` → `Request` |
| `frame` / `deframe` | `grpc.ts:65` / `:75` | enquadramento com prefixo de comprimento |
| `grpcError` | `grpc.ts:56` | fábrica do `GrpcError` com `code` e `details` |
| `acquire` | `grpc.ts:102` | sessão por chamada ou sessão em pool (L11) |
| `finish` | `grpc.ts:133` | guarda de idempotência dos quatro desfechos |
| `concat` | `grpc.ts:216` | junta os chunks recebidos |

## Cobertura de teste

| Ficheiro | Testes | O que fixa |
|---|---:|---|
| `test/edge.test.ts` | 4 | encaminhamento, 404, `htmlResponse` sem CSP, e um servidor `node:http` real |
| `test/grpc.test.ts` | 2 | ida-e-volta com `grpc-status 0`; `GrpcError` com `.code` num trailer não-zero |
| `test/grpc-adapter.test.ts` | 3 | descritor → canal pelo codec, recurso ao serviço/método do descritor, `serverStream` lança |
| `test/security-l2-l10-edge-hardening.audit.test.ts` | 3 | cabeçalhos por omissão (com sobreposição), `Host` malformado, `x-forwarded-proto` restrito, porta fora do intervalo |
| `test/security-l11-grpc-keepalive.audit.test.ts` | 2 | `keepAlive` reutiliza uma sessão; a omissão abre uma por chamada |

**Nenhum teste exercita o streaming através do `nodeListener`**, nem vários `Set-Cookie`, nem um `grpc-message` malformado — os três achados medidos.

## Onde mexer, se for preciso mexer

| Mudança pretendida | Ficheiro e âncora | Cuidado |
|---|---|---|
| Preservar o streaming em Node | `edge.ts:138` | F42; escrever o corpo pedaço a pedaço (`for await (const c of response.body)` + `res.write`), mantendo o `res.end` no fim e o 500 só se os cabeçalhos ainda não saíram |
| Não perder cookies | `edge.ts:137` | F44; `response.headers.getSetCookie()` existe no Node 18+ e devolve a lista separada |
| Não cair com um `grpc-message` cru | `grpc.ts:172`, `:179` | F43; embrulhar em `try/catch` e usar o valor cru como recurso |
| Limitar o corpo | `edge.ts:115-122` | F45; um tecto obriga a decidir o código de resposta (413) e se é opção ou constante |
| Mandar o prazo ao servidor | `grpc.ts:145-159` | F46; o cabeçalho `grpc-timeout` tem formato próprio (`<número><unidade>`) |

## Dependentes

| Pacote | Como usa |
|---|---|
| `@dxjs/dev` | todo o servidor de desenvolvimento assenta no `createEdgeHandler`, `htmlResponse` e `nodeListener` |

A única outra menção ao pacote no monorepo é um comentário no próprio `edge.ts` a descrever o SSR injectável. 🟢 medido
