# F2 — Servir do servidor e hidratar

> **Units:** `server` · `dom` · `component` · `edge` · **Gerado:** 2026-12-14

## História

> **Como** programador de uma aplicação que tem de aparecer depressa,
> **quero** servir HTML do servidor e ligar-lhe a reactividade no cliente,
> **para** o utilizador ver conteúdo antes de o JavaScript estar pronto.

## Fluxo

```mermaid
sequenceDiagram
  participant B as Browser
  participant E as @dxjs/edge
  participant S as @dxjs/server
  participant D as @dxjs/dom
  B->>E: GET /
  E->>S: renderToString / renderToStream
  S-->>E: HTML com marcadores de hidratação
  E-->>B: Response (streaming em ordem ou fora de ordem)
  B->>D: hydrate(view, host)
  D->>D: segue os marcadores, liga só o que é dinâmico
  Note over S,B: 🔴 F42 — em Node, o nodeListener bufferiza<br/>a resposta inteira: o streaming desaparece
```

## Critérios de Aceitação

```gherkin
Dado uma vista com conteúdo estático e dinâmico
Quando se rende no servidor
Então o HTML sai com marcadores de grão fino (ADR 0010)

Dado esse HTML no cliente
Quando se hidrata
Então só as ligações dinâmicas são criadas, sem recriar o DOM

Dado eventos e refs numa vista servida
Quando se rende no servidor
Então não saem para o HTML (ADR 0009)

Dado uma fronteira de suspensão que falha
Quando o stream continua
Então as outras fronteiras não são afectadas (ADR 0011)

Dado um handler que emite, espera 400 ms e emite
Quando é servido pelo nodeListener em Node
Então 🔴 hoje o primeiro byte só chega aos 442 ms (F42)

Dado uma resposta com dois Set-Cookie
Quando passa pelo nodeListener
Então 🔴 hoje só o último chega ao cliente (F44)
```

## Regras envolvidas

R55–R70 (`server`) · R104–R119 (`edge`) · R23–R30 (`dom`) ·
[ADR 0009](../adrs/0009-eventos-e-refs-sao-exclusivos-do-cliente.md) ·
[ADR 0010](../adrs/0010-hidratacao-de-grao-fino-por-marcadores.md) ·
[ADR 0011](../adrs/0011-resiliencia-do-streaming-por-fronteira.md)

## Notas

🔴 **O F42 anula o ADR 0011 neste caminho.** Todo o trabalho de streaming — em ordem, fora de
ordem, `<dxs-slot>`, piscina de concorrência — existe para o browser pintar cedo; servido pelo
`nodeListener` do `@dxjs/edge`, **nada disso chega ao browser**. É também o caminho que o
`@dxjs/dev` usa. Ver `edge/tasks.md` T-06.
