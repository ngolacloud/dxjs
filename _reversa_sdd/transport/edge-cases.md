# `transport` — Casos Extremos

> **Unit:** módulo `transport` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Repetição e idempotência

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | `POST` + 503, sem `Idempotency-Key` e sem `idempotent: true` | **Zero** repetições: `maxRetries = 0`. Uma tentativa perdida pode já ter escrito | 🟢 |
| EC-02 | `POST` com `Idempotency-Key` | Repete: o servidor desduplica | 🟢 |
| EC-03 | `PUT` com `{ idempotent: false }` | **Não** repete, apesar de o método ser idempotente: a opção explícita ganha | 🟢 |
| EC-04 | `GET` + 404 / 403 / 400 | Nunca repete (4xx ≠ 429, 408) | 🟢 |
| EC-05 | `GET` + 429 ou 408 | Repete | 🟢 |
| EC-06 | Aborto do chamador a meio de uma repetição | **Final**: nem repete nem engole o erro (R42) | 🟢 |
| EC-07 | Timeout por tentativa | **Repetível**, ao contrário do aborto do chamador — é a distinção do `attemptSignal` | 🟢 |

## Credencial

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-08 | URL relativo | Confiável: é a origem da aplicação ⇒ bearer anexado | 🟢 |
| EC-09 | URL absoluto, `baseUrl` absoluta, origens **diferentes** | Bearer **não** anexado (H4) | 🟢 |
| EC-10 | URL absoluto **sem** `baseUrl` absoluta | Tratado como **não** confiável | 🟢 |
| EC-11 | 🔴 `authorization` vindo de `ctx.auth` pelo `restAdapter`, com `wire.http.path` absoluto | Fundido em `opts.headers` **depois** da verificação ⇒ a guarda não o vê (F15) | 🟢 |
| EC-12 | WebSocket | Credencial no **primeiro frame**, nunca em cabeçalho; o servidor tem de validar antes de emitir (M9) | 🟢 |

## SSE e reconexão

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-13 | `readyState === CONNECTING` | **Não** abre ligação nova: a nativa está a tratar e envia o `Last-Event-ID` sozinha | 🟢 |
| EC-14 | `readyState === CLOSED` | Abre uma nova com `?lastEventId=<último aplicado>` | 🟢 |
| EC-15 | Retoma **inclusiva** (o servidor reenvia o último evento) | O tópico ignora o id já dobrado ⇒ não conta duas vezes (R51) | 🟢 |
| EC-16 | Falhas consecutivas antes de abrir | `base * 2^n`, com tecto `maxReconnectDelay`; desiste ao fim de `maxReconnectAttempts` | 🟢 |
| EC-17 | `open` limpo após várias falhas | Contador a **zero**: uma falha posterior recomeça o *backoff* | 🟢 |
| EC-18 | `retry: 0` enviado pelo servidor | Fixado em `minRetryMs` (250 ms): sem ciclo quente (M6) | 🟢 |
| EC-19 | Frame sem `\n\n` que passa de 1 MiB | **Lança**, em vez de esgotar a memória (M7) | 🟢 |
| EC-20 | `data:` que não é JSON válido | Devolve a *string* crua, sem lançar | 🟢 |
| EC-21 | Corpo com `\r\n` | Normalizado para `\n` antes de cortar frames | 🟢 |
| EC-22 | 🟡 Servidor que só aceita **cabeçalho** `last-event-id` | O `createLiveSource` (parâmetro) **perde eventos em silêncio** — e vice-versa (F16) | 🟢 |
| EC-23 | Stream a morrer a meio | Medido no `@dxjs/seiva`: `hits` congela, **uma** abertura, e o handle fica só com `stop` | 🟢 |

## Estado reactivo

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-24 | Duas buscas de `resource`, a primeira mais lenta | Só a segunda escreve: `my !== gen` descarta a velha (A25) | 🟢 |
| EC-25 | `dispose` do `resource` durante uma espera de *backoff* | A guarda de geração impede a escrita, **mas o `setTimeout` sobrevive** (F17) | 🟢 |
| EC-26 | `stop()` do `liveSignal` em sondagem | O intervalo é limpo, **mas o pedido em voo termina** (F18) | 🟢 |
| EC-27 | `req` reactivo do `liveSignal` muda | O `effect` re-subscreve; `start` corre sob `untrack` | 🟢 |
| EC-28 | Transporte **sem** `caps.serverStream` | `liveSignal` sonda de 2 000 em 2 000 ms e a aplicação não distingue (R50) | 🟢 |

## Adaptadores

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-29 | `serverStream` no `restAdapter` ou no `connectAdapter` | Lança `unimplemented` | 🟢 |
| EC-30 | Descritor sem `wire` no `restAdapter` | Omissões de R53: verbo por `idempotent`, caminho `/{service}/{method}`, corpo só fora de `GET`/`HEAD`/`DELETE` | 🟢 |
| EC-31 | 🟡 Manipulador in-process que devolve `AsyncIterable` a um `unary` | Aceite **em silêncio** (`as Res`): um erro de configuração passa por valor válido (F19) | 🟢 |
| EC-32 | `method({id: "a.b.c"})` | Parte pelo **último** ponto: serviço `a.b`, método `c` | 🟢 |
| EC-33 | Códigos gRPC **numéricos** vindos do `@dxjs/edge` | O `@dxjs/seiva` classifica por *string* ⇒ `code: 7` dá `kind: "unknown", retryable: false`. Fronteira nunca exercitada (D-L3) | 🟢 |

## O que isto implica para quem reimplementa

1. **EC-01 é o caso que mais custa esquecer:** repetir um `POST` parece inofensivo até duplicar uma encomenda.
2. **EC-13/EC-14 é a distinção que define o `createLiveSource`** — reconectar em `CONNECTING` martela o servidor **e** perde o `Last-Event-ID` nativo.
3. **EC-22 é um requisito do backend, não do cliente:** a spec do servidor tem de aceitar as duas formas de retoma.
4. **EC-11 e EC-33 são as duas fronteiras por fechar** deste módulo — uma de segurança, outra de classificação de erro.
