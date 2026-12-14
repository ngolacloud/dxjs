# `edge` — `@dxjs/edge`

> **Unit:** módulo `edge` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

Duas coisas que parecem desligadas, com **uma** justificação escrita: **o browser não
consegue ler trailers de HTTP/2**. A `fetch` não expõe API nenhuma para eles, e é por
isso que no browser o dxjs fala Connect; quando corre num servidor ou numa *edge* ao
lado de um backend gRPC, usa este **cliente nativo** — sem proxy e sem transcodificação.

A outra metade é o handler HTTP agnóstico de runtime, com **SSR injectável**: o pacote
**nunca importa um renderizador**; quem renderiza passa o HTML ao `htmlResponse`. É o
que mantém a camada de *edge* leve e desacoplada do `@dxjs/server`. 🟢

`packages/edge` · 4 ficheiros, 452 linhas · 5 ficheiros de teste (**2 são auditorias**) ·
depende de `@dxjs/transport` (só o adaptador) · usado pelo `@dxjs/dev`. 🟢

> **Nota da revisão (F147):** o `package.json` declara também `@dxjs/core`, que **nenhum
> ficheiro importa** — nem em `src/`, nem em `test/`, nem no `dist/index.js` publicado.
> 🟢 medido na Fase 5.

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `grpc.ts` | 226 | cliente gRPC unário nativo sobre `node:http2`, que **lê trailers** |
| `edge.ts` | 147 | handler HTTP agnóstico (Request → Response) e ponte para Node |
| `grpc-adapter.ts` | 56 | o mesmo canal por detrás da porta `Transport` (ADR 0001) |
| `index.ts` | 23 | superfície pública |

## Responsabilidades

- Encaminhar pedidos por `pathname` exacto, em qualquer runtime. 🟢
- Produzir respostas HTML com cabeçalhos de segurança por omissão. 🟢
- Não confiar no `Host` nem no `x-forwarded-proto`. 🟢
- Falar gRPC nativo sobre `node:http2`, lendo `grpc-status` dos trailers. 🟢
- Expor esse canal por detrás da porta `Transport`. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R104 | **SSR é injectável:** o pacote nunca importa um renderizador; recebe HTML já pronto | 🟢 |
| R105 | **Encaminhamento por `pathname` exacto**, sem parâmetros e **sem distinguir método** — quem precisa ramifica dentro do handler. Desconhecido → 404 em `text/plain` | 🟢 |
| R106 | **Cabeçalhos de segurança por omissão** no `htmlResponse` (`nosniff`, `strict-origin-when-cross-origin`), mas **o valor do chamador ganha** — guarda por `has()` (achado L2) | 🟢 |
| R107 | **O `Host` não é digno de confiança:** o que não for uma autoridade simples cai para `127.0.0.1`, e a porta é verificada no intervalo **porque `new Request` lança** (achado L10) | 🟢 |
| R108 | **`x-forwarded-proto` só é honrado se for exactamente `http` ou `https`** — arrays, listas e valores injectados são rejeitados | 🟢 |
| R109 | **Construir o `Request` está dentro de um `try`:** um URL malformado responde 400 em vez de sair como `uncaughtException` | 🟢 |
| R110 | **Só o corpo de métodos com corpo é passado**, e só se tiver bytes | 🟢 |
| R111 | **O canal gRPC é agnóstico de codec:** payloads são **bytes opacos**; o codec vive no adaptador | 🟢 |
| R112 | **O `grpc-status` é lido de dois sítios** — dos trailers (caso comum) e do próprio HEADERS, para respostas *trailers-only* — com **os trailers a ganhar** | 🟢 |
| R113 | **Uma chamada com sucesso e sem corpo é válida** e resolve com um `Uint8Array` vazio | 🟢 |
| R114 | **`deframe` lê só a primeira mensagem:** é um canal unário, e bytes a mais são ignorados | 🟢 |
| R115 | **Sem `keepAlive` abre-se uma sessão por chamada**, fechada quando a chamada assenta; com `keepAlive` reutiliza-se uma, reconectando se cair, e **o `close()` passa a ser obrigatório** (achado L11) | 🟢 |
| R116 | **`setMaxListeners(0)` na sessão em pool:** cada chamada em voo acrescenta o seu listener de erro transitório, e chamadas multiplexadas passavam o tecto de 10 com um aviso espúrio | 🟢 |
| R117 | **O adaptador declara `binary: true` e `serverStream: false`**; pedir streaming lança `transportError("unimplemented")` | 🟢 |
| R118 | **`wire.grpc` pode sobrepor serviço e método** do descritor; na ausência, usa os do próprio descritor | 🟢 |
| R119 | **O `timeoutMs` do `CallCtx` vira o `deadlineMs` do canal** | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createEdgeHandler(routes)`: `Request` → `Response` | Must | Corre em Workers e Deno directamente; em Node pela ponte |
| RF-02 | `htmlResponse(html, {csp})` com cabeçalhos por omissão | Must | O valor do chamador **ganha** (guarda por `has()`) |
| RF-03 | `originFromHeaders`: autoridade válida ou `127.0.0.1` | Must | CRLF, espaços, caminho, *userinfo* e vazio caem no loopback |
| RF-04 | Porta validada no intervalo (≤ 65535) | Must | Cinco dígitos passam o teste de dígitos e fazem `new Request` **lançar** |
| RF-05 | `x-forwarded-proto` exactamente `http`/`https` | Must | Qualquer outra coisa ⇒ `http` |
| RF-06 | `toWebRequest` dentro de `try`, com 400 em falha | Must | Nunca `uncaughtException` |
| RF-07 | Enquadramento gRPC: byte 0 identity, 4 bytes big-endian, payload | Must | `deframe` valida `< 5 bytes` e corpo truncado, ambos com `GrpcError 13` |
| RF-08 | Chamada unária com leitura de trailers | Must | Trailers ganham ao HEADERS; `status ≠ "0"` ⇒ `GrpcError` |
| RF-09 | `deadlineMs` arma `stream.setTimeout` ⇒ `GrpcError 4` | Must | 🟡 **sem** `grpc-timeout` para o servidor (F46) |
| RF-10 | `finish` idempotente | Must | Corre uma vez, remove o listener de erro, fecha a sessão se não houver pool |
| RF-11 | Adaptador atrás da porta, com `wire.grpc` e `timeoutMs` | Should | Streaming ⇒ `unimplemented` |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | `Host` e `x-forwarded-proto` saneados (L10) | `edge.ts:62-78` | 🟢 |
| Segurança | Cabeçalhos de segurança por omissão (L2) | `edge.ts:37-39` | 🟢 |
| Segurança | 🟡 **Sem `csp`, não há defesa de *clickjacking*** | `edge.ts:34-41` (F47) | 🟢 |
| Disponibilidade | `try` à volta da construção do `Request` | `edge.ts:123-133` | 🟢 |
| Disponibilidade | 🔴 **Um `grpc-message` com `%` solto derruba o processo** | `grpc.ts:168-180` (F43) | 🟢 |
| Memória | 🟡 **Corpo do pedido sem tecto** | `edge.ts:115-122` (F45) | 🟢 |
| Performance | 🔴 **A resposta é bufferizada por inteiro: o streaming desaparece em Node** | `edge.ts:134-140` (F42) | 🟢 |
| Performance | Tecto de **3072 B** gzip | `scripts/size.mjs:32` | 🟢 |
| Empacotamento | 🟡 **`@dxjs/core` é declarado como dependência de execução e nunca é importado** | `package.json` vs `src/` (F147, medido) | 🟢 |
| Correcção | `setMaxListeners(0)` evita aviso espúrio com multiplexagem | `grpc.ts:107-111` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um Host com CRLF ou com porta de cinco dígitos
Quando se constrói a origem
Então a origem é http://127.0.0.1

Dado x-forwarded-proto: "https, http"
Quando se constrói a origem
Então o protocolo é http (a lista é rejeitada)

Dado um URL malformado que escape à guarda
Quando o nodeListener corre
Então responde 400, sem uncaughtException

Dado um caminho não registado
Quando o handler corre
Então 404 em text/plain

Dado uma resposta gRPC trailers-only com grpc-status 5
Quando a chamada assenta
Então rejeita com GrpcError 5

Dado uma resposta gRPC com sucesso e corpo vazio
Quando a chamada assenta
Então resolve com um Uint8Array vazio

Dado um frame gRPC com menos de 5 bytes
Quando se chama deframe
Então lança GrpcError 13 "short gRPC frame"

Dado keepAlive ligado e a sessão a cair
Quando chega a chamada seguinte
Então é aberta uma sessão nova, de forma transparente
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Saneamento de `Host`/proto e `try` (RF-03…RF-06) | **Must** | São L2 e L10 |
| Enquadramento e trailers (RF-07, RF-08) | **Must** | É a razão de existir do pacote |
| `finish` idempotente (RF-10) | **Must** | Sem ele, sessões e listeners acumulam |
| Handler e `htmlResponse` (RF-01, RF-02) | **Must** | É a superfície de *edge* |
| Adaptador na porta (RF-11) | Should | Há a alternativa de usar o cliente directamente |
| `deadlineMs` (RF-09) | Should | Protege o cliente; 🟡 não o servidor |
| Importar um renderizador | **Won't** | SSR é injectável por desenho (R104) |
| Encaminhamento por método ou por padrão | **Won't** | Por `pathname` exacto; ramificar é do handler (R105) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `edge.ts` | `createEdgeHandler`, `htmlResponse`, `originFromHeaders`, `toWebRequest`, `nodeListener` | 🟢 |
| `grpc.ts` | `unary`, `frame`, `deframe`, `acquire`, `finish`, `GrpcError` | 🟢 |
| `grpc-adapter.ts` | adaptador da porta | 🟢 |
| `test/*` | 5 ficheiros, 2 auditorias (L2/L10, L11) | 🟢 |

## Referências

`code-analysis.md` cap. 9 (R104–R119, F42–F47, A50–A53) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) ·
[ADR 0011](../adrs/0011-resiliencia-do-streaming-por-fronteira.md) (F42 anula-a em Node) ·
`integrations.md` §1.3 · `edge/legacy-mapping.md`
