# `edge` — Design Técnico

> **Unit:** módulo `edge` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Assinatura | Observação |
|---|---|---|
| `createEdgeHandler` | `(routes: Record<string, (req: Request) => Response \| Promise<Response>>)` | Encaminhamento por `pathname` **exacto** |
| `htmlResponse` | `(html: string, { csp? })` | Cabeçalhos de segurança por omissão; o chamador ganha |
| `nodeListener` | `(handler)` | Ponte `IncomingMessage` ↔ `Request`/`Response` |
| `unary` | `(service, method, bytes, opts)` | gRPC nativo; **bytes opacos** |
| `grpcAdapter` | `(opts)` | O mesmo canal atrás da porta `Transport` |

```mermaid
flowchart TD
  subgraph EDGE["edge.ts — runtime-agnostic"]
    A[Request] --> B["createEdgeHandler(routes)"]
    B --> C{"routes[url.pathname]"}
    C -- existe --> D["await route(request)"]
    C -- não --> E["404 text/plain"]
    D --> F[Response]
  end
  F --> G["Cloudflare Workers · Deno — directo"]
  F --> H["Node — nodeListener(handler)"]
  I["@dxjs/server renderToString"] -. "SSR injectável" .-> J["htmlResponse(html, {csp})"]
  J --> F
```

## Fluxo Principal

### A50 · `originFromHeaders` — não confiar no `Host` (`edge.ts:62-80`) 🟢

Um `Host` injectado **envenena o URL do `Request` que todo o resto lê**.

```mermaid
flowchart TD
  A["headers.host"] --> B{"é string?"}
  B -- não --> C["rawHost = ''"]
  B -- sim --> D["HOST_RE: nome (com _, comum em redes de contentores) ou IPv6 entre [], com porta opcional"]
  C --> D
  D --> E{casa?}
  E -- não --> F["host = 127.0.0.1 — CRLF, espaços, caminho, userinfo, vazio"]
  E -- sim --> G{"porta > 65535?"}
  G -- sim --> F
  G -- não --> H["host = rawHost"]
  F --> I[proto]
  H --> I
  I --> J{"x-forwarded-proto é EXACTAMENTE http ou https?"}
  J -- sim --> K[usa-o]
  J -- não --> L["http — rejeita arrays, listas e valores injectados"]
```

A verificação do **intervalo** da porta existe por uma razão concreta e medida: uma
porta de cinco dígitos passa o teste dos dígitos e faz o `new Request` **lançar**
(`:70-73`, `test/security-l2-l10-edge-hardening.audit.test.ts:86`).

### A51 · `nodeListener` (`edge.ts:115-140`) 🟢

```mermaid
flowchart TD
  A["req.on('data')"] --> B["chunks.push — SEM TECTO (F45)"]
  C["req.on('error')"] --> D["400 e end"]
  E["req.on('end')"] --> F["body = Buffer.concat(chunks)"]
  F --> G["try { toWebRequest(req, body) }"]
  G -- lança --> H["400 — rede de segurança (L10)"]
  G -- ok --> I["handler(request)"]
  I -- resolve --> J["statusCode · headers.forEach(setHeader) ← COLAPSA Set-Cookie (F44)"]
  J --> K["await response.arrayBuffer() ← BUFFERIZA TUDO (F42)"]
  K --> L["res.end(buffer)"]
  I -- rejeita --> M["500 se os cabeçalhos ainda não saíram"]
```

### A52 · Enquadramento gRPC (`grpc.ts:64-86`) 🟢

```mermaid
flowchart LR
  subgraph FRAME["frame(payload)"]
    A["byte 0 = 0 (identity, sem compressão)"] --> B["bytes 1-4 = comprimento, big-endian"]
    B --> C["bytes 5+ = o payload"]
  end
  subgraph DEFRAME["deframe(buf)"]
    D{"< 5 bytes?"} -- sim --> E["GrpcError 13: short gRPC frame"]
    D -- não --> F["length = getUint32(1, false)"]
    F --> G{"buf.byteLength < 5 + length?"}
    G -- sim --> H["GrpcError 13: truncated message body"]
    G -- não --> I["buf.slice(5, 5+length) — só a PRIMEIRA mensagem"]
  end
```

Os payloads são **bytes opacos**: o canal não conhece protobuf nenhum, só o
enquadramento e o transporte.

### A53 · O estado de uma chamada unária (`grpc.ts:127-211`) 🟢

```mermaid
flowchart TD
  A["unary(service, method, bytes, opts)"] --> B["session = acquire()"]
  B --> C{keepAlive?}
  C -- não --> D["connect(url) — sessão por chamada, fechada no finish"]
  C -- sim --> E{"pooled vivo?"}
  E -- sim --> F[reutiliza]
  E -- não --> G["liga, guarda, setMaxListeners(0) e arma close/error → drop"]
  B --> H["session.request({:method POST, :path /service/method, content-type application/grpc+proto, te: trailers})"]
  H --> I{deadlineMs?}
  I -- sim --> J["stream.setTimeout → close() e reject(GrpcError 4)"]
  H --> K["recolhe grpc-status/grpc-message de DOIS sítios: 'response' (trailers-only) e 'trailers'"]
  K --> L["stream.on('end') → finish"]
  L --> M["status = trailerStatus ?? headerStatus"]
  M --> N{"status definido e ≠ '0'?"}
  N -- sim --> O["reject(GrpcError(Number(status), message))"]
  N -- não --> P{"corpo vazio?"}
  P -- sim --> Q["resolve(Uint8Array vazio) — sucesso sem payload é válido"]
  P -- não --> R["resolve(deframe(body))"]
```

O `finish` é a **guarda de idempotência**: corre uma vez, remove o listener de erro da
sessão e, sem *pooling*, fecha a sessão.

## Dependências

**`@dxjs/transport`**, e só no adaptador. O `edge.ts` e o `grpc.ts` não dependem de
nada do motor. 🟢

🟡 **F147 — `@dxjs/core` é declarado e nunca importado.** O `package.json` lista
`@dxjs/core` em `dependencies`, mas não há uma única importação dele em `src/`, em `test/`
nem no `dist/index.js` publicado (🟢 medido na revisão). Quem instalar o `@dxjs/edge` traz o
motor reactivo sem precisar dele — num kit que mede orçamentos de tamanho pacote a pacote,
é a mesma forma do F96 do `@dxjs/seiva`, só que aqui a dependência não é usada **nem sequer
em tipos**.

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| gRPC nativo **porque o browser não lê trailers** | `grpc.ts:3-7` | 🟢 |
| SSR injectável: o pacote nunca importa um renderizador | `edge.ts:3-6` | 🟢 |
| `Host` tratado como entrada hostil, com recurso ao loopback | `edge.ts:62-73` | 🟢 |
| Cabeçalhos por omissão com o chamador a ganhar (`has()`) | `edge.ts:37-39` | 🟢 |
| Canal agnóstico de codec | `grpc.ts:9-11` | 🟢 |
| `grpc-status` lido de dois sítios | `grpc.ts:161-189` | 🟢 |
| `setMaxListeners(0)` em vez de limitar chamadas em voo | `grpc.ts:107-111` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `pooled` | `grpc.ts` | Sessão reutilizada com `keepAlive`; `close`/`error` ⇒ `drop` |
| `trailerStatus` / `headerStatus` | por chamada | Recolhidos de dois eventos; os trailers ganham |
| `finish` | por chamada | Idempotente |
| `chunks` | `nodeListener` | 🟡 **sem tecto** (F45) |

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F42 — O `nodeListener` bufferiza a resposta inteira: em Node, o streaming do `@dxjs/server` desaparece.** A ponte faz `Buffer.from(await response.arrayBuffer())` e só depois `res.end(buffer)` — para um corpo em `ReadableStream`, isso **espera pelo último byte**. **Medido:** um handler que emite um pedaço, espera 400 ms e emite outro deu **primeiro byte aos 442 ms e fim aos 443 ms**, com os dois pedaços a chegarem na mesma leitura. Todo o capítulo do streaming — em ordem, fora de ordem, `<dxs-slot>`, piscina de concorrência — existe para o browser pintar cedo; **servido por este `nodeListener`, nada disso chega ao browser**. É também o caminho que o `@dxjs/dev` usa.
- 🔴 **F43 — Um `grpc-message` com uma percentagem solta derruba o processo.** O cabeçalho é passado a `decodeURIComponent` dentro do listener de `response`/`trailers`; um valor como `falhou 100%` lança `URIError: URI malformed` **fora de qualquer `try`** e, por estar num listener de evento, sai como excepção não apanhada. **Medido: o processo morreu** com `URIError` em `grpc.ts:172`, em vez de rejeitar com um `GrpcError`. A especificação manda percent-encoding, mas quem produz a mensagem é o **servidor** — e isto é um caminho de servidor: **cai o processo inteiro, não um pedido**.
- 🔴 **F44 — Vários `Set-Cookie` colapsam num só.** `response.headers.forEach((v, k) => res.setHeader(k, v))`, e `setHeader` **substitui**. **Medido:** uma resposta com `a=1` e `b=2` chegou como `["b=2; Path=/"]` — o primeiro cookie **desapareceu**. Sessão e CSRF em dois cookies é o padrão corrente. A correcção é conhecida: `response.headers.getSetCookie()` + `res.setHeader("set-cookie", lista)`.
- 🟡 **F45 — O corpo do pedido não tem tecto.** Um POST grande esgota a memória do processo. Defensável num servidor de desenvolvimento, menos num pacote que se apresenta como handler que «runs unchanged on … Node».
- 🟡 **F46 — O *deadline* é só do cliente: não vai `grpc-timeout` para o servidor.** O servidor continua a gastar recursos numa chamada que o cliente já desistiu, e o fecho de stream é um sinal mais fraco do que um prazo declarado.
- 🟡 **F47 — Sem `csp`, o `htmlResponse` não protege contra enquadramento.** Põe `nosniff` e `referrer-policy`, mas nem `frame-ancestors` nem `x-frame-options`. O teste da L2 chama-lhes «safe default security headers», o que sugere um conjunto completo.

> **Hipótese refutada, para registo:** supus que `routes[url.pathname]` deixasse um
> caminho como `/toString` cair numa propriedade herdada de `Object.prototype`.
> **Medido: não cai.** As chaves incluem a barra inicial (`/toString`), que não é
> propriedade de `Object.prototype`; os quatro caminhos testados (`/toString`,
> `/constructor`, `/__proto__`, `/inexistente`) devolveram todos **404**. 🟢
