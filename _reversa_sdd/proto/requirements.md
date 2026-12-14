# `proto` — `@dxjs/proto`

> **Unit:** módulo `proto` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «**SCOPE:** this is a service MAP, not a wire codec. We do NOT serialize protobuf messages
> here.» 🟢 `proto.ts:19-20`

O âmbito está declarado com uma honestidade que convém registar: o pacote traduz descritores
de serviço em `MethodDescriptor`s da porta **e mais nada**. A codificação do *payload* é do
codec de quem chama (protobuf-es), ligado ao `grpcNativeAdapter` ou ao `connectAdapter`, que
leem o `wire.grpc` produzido aqui. **É o gémeo do `@dxjs/openapi`** — mesma forma
(`{methods, method(id)}`), outro protocolo. 🟢

`packages/proto` · 2 ficheiros, 155 linhas · 1 ficheiro de teste (5 testes) · depende de
`@dxjs/transport` · **ninguém o usa**: nenhum pacote, nenhum exemplo, nenhum e2e; nas docs só
é mencionado. Folha. 🟢 medido

## Responsabilidades

- Normalizar um `FileDescriptorJson` (do `protoc`/protobuf-es) em `ProtoService[]`. 🟢
- Produzir um `MethodDescriptor` por serviço × método, com `wire.grpc`. 🟢
- Oferecer uma chave de conveniência pelo nome simples, podada quando é ambígua. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R230 | **O id é `Serviço.Método`**, com o serviço qualificado pelo `package` quando existe | 🟢 |
| R231 | **`wire.grpc = {service, method}`** é tudo o que o adaptador recebe para endereçar o RPC; a aplicação nunca lê o `wire` | 🟢 |
| R232 | **`serverStream` só quando `responseStream`**; tudo o resto é `unary`, *client stream* incluído | 🟢 |
| R233 | **Idempotência:** `NO_SIDE_EFFECTS` e `IDEMPOTENT` contam; `IDEMPOTENCY_UNKNOWN` e a ausência não | 🟢 |
| R234 | **O nome simples é registado e podado se for ambíguo** entre serviços | 🟢 |
| R235 | **`method(id)` lança** `proto: no method "<id>"` para um id desconhecido | 🟢 |
| R236 | **A normalização é tolerante:** serviço ou método sem nome é saltado, campos desconhecidos ignorados | 🟢 |
| R237 | **O `package` é informativo:** é guardado no `ProtoService`, mas o id do serviço é sempre o `name` | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `fromFileDescriptorJson(doc)` | Must | `snake_case` do `protoc`; `package` qualifica o serviço |
| RF-02 | `protoServices(svc \| svc[])` ⇒ `{methods, method(id)}` | Must | Um descritor por serviço × método |
| RF-03 | Id `Serviço.Método` | Must | 🟡 **a concatenação não é injectiva** (F116) |
| RF-04 | `kind` da porta | Must | `serverStream` se `responseStream`; resto `unary` (R232) |
| RF-05 | Rebaixamento documentado de *client stream* | Must | 🔴 **a informação desaparece do descritor** (F114) |
| RF-06 | `idempotent` pelos dois níveis que contam | Must | R233 |
| RF-07 | Chave simples com poda de ambiguidade | Should | 🟡 **`bareCount` conta ocorrências, não serviços** (F115) |
| RF-08 | `method(id)` lança para id desconhecido | Must | 🟡 **falso para chaves do protótipo** (F113) |
| RF-09 | Normalização tolerante | Must | Sem nome ⇒ saltado, em silêncio (R236) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Âmbito | Mapa de serviços, **não** codec | `proto.ts:19-20` | 🟢 |
| Correcção | 🔴 **`client_streaming` não chega ao adaptador; bidireccional é indistinguível de `serverStream`** | `proto.ts:31-37`, `:81-88` (F114, medido) | 🟢 |
| Segurança | 🟡 **`method("toString")` devolve uma função nativa em vez de lançar** | `proto.ts:74`, `:103-107` (F113, medido) | 🟢 |
| Correcção | 🟡 **Método repetido no mesmo serviço: o segundo ganha e o nome simples é podado pela razão errada** | `proto.ts:89-99` (F115, medido) | 🟢 |
| Correcção | 🟡 **Dois ids qualificados podem colidir; o último ganha** | `proto.ts:80`, `:89` (F116, medido) | 🟢 |
| Coerência | 🟡 **`input_type`/`output_type` declarados e descartados** | `proto.ts:119-120` (F117) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um FileDescriptorJson com package "chat" e serviço "Chat"
Quando se normaliza
Então o serviço qualificado é chat.Chat

Dado um método com server_streaming
Quando se mapeia
Então kind é serverStream

Dado um método com client_streaming apenas
Quando se mapeia
Então kind é unary (rebaixamento documentado)
E 🔴 hoje nada no descritor diz que é client stream (F114)

Dado idempotency_level NO_SIDE_EFFECTS ou IDEMPOTENT
Quando se mapeia
Então idempotent é verdadeiro

Dado IDEMPOTENCY_UNKNOWN ou ausência
Quando se mapeia
Então idempotent é falso

Dado dois serviços com um método do mesmo nome simples
Quando se monta o mapa
Então as chaves simples são podadas e os ids qualificados ficam

Dado um id desconhecido
Quando se chama method(id)
Então lança proto: no method "<id>"

Dado method("toString")
Quando se chama
Então 🟡 hoje devolve Object.prototype.toString (F113)

Dado um serviço ou método sem nome
Quando se normaliza
Então é saltado em silêncio
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Mapeamento e `wire.grpc` (RF-01…RF-04, RF-06) | **Must** | É o pacote |
| Informação de *client stream* no `wire` (RF-05) | **Must** | 🔴 quem conduz o enquadramento não tem por onde saber |
| Guarda de chaves de protótipo (RF-08) | Should | 🟡 um `Map` fecha-a numa linha |
| Detecção de colisão (RF-03, RF-07) | Should | 🟡 hoje não há nenhuma |
| Serialização de mensagens | **Won't** | Declarado fora de âmbito |
| Tipo `clientStream` na porta | **Won't** | A porta não o tem; daí o rebaixamento |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `proto.ts:31-37` | tipo `ProtoMethod` e a regra do rebaixamento | 🟢 |
| `proto.ts:58-60` | idempotência | 🟢 teste |
| `proto.ts:74-99` | montagem, chave simples, poda | 🟡 só entre serviços |
| `proto.ts:103-107` | `method(id)` | 🟡 **sem a guarda do protótipo** |
| `proto.ts:119-149` | `fromFileDescriptorJson` | 🟢 teste |

**Não coberto:** chaves do protótipo (F113) · `client_streaming` em qualquer forma, incluindo
bidireccional (F114) · métodos repetidos no mesmo serviço (F115) · colisão entre ids
qualificados (F116) · `input_type`/`output_type` (F117) · serviço ou método sem nome (R236) ·
`protoServices([])` · e um descritor sem `package`. 🟢

## Referências

`code-analysis.md` cap. 19 (R230–R237, F113–F117, A91–A93) ·
[ADR 0001](../../docs/adr/0001-transport-port-and-adapters.md) ·
`_reversa_sdd/openapi/` (o gémeo: F70 é o F116 noutro protocolo; F113 é comum aos dois) ·
`_reversa_sdd/edge/`, `_reversa_sdd/transport/` · `proto/legacy-mapping.md`
