# `proto` — Design Técnico

> **Unit:** módulo `proto` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `fromFileDescriptorJson(doc)` | `FileDescriptorJson` ⇒ `ProtoService[]` |
| `protoServices(svc \| svc[])` | `{methods, method(id)}` |
| `ProtoService` / `ProtoMethod` | Descritores de serviço, escritos à mão ou gerados |

```mermaid
flowchart TD
  A["FileDescriptorJson (protoc / protobuf-es)"] --> B[fromFileDescriptorJson]
  B --> C["por cada service com name"]
  C --> D["qualified = package ? package + '.' + name : name"]
  C --> E["por cada method com name:<br/>requestStream = client_streaming<br/>responseStream = server_streaming<br/>idempotencyLevel = options.idempotency_level"]
  E --> F["input_type e output_type: DESCARTADOS"]
  D --> G["ProtoService[]"]
  E --> G
  G --> H[protoServices]
  I["ProtoService | ProtoService[] à mão"] --> H
  H --> J["por cada serviço × método"]
  J --> K["id = 'Serviço.Método'"]
  K --> L["method({id, service, method, kind, wire.grpc, idempotent})"]
  L --> M["methods[id] = descritor"]
  L --> N["methods[nome simples] = descritor (provisório)"]
  N --> O["poda: nomes simples com contagem > 1 são apagados"]
  M --> P["{methods, method(id)}"]
  O --> P
```

## Fluxo Principal

### A91 · Tipo da porta a partir do protobuf (`proto.ts:31-37`, `:85`) 🟢

`kind` é `serverStream` quando `responseStream` e `unary` nos restantes casos. O comentário
do `ProtoMethod` descreve a regra inteira: **a porta não tem tipo de *client stream***, por
isso um RPC desses é **rebaixado** ao mais próximo representável — `unary` quando só o pedido
é *stream*, `serverStream` quando é bidireccional. O código faz exactamente isso.

### A92 · Chave simples com poda de ambiguidade (`proto.ts:75-99`) 🟢

Cada método é registado **duas vezes** — com o id qualificado e com o nome simples — e, no
fim, os nomes simples que apareceram mais do que uma vez são apagados, ficando só os
qualificados. É um compromisso explícito entre conveniência e correcção.

### A93 · Normalização tolerante (`proto.ts:128-143`) 🟢

`fromFileDescriptorJson` ignora o que não conhece e salta o que não tem nome — serviço sem
`name` e método sem `name` são descartados **em silêncio**, para um passo de compilação poder
alimentar o mapeamento directamente do `protoc`.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Sem `package` | O id do serviço é o `name` nu (R237) |
| `client_streaming` só | `unary` — 🔴 e nada o regista (F114) |
| Bidireccional | `serverStream` — 🔴 indistinguível de um `serverStream` simples (F114) |
| Nome simples ambíguo entre serviços | Podado; os qualificados ficam (R234) |
| Método repetido no mesmo serviço | 🟡 o segundo ganha, e o nome simples é podado (F115) |
| Id desconhecido | Lança (R235) — 🟡 **excepto chaves do protótipo** (F113) |

## Dependências

**`@dxjs/transport`** (`method`, tipos da porta). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Mapa de serviços, nunca codec | `proto.ts:19-20` | 🟢 |
| Rebaixar *client stream* em vez de alargar a porta | `proto.ts:31-37` | 🟢 |
| Chave simples como conveniência, podada quando ambígua | `proto.ts:91-99` | 🟢 |
| Normalização tolerante, para aceitar a saída do `protoc` | `proto.ts:139`, `:143` | 🟢 |
| `package` informativo, id do serviço pelo `name` | `proto.ts:46-47` | 🟢 |
| Mesma forma do `@dxjs/openapi` | `{methods, method(id)}` | 🟢 |

## Estado Interno

Nenhum entre chamadas: o mapa é construído uma vez e devolvido. 🟢

## Observabilidade

Nenhuma — e as três perdas silenciosas (nome em falta, método repetido, colisão de id) não
deixam rasto. 🟡

## Riscos e Lacunas

- 🔴 **F114 — A informação de *client streaming* desaparece por completo do descritor.** O
  comentário diz que o chamador «must drive client-stream framing through the codec/adapter
  itself», mas o adaptador só recebe `wire.grpc = {service, method}`. **Medido:** um RPC com
  `client_streaming: true` produz
  `{"id":"chat.Chat.Upload","service":"chat.Chat","method":"Upload","kind":"unary","wire":{"grpc":{…}},"idempotent":false}`
  — **nenhum campo diz que é *client stream***; e um RPC **bidireccional** fica indistinguível
  de um `serverStream` simples. O rebaixamento está documentado e é defensável; a **perda**
  não. Quem conduz o enquadramento não tem por onde saber que é preciso conduzi-lo: a única
  fonte da verdade fica no ficheiro `.proto`, fora do caminho. Bastava
  `wire.grpc.requestStream`.
- 🟡 **F113 — O contrato «lança para um id desconhecido» é falso para as chaves do protótipo,
  aqui e no `@dxjs/openapi`.** A procura é `methods[id]` num objecto simples. **Medido no
  `@dxjs/proto`:** `method("toString")`, `method("constructor")`, `method("valueOf")` e
  `method("hasOwnProperty")` devolvem **funções** do `Object.prototype` em vez de lançarem, e
  `method("__proto__")` devolve um objecto. **Medido no `@dxjs/openapi`:** o mesmo, e
  `validator("toString")` devolve `Object.prototype.toString` em vez do validador vazio. É a
  mesma família que a auditoria **L8** fechou no `@dxjs/query` com todo o cuidado (e que foi
  **refutada** no `@dxjs/edge`, onde as chaves levam barra inicial e não colidem): aqui está
  aberta em dois pacotes. O descritor devolvido é uma função nativa, por isso o erro aparece
  longe — no adaptador, ao ler `m.wire`. Um `Map` ou um `Object.create(null)` fecha-a numa
  linha.
- 🟡 **F115 — Um método repetido dentro do mesmo serviço: o segundo sobrepõe o primeiro em
  silêncio, e o nome simples é podado como «ambíguo» havendo um só serviço.** **Medido:**
  `{name: "s.S", methods: [{name: "Do"}, {name: "Do", responseStream: true}]}` ⇒ as chaves
  ficam só `["s.S.Do"]`, `method("Do")` lança, e `s.S.Do` resolve para o **segundo**
  (`serverStream`). O `protoc` não emite duplicados, mas um `ProtoService` escrito à mão ou
  gerado por outra ferramenta sim — e o resultado é um RPC a desaparecer e uma chave de
  conveniência a sumir **pela razão errada**: o `bareCount` conta ocorrências, não serviços
  distintos.
- 🟡 **F116 — Dois ids qualificados podem colidir e o último ganha.** **Medido:** o serviço
  `a` com o método `b.c` e o serviço `a.b` com o método `c` geram ambos o id `a.b.c`; o
  resolvido é o do serviço `a.b`. É o **F70 do `@dxjs/openapi` noutro protocolo**: a
  concatenação com ponto não é injectiva. Nomes de método com ponto são raros, mas o mapa não
  tem **nenhuma** detecção de colisão.
- 🟡 **F117 — `input_type` e `output_type` são declarados e descartados.** O tipo
  `FileDescriptorJson` tem os dois campos e a normalização nunca lhes toca. Coerente com o
  âmbito («service MAP, not a wire codec»), mas então o codec que vai serializar as mensagens
  tem de ir buscar os tipos a outro lado, e quem lê o tipo **acredita que estão a ser usados**.
  É a mesma assimetria do `items`/`nullable` no `@dxjs/openapi`.
