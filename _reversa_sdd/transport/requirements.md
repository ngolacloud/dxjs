# `transport` — `@dxjs/transport`

> **Unit:** módulo `transport` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

A **porta** e os seus adaptadores. É o módulo onde vive o único ADR oficial do
repositório ([ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md)): tudo o
que busca dados — `resource`, `@dxjs/query`, os *submit* do `@dxjs/forms`, um futuro
codegen — depende **só** de `Transport`, nunca de `fetch` nem de um protocolo. 🟢

`packages/transport` · 10 ficheiros, 1 277 linhas · 13 ficheiros de teste · depende só
do `@dxjs/core` · usado por `edge`, `openapi`, `proto`, `soap`, `seiva`. 🟢

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `adapters.ts` | 297 | REST, Connect, SSE, in-memory, embedded, `composeTransport` |
| `rest.ts` | 191 | cliente REST tipado sobre `fetch` |
| `sse.ts` | 186 | `createLiveSource`: uma ligação SSE multiplexada por tópicos |
| `port.ts` | 145 | **a porta**: `Transport`, `MethodDescriptor`, `CallCtx`, `TransportCaps`, interceptores |
| `ws.ts` | 130 | adaptador WebSocket (stream e bidi) |
| `live.ts` | 98 | `liveSignal` com negociação de capacidade |
| `resource.ts` | 89 | valor assíncrono reactivo atado ao dono |
| `connect.ts` | 69 | cliente Connect (gRPC-web) unário |
| `retry.ts` | 44 | primitivas de resiliência partilhadas |
| `index.ts` | 28 | superfície pública |

## Responsabilidades

- Definir e manter o contrato da porta: `unary`, `serverStream`, `caps`. 🟢
- Normalizar qualquer IDL num `MethodDescriptor`. 🟢
- Fornecer seis adaptadores: REST, Connect, SSE, WS, in-memory, embedded. 🟢
- Repetir com portão de idempotência e *backoff*. 🟢
- Não deixar a credencial sair da origem de confiança. 🟢
- Multiplexar SSE por tópicos, com retoma por cursor e três guardas em camadas. 🟢
- Expor estado assíncrono reactivo (`resource`, `liveSignal`) atado ao dono. 🟢
- Compor protocolos (`composeTransport`) e empilhar interceptores. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R39 | **Quem busca dados depende só da porta**; auth, retry e tracing são **interceptores** sobre a porta, logo funcionam igual em qualquer adaptador | 🟢 |
| R40 | **Repetição só com idempotência:** `GET`/`HEAD`/`PUT`/`DELETE`/`OPTIONS`, ou `Idempotency-Key` presente, ou `idempotent: true`. Caso contrário o orçamento é **zero** | 🟢 |
| R41 | **4xx não é repetido** (excepto `429` e `408`); `>= 500` é | 🟢 |
| R42 | **O aborto do chamador é final:** nunca repete, nunca é engolido | 🟢 |
| R43 | **O bearer só viaja para a origem de confiança** (`baseUrl`); sem `baseUrl` absoluto, um URL absoluto é tratado como **não** confiável (achado H4) | 🟢 |
| R44 | **O `resource` é de leitura por omissão** (`idempotent ?? true`); `idempotent: false` suprime a repetição, mas o timeout por tentativa continua a valer — ele só cancela, nunca re-executa (achado M8) | 🟢 |
| R45 | **Resposta atrasada nunca sobrescreve estado mais novo:** guarda de geração no `resource` e no `liveSignal` | 🟢 |
| R46 | **O `retry:` do servidor é respeitado mas fixado** entre 250 ms e 30 000 ms: um `retry: 0` **não** vira ciclo quente (achado M6) | 🟢 |
| R47 | **Frame SSE sem fronteira é limitado a 1 MiB**; acima disso o stream é abortado em vez de esgotar a memória (achado M7) | 🟢 |
| R48 | **Reconexão com *full jitter***, com piso garantido por `minRetryMs` | 🟢 |
| R49 | **No WebSocket a credencial vai sempre, como primeiro frame** (`{type: "authorization", …}`), porque o browser não deixa pôr cabeçalho no *handshake*. **O servidor tem de autenticar esse frame e não emitir nada antes de validar** (achado M9) | 🟢 |
| R50 | **Sem stream nativo, `liveSignal` sonda** de 2 000 em 2 000 ms | 🟢 |
| R51 | **Retoma inclusiva não duplica:** cada tópico ignora o evento cujo `lastEventId` já dobrou | 🟢 |
| R52 | **Só `CLOSED` abre ligação nova;** em `CONNECTING` a `EventSource` nativa trata do assunto e envia o `Last-Event-ID` sozinha | 🟢 |
| R53 | **Omissões do descritor no `restAdapter`:** verbo `GET` se `idempotent`, senão `POST`; caminho `/{service}/{method}`; corpo só em verbos que não sejam `GET`/`HEAD`/`DELETE` | 🟢 |
| R54 | **`composeTransport` junta protocolos:** unário de um adaptador, stream de outro (REST + SSE é o par previsto) | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | A porta expõe `unary`, `serverStream` e `caps` | Must | Nenhum consumidor lê `wire` — só os adaptadores o fazem |
| RF-02 | `method({id})` parte o id pelo **último** ponto: serviço + método; `kind` por omissão `"unary"` | Must | `accounts.create` → serviço `accounts`, método `create` |
| RF-03 | `withInterceptors` com `reduceRight`: **o primeiro da lista é o mais exterior** | Must | A ordem de entrada é a ordem da lista |
| RF-04 | Repetição governada por `canRetry` e `maxRetries` | Must | `POST` sem opt-in ⇒ orçamento zero |
| RF-05 | `attemptSignal(outer, timeout)` compõe os sinais | Must | Aborto do chamador é final; timeout por tentativa é repetível |
| RF-06 | O bearer só é anexado em origem de confiança | Must | URL absoluto para outra origem **não** leva o bearer |
| RF-07 | SSE multiplexado: uma `EventSource` por URL, vários tópicos | Must | O servidor empurra deltas, sem sondagem |
| RF-08 | Retoma por `?lastEventId=` no `createLiveSource`, por cabeçalho `last-event-id` no `sseAdapter` | Must | Ambos os caminhos retomam (ver 🟡 F16) |
| RF-09 | Três guardas de reconexão: não duplicar, não martelar, não reconectar o que já reconecta | Must | `open` limpo repõe o contador a zero |
| RF-10 | Leitor de frames por `fetch` com limite de 1 MiB | Must | Frame sem fronteira ⇒ lança, não esgota a memória |
| RF-11 | `resource`: geração + aborto do controlador anterior | Must | Resposta velha **não** escreve |
| RF-12 | `liveSignal` negoceia capacidade: stream nativo ou sondagem | Must | A aplicação não sabe qual está a correr |
| RF-13 | `liveSignal` re-subscreve quando o `req` reactivo muda | Must | `effect(() => { readReq(); untrack(start) })` |
| RF-14 | `composeTransport` combina unário de um com stream de outro | Should | REST + SSE funciona |
| RF-15 | `inMemoryAdapter` e `embeddedAdapter` com `inProcess: true` e `binary: true` | Should | Duplo de teste e canal do hospedeiro |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Bearer confinado à origem de confiança | `rest.ts:81-94, 135-137` | 🟢 |
| Segurança | Credencial do WS em frame, nunca descartada em silêncio | `ws.ts:23-29` | 🟢 |
| Disponibilidade | Repetição em 5xx/429/408 com *backoff* | `rest.ts:97-100` | 🟢 |
| Disponibilidade | *Full jitter* para descorrelacionar clientes | `adapters.ts:233-239` | 🟢 |
| Disponibilidade | Tecto de 10 tentativas e 30 000 ms por atraso no SSE | `sse.ts:91-99` | 🟢 |
| Escalabilidade | Uma ligação SSE para N tópicos | `sse.ts:1-8` | 🟢 |
| Performance | Tecto de **5120 B** gzip (o maior do motor) | `scripts/size.mjs:30` | 🟢 |
| Robustez | Buffer de frame limitado a 1 MiB | `adapters.ts:213-220` | 🟢 |
| Correcção | Guardas de geração em `resource` e `liveSignal` | `resource.ts:55,60`, `live.ts:65,76` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um POST sem Idempotency-Key e sem idempotent:true
Quando o servidor devolve 503
Então não há nenhuma repetição (orçamento zero)

Dado um PUT e um servidor que devolve 503 duas vezes e depois 200
Quando o pedido corre
Então houve duas repetições com backoff e a terceira teve sucesso

Dado um GET e um servidor que devolve 404
Quando o pedido corre
Então não há repetição nenhuma

Dado um AbortSignal do chamador já abortado
Quando o pedido corre
Então aborta de imediato, sem repetição e sem engolir o erro

Dado baseUrl "https://api.exemplo.ao" e um pedido para "https://outro.ao/x"
Quando o bearer está configurado
Então o cabeçalho authorization NÃO é anexado

Dado uma EventSource em readyState CONNECTING
Quando o watchdog corre
Então não é aberta nenhuma ligação nova

Dado uma EventSource em readyState CLOSED
Quando o watchdog corre
Então é aberta uma ligação nova com ?lastEventId=<último aplicado>

Dado um servidor que manda retry: 0
Quando a ligação cai
Então o atraso é fixado em 250 ms, não em 0

Dado um frame SSE que ultrapassa 1 MiB sem fronteira
Quando o leitor acumula
Então lança, em vez de esgotar a memória

Dado um resource com duas buscas e a primeira mais lenta
Quando ambas resolvem
Então só a segunda escreve o estado

Dado um transporte com caps.serverStream falso
Quando se cria um liveSignal
Então ele sonda de 2000 em 2000 ms e a aplicação não distingue
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| O contrato da porta (RF-01…RF-03) | **Must** | É o ADR 0001; 6 pacotes e toda a aplicação dependem |
| Portão de idempotência (RF-04) | **Must** | Sem ele, repetir um `POST` duplica escritas |
| Composição de sinais (RF-05) | **Must** | Distingue cancelamento final de timeout repetível |
| Bearer confinado (RF-06) | **Must** | É o achado H4 da auditoria |
| SSE multiplexado e guardas (RF-07…RF-10) | **Must** | Caminho vivo de qualquer consola |
| Guardas de geração (RF-11) | **Must** | Sem elas, a resposta velha pinta por cima da nova |
| Negociação de capacidade (RF-12, RF-13) | **Must** | É a promessa de «uma API para stream e sondagem» |
| `composeTransport` (RF-14) | Should | Há a alternativa de usar um adaptador só |
| Adaptadores in-process (RF-15) | Should | Teste e modo embutido |
| Repetir um `POST` sem opt-in | **Won't** | Proibido por desenho (R40) |
| Bearer para origem desconhecida | **Won't** | Proibido por desenho (R43) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `port.ts` | `Transport`, `MethodDescriptor`, `CallCtx`, `TransportCaps`, `method`, `withInterceptors` | 🟢 |
| `rest.ts` | `createClient`, `request`, `idempotentMethod`, `isTrustedOrigin` | 🟢 |
| `adapters.ts` | `restAdapter`, `connectAdapter`, `sseAdapter`, `inMemoryAdapter`, `embeddedAdapter`, `composeTransport` | 🟢 |
| `sse.ts` | `createLiveSource` | 🟢 |
| `ws.ts` | `wsAdapter` | 🟢 |
| `live.ts` | `liveSignal` | 🟢 |
| `resource.ts` | `resource` | 🟢 |
| `retry.ts` | `attemptSignal`, `backoffDelay` | 🟢 |
| `connect.ts` | `createConnectClient` | 🟢 |
| `test/*` | 13 ficheiros | 🟢 |

## Referências

`code-analysis.md` cap. 5 (R39–R54, F15–F19, A20–A27) · `flowcharts/transport*.md` ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) ·
`state-machines.md` M3 e M4 · `integrations.md` · `transport/legacy-mapping.md`
