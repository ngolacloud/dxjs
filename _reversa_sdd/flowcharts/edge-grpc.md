# `createGrpcChannel` — gRPC unário nativo

🟢 `grpc.ts:95-214`

## Aquisição da sessão

```mermaid
flowchart TD
    A["acquire()"] --> B{"keepAlive?"}
    B -- "não" --> C["connect(url) — sessão nova, fechada quando a chamada assentar"]
    B -- "sim" --> D{"pooled existe e não está closed/destroyed?"}
    D -- "sim" --> E["reutiliza a sessão multiplexada"]
    D -- "não" --> F["s = connect(url) · pooled = s"]
    F --> G["s.setMaxListeners(0) — cada chamada em voo põe o seu listener de erro;<br/>multiplexadas passavam o tecto de 10 com aviso espúrio"]
    G --> H["s.on('close'|'error') → se pooled === s, pooled = null"]
```

## O ciclo de uma chamada

```mermaid
sequenceDiagram
    participant C as unary()
    participant S as sessão HTTP/2
    participant B as backend gRPC
    C->>S: request(:method POST, :path /S/M, content-type application/grpc+proto, te trailers)
    C->>B: stream.end(frame(bytes)) — flag 0 + len BE + payload
    B-->>C: 'response' — pode já trazer grpc-status (resposta trailers-only)
    B-->>C: 'data' ×N — chunks acumulados
    B-->>C: 'trailers' — grpc-status / grpc-message
    B-->>C: 'end'
    C->>C: finish(): status = trailerStatus ?? headerStatus
    alt status ≠ "0"
        C-->>C: reject(GrpcError(code, details))
    else corpo vazio
        C-->>C: resolve(Uint8Array vazio)
    else
        C-->>C: resolve(deframe(body))
    end
```

## `finish` — a guarda de idempotência

```mermaid
flowchart TD
    A["finish(fn)"] --> B{"settled?"}
    B -- "sim" --> C["return — o primeiro desfecho ganha"]
    B -- "não" --> D["settled = true"]
    D --> E["fn() — resolve ou reject"]
    E --> F["session.removeListener('error', onSessionError)"]
    F --> G{"keepAlive?"}
    G -- "não" --> H["session.close()"]
    G -- "sim" --> I["deixa viva: os streams por chamada fecham-se sozinhos até ao close()"]
```

Quatro caminhos chamam o `finish`: erro de sessão, erro de stream, *timeout* do prazo e o `end` normal. 🟢 `grpc.ts:132-141`

## O ponto que rebenta (F43)

```mermaid
flowchart TD
    A["listener de 'response' ou 'trailers'"] --> B["m = headers['grpc-message']"]
    B --> C{"definido?"}
    C -- "sim" --> D["decodeURIComponent(String(m))"]
    D --> E{"percentagem válida?"}
    E -- "sim" --> F["mensagem legível"]
    E -- "não (ex. 'falhou 100%')" --> G["URIError: URI malformed"]
    G --> H["lançado DENTRO de um listener de evento, fora de qualquer try"]
    H --> I["excepção não apanhada → o processo cai"]
```

**Medido:** `URIError: URI malformed` em `grpc.ts:172`, com o processo a terminar, em vez de uma rejeição com `GrpcError 9`. 🟢
