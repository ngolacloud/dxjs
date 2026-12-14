# `seiva` — `@dxjs/seiva`

> **Unit:** módulo `seiva` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «maps the Seiva error envelope to a structured SeivaError (field errors, scope/BOLA,
> optimistic concurrency) and turns command-bus events into @dxjs/query invalidation —
> **over any adapter (remote or embedded)**» 🟢 `package.json`

É o perfil de um *backend* concreto sobre a porta `Transport`: **não acrescenta protocolo
nenhum, só tradução.** Duas peças independentes uma da outra — um normalizador de erros e
uma ponte de eventos para invalidação de cache.

A tese do ADR 0001 é que a mesma aplicação corre sobre qualquer adaptador, e **o 5.º teste
prova-a de forma verificável**: a mesma função `createAccount` corre sobre `restAdapter`
(com um `fetch` falso a devolver 422) e sobre `embeddedAdapter` (com o despachante do
hospedeiro a lançar o mesmo envelope em processo), e o `SeivaError` que sai é
indistinguível — mesmo `kind`, mesmos `fields`. 🟢 `test/seiva.test.ts:101-149`

`packages/seiva` · 3 ficheiros, 236 linhas · 1 ficheiro de teste (5 testes, 155 linhas) ·
depende de `@dxjs/core`, `@dxjs/transport` e `@dxjs/query` (este **só em tipos**) · nenhum
pacote o importa, mas o `examples/seiva-console` usa-o. 🟢

## Responsabilidades

- Normalizar qualquer valor lançado num `SeivaError` estruturado. 🟢
- Converter eventos do barramento de comandos em invalidação de cache. 🟢
- Fazer as duas coisas **sobre qualquer adaptador**, remoto ou embutido. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R196 | **Nove `kind` de erro:** `validation` `unauthorized` `forbidden` `conflict` `not-found` `rate-limit` `server` `network` `unknown` | 🟢 |
| R197 | **Mapa de estado HTTP → `kind`:** 400/422 validação · 401 não autenticado · 403 proibido · 404 inexistente · 409/412 conflito · 429 limite · ≥500 servidor · **tudo o resto `unknown`** | 🟢 |
| R198 | **Só `server` e `rate-limit` são retentáveis** no caminho HTTP e no Connect/gRPC; na rede, só o `TypeError` | 🟢 |
| R199 | **O 412 conta como conflito** — é a concorrência optimista (`If-Match`) a chegar ao utilizador com o mesmo `kind` do 409 | 🟢 |
| R200 | **O 403 é tratado como «scope/BOLA»**, distinto do 401: autenticado mas sem âmbito | 🟢 |
| R201 | **O `traceId` é lido de `trace_id` ou `traceId`**, para correlação com o suporte | 🟢 |
| R202 | **O `code` vem de `code` ou, na falta dele, de `type`** (o campo do RFC-9457) | 🟢 |
| R203 | **`toSeivaError` é idempotente** — um `SeivaError` entra e sai igual | 🟢 |
| R204 | **O interceptor cobre as duas chamadas da porta** (`unary` e `serverStream`) e propaga `caps` sem tocar | 🟢 |
| R205 | **A subscrição de eventos está presa ao *owner*:** `onCleanup(stop)` aborta no *dispose* | 🟢 |
| R206 | **A invalidação não é esperada:** `void client.invalidate(key)` — a ordem entre chaves não é garantida e um erro não é observado | 🟢 |
| R207 | **O pedido de abertura da stream é `{}` por omissão** | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `toSeivaError(e)` com reconhecimento por `name` | Must | `SeivaError` → `HttpError` → `ConnectError`/`GrpcError` → `AbortError`/`TypeError` → resto |
| RF-02 | `kindFromStatus` | Must | A tabela de R197 |
| RF-03 | `extractFields` nas três formas | Must | `fields`, `errors` (RFC-9457), `invalid[]`; array ⇒ a **primeira** mensagem |
| RF-04 | Mensagem: `detail` → `message` → `title` → `HTTP <status>` | Must | Corpo string é a própria mensagem |
| RF-05 | `retryable` só em `server` e `rate-limit` | Must | R198 |
| RF-06 | `traceId` e `code` com os dois nomes cada | Must | R201, R202 |
| RF-07 | `seivaErrors(): Interceptor` | Must | Converte no limite da porta, nas duas chamadas |
| RF-08 | `liveInvalidation(transport, método, client, toKeys)` | Must | `AbortController`; `onCleanup(stop)`; devolve `{stop}` |
| RF-09 | Códigos gRPC reconhecidos | Must | 🔴 **o `GrpcError` do próprio monorepo nunca casa** (F89) |
| RF-10 | Distinguir erro de rede de erro de programação | Must | 🔴 **hoje um `TypeError` de *bug* vira «rede retentável»** (F90) |
| RF-11 | Saber que a stream morreu | Should | 🔴 **não há `onError`, estado nem reconexão** (F91) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Portabilidade | O mesmo erro sobre REST e embutido | `test:101-149` | 🟢 medido |
| Correcção | 🔴 **`CONNECT_KIND` tem chaves em texto; o `@dxjs/edge` produz `code: number`** | `error.ts:53-65` vs `edge/src/grpc.ts:38-40` (F89, medido) | 🟢 |
| Correcção | 🔴 **`TypeError` de programação ⇒ `network`, `retryable: true`** | `error.ts:143-149` (F90, medido) | 🟢 |
| Disponibilidade | 🔴 **Stream morta = silêncio; a UI mostra dados velhos para sempre** | `events.ts:40-49` (F91, medido) | 🟢 |
| Correcção | 🟡 **`onCleanup` fora de um *owner* é no-op silencioso** | `events.ts:51` vs `core/src/graph.ts:400-402` (F92) | 🟢 |
| Correcção | 🟡 **`fields: {}` esconde `errors` preenchido** | `error.ts:71-79` (F93, medido) | 🟢 |
| Robustez | 🟡 **Qualquer objecto com `name: "SeivaError"` passa sem verificação** | `error.ts:110` (F94, medido) | 🟢 |
| Correcção | 🟡 **408 e 425 não são retentáveis aqui** | `error.ts:41-49` (F95, medido) | 🟢 |
| Empacotamento | 🟡 **`@dxjs/query` e `@dxjs/transport` são dependências de execução usadas só em tipos** | `events.ts:7`, `error.ts:7`, `dist/index.js` (F96, medido) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um 422 com fields
Quando se normaliza
Então kind é validation, fields vêm preenchidos e retryable é falso

Dado um 412
Quando se normaliza
Então kind é conflict (concorrência optimista)

Dado um 403
Quando se normaliza
Então kind é forbidden, distinto de unauthorized

Dado um 503
Quando se normaliza
Então kind é server e retryable é verdadeiro

Dado um corpo com errors do RFC-9457 e mensagens em array
Quando se extraem os campos
Então fica a primeira mensagem de cada

Dado um SeivaError já normalizado
Quando se normaliza outra vez
Então sai igual

Dado o mesmo envelope 422 sobre restAdapter e embeddedAdapter
Quando a mesma função corre nos dois
Então os SeivaError são indistinguíveis

Dado um GrpcError com code 7 vindo do @dxjs/edge
Quando se normaliza
Então 🔴 hoje sai unknown e não retryable (F89)

Dado um TypeError de programação
Quando se normaliza
Então 🔴 hoje sai network e retryable (F90)

Dado que a stream de eventos rebenta
Quando a aplicação continua
Então 🔴 hoje nada é invalidado e ninguém é avisado (F91)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Normalização HTTP (RF-01…RF-06) | **Must** | É dois terços dos testes |
| Interceptor na porta (RF-07) | **Must** | É como o pacote se liga |
| Códigos gRPC (RF-09) | **Must** | 🔴 é o caso central a falhar |
| Separar *bug* de rede (RF-10) | **Must** | 🔴 marca um defeito como seguro de repetir |
| Sinal de stream morta (RF-11) | **Must** | 🔴 a promessa é «sem polling» |
| `@dxjs/query` como `peerDependencies` | Should | 🟡 F96 |
| Protocolo próprio | **Won't** | Só tradução, por desenho |
| Retentativa própria | **Won't** | `retryable` é informação; quem repete é a camada de cima |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `error.ts:41-50` | `kindFromStatus` | 🟢 — 🟡 sem 408/425 |
| `error.ts:53-65` | `CONNECT_KIND` | 🔴 **testado com a forma errada** |
| `error.ts:67-93` | `extractFields`, mensagem | 🟡 sem `invalid[]` nem precedência |
| `error.ts:109-153` | `toSeivaError` | 🟢 |
| `error.ts:157-174` | `seivaErrors` | 🟢 |
| `events.ts:37-52` | `liveInvalidation` | 🟡 só o caminho feliz |
| `test/seiva.test.ts` | 5 testes, 155 linhas | 🟢 |

**Não coberto:** `GrpcError` com código numérico — **o único que o `@dxjs/edge` produz**
(F89); `TypeError` de programação (F90); a morte da stream (F91); `liveInvalidation` fora de
um *owner* (F92); a precedência `fields`/`errors` (F93); o envelope `{invalid: [...]}`; o
`AbortError`; e os estados 408/425 (F95). 🟢

## Referências

`code-analysis.md` cap. 16 (R196–R207, F89–F96, A79–A82) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) §7 ·
`domain.md` (lacuna **D-L3**: classificação por string vs código numérico) ·
`_reversa_sdd/edge/`, `_reversa_sdd/query/`, `_reversa_sdd/transport/` ·
`seiva/legacy-mapping.md`
