# Fluxogramas — módulo `edge`

> Arqueólogo, nível `detalhado`. Por função: [`edge-nodeListener.md`](edge-nodeListener.md) · [`edge-grpc.md`](edge-grpc.md)

## Dois caminhos, um pacote

```mermaid
flowchart TD
    subgraph HTTP["handler HTTP agnóstico de runtime"]
        A["Request (padrão Web)"] --> B["createEdgeHandler(routes)"]
        B --> C["Response"]
        C --> D["Cloudflare Workers · Deno: directo"]
        C --> E["Node: nodeListener(handler)"]
    end
    subgraph GRPC["cliente gRPC nativo"]
        F["createGrpcChannel({url, keepAlive})"] --> G["node:http2"]
        G --> H["lê TRAILERS — o que o browser não consegue"]
        F --> I["grpcNativeAdapter: a mesma porta Transport (ADR 0001)"]
    end
    J["@dxjs/server"] -. "SSR injectável: o pacote nunca importa um renderizador" .-> B
```

## Porque é que existe um cliente gRPC aqui

```mermaid
flowchart LR
    A["browser"] --> B["fetch não expõe trailers"]
    B --> C["logo: Connect (gRPC-web) pelo @dxjs/transport"]
    D["servidor / edge ao lado do backend"] --> E["node:http2 lê grpc-status e grpc-message"]
    E --> F["gRPC nativo: sem proxy, sem transcodificação"]
```

🟢 `grpc.ts:3-7`

## As guardas do `Host` (L10)

```mermaid
flowchart TD
    A["headers.host"] --> B{"casa HOST_RE?"}
    B -- "não (CRLF, espaço, caminho, userinfo, vazio)" --> C["127.0.0.1"]
    B -- "sim" --> D{"porta ≤ 65535?"}
    D -- "não" --> C
    D -- "sim" --> E["usa o valor"]
    C --> F["origin = proto + '://' + host"]
    E --> F
    G["x-forwarded-proto"] --> H{"=== 'http' ou 'https'?"}
    H -- "não" --> I["http"]
    H -- "sim" --> J["o valor dado"]
    I --> F
    J --> F
```

A porta fora do intervalo tem teste próprio porque passa o teste dos dígitos e faz o `new Request` lançar. 🟢 `test/security-l2-l10-edge-hardening.audit.test.ts:86`
