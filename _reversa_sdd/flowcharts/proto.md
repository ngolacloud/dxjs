# Fluxogramas — módulo `proto`

> Arqueólogo, nível `detalhado`.

## Do descritor do protoc aos descritores da porta

```mermaid
flowchart TD
    A["FileDescriptorJson"] --> B["fromFileDescriptorJson(json)"]
    B --> C{"svc?.name"}
    C -- ausente --> D["serviço SALTADO em silêncio"]
    C -- presente --> E["qualified = package ? package + '.' + name : name"]
    E --> F{"m?.name"}
    F -- ausente --> G["método SALTADO em silêncio"]
    F -- presente --> H["ProtoMethod {name, requestStream, responseStream, idempotencyLevel}"]
    H --> I["input_type e output_type NUNCA são lidos (F117)"]
    H --> J["protoServices(services)"]
    K["ProtoService à mão"] --> J
    J --> L["id = serviço + '.' + método"]
    L --> M["method({id, service, method, kind, wire.grpc, idempotent})"]
    M --> N["methods[id] = descritor"]
    M --> O["bareCount[nome]++ e methods[nome] = descritor"]
    O --> P{"bareCount[nome] > 1?"}
    P -- sim --> Q["delete methods[nome] — fica só o qualificado"]
    P -- não --> R["o nome simples resolve"]
    N --> S["{methods, method(id)}"]
```

## O rebaixamento do tipo, e o que se perde

```mermaid
flowchart TD
    A["RPC do protobuf"] --> B{"responseStream?"}
    B -- sim --> C["kind: serverStream"]
    B -- não --> D["kind: unary"]
    E["requestStream (client streaming)"] --> F["NÃO entra em nenhuma decisão"]
    F --> G["client-stream puro → unary<br/>bidireccional → serverStream"]
    G --> H["e o descritor não guarda nada:<br/>wire.grpc = {service, method} apenas"]
    H --> I["o adaptador não pode saber que tem de enquadrar (F114)"]
```

## As três colisões

```mermaid
flowchart TD
    A["methods: objecto simples {}"] --> B["method('toString') → Object.prototype.toString<br/>em vez de lançar (F113)"]
    C["dois métodos 'Do' no MESMO serviço"] --> D["o 2.º sobrepõe o 1.º em silêncio<br/>e bareCount = 2 poda o nome simples (F115)"]
    E["serviço 'a' + método 'b.c'<br/>serviço 'a.b' + método 'c'"] --> F["ambos dão o id 'a.b.c' — ganha o último (F116)"]
```
