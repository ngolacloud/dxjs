# Mapeamento do legado — módulo `proto`

**Pacote:** `@dxjs/proto@1.5.0` · `packages/proto` · 2 ficheiros, 155 linhas · 1 ficheiro de teste (5 testes).
**Depende de:** `@dxjs/transport` (a função `method`). **É usado por:** ninguém (folha).
**ADR:** `docs/adr/0001-transport-port-and-adapters.md`.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `protoServices` | `proto.ts:72` | serviço(s) → descritores |
| `fromFileDescriptorJson` | `proto.ts:134` | JSON do `protoc`/protobuf-es → o mesmo |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `isIdempotent` | `proto.ts:58` | os dois níveis que contam |
| `bareCount` | `proto.ts:76` | contagem para a poda do nome simples (F115) |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/proto.test.ts` | mapeamento de um serviço (ids, `service`, `method`, `kind`, `wire.grpc`, `idempotent`, chave simples) · `method("nope")` lança · `IDEMPOTENT` conta · chaves simples ambíguas entre dois serviços podadas · normalização de `snake_case` com `package` e `server_streaming` |

**Fora de teste:** F113 a F117, um serviço ou método sem nome, `protoServices([])` e um descritor sem `package`. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Fechar as chaves do protótipo | `proto.ts:74`, `:103-107` | F113; `Object.create(null)` ou um `Map` — mas o campo `methods` é **público** e tipado `Record<string, MethodDescriptor>`, por isso trocar para `Map` é uma quebra; `Object.create(null)` não é |
| Não perder o *client streaming* | `proto.ts:81-88` | F114; acrescentar `requestStream` ao `wire.grpc` é aditivo e não quebra nada — os adaptadores leem o que conhecem. A alternativa (um `kind` novo na porta) mexe no ADR 0001 e em todos os adaptadores |
| Detectar métodos repetidos | `proto.ts:89-92` | F115; o `bareCount` tem de contar **serviços distintos** por nome, e os ids repetidos têm de ser recusados ou avisados |
| Detectar ids colididos | `proto.ts:80`, `:89` | F116; `if (id in methods) …` antes de escrever |
| Levar os tipos das mensagens | `proto.ts:119-120`, `:144-149` | F117; ou se guardam em `wire.grpc` para o codec, ou se tiram do tipo — declarar e descartar é o pior dos dois |

## Dependentes

**Nenhum** — é uma das 16 folhas. 🟢 medido. É o gémeo do `@dxjs/openapi`: mesma forma pública (`{methods, method(id)}`), e **o mesmo defeito de procura** (F113).
