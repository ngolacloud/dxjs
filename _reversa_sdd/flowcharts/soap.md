# Fluxogramas — módulo `soap`

> Arqueólogo, nível `detalhado`.

## Uma chamada SOAP, de ponta a ponta

```mermaid
sequenceDiagram
    participant A as app
    participant S as soapAdapter
    participant N as rede
    participant B as backend SOAP
    A->>S: unary(descritor, {conta: "123", valor: 50})
    S->>S: opName = wire.soap.operation ?? m.method
    S->>S: assertXmlName(opName) — LANÇA se for injecção
    S->>S: renderParams: por chave, assertXmlName + escapeXml(String(valor))
    S->>S: buildEnvelope(opName, targetNamespace, soapNs, params)
    S->>N: POST endpoint · content-type por versão · SOAPAction só na 1.1
    N->>B: envelope
    B-->>N: resposta (ou Fault)
    N-->>S: texto
    S->>S: !res.ok OU hasFault(texto)?
    alt é falha
        S-->>A: transportError('soap', faultstring / Reason-Text / HTTP n)
    else
        S->>S: codec.decode(method, xml)
        S-->>A: objecto
    end
```

## A guarda M5: valores vs nomes

```mermaid
flowchart TD
    A["o que vai para o envelope"] --> B{"é VALOR ou NOME?"}
    B -- "valor" --> C["escapeXml: & &lt; &gt; \" '"]
    C --> D["entra como texto, sempre seguro"]
    B -- "nome (chave de parâmetro, operação)" --> E{"isXmlName?"}
    E -- "sim" --> F["entra como etiqueta"]
    E -- "não" --> G["transportError — nada sai para a rede"]
    G --> H["um nome é ESTRUTURA: não há escape que o torne seguro"]
```

🟢 `soap.ts:60-69` — «A tag name is structure, not text — it cannot be escaped the way a value can.»

## O codec plano e onde ele pára

```mermaid
flowchart TD
    A["xml completo"] --> B["regex: &lt;Body&gt;(...)&lt;/Body&gt;"]
    B --> C["inner = conteúdo do Body (ou o xml todo se não houver Body)"]
    C --> D["regex com retro-referência: o PRIMEIRO elemento é o invólucro"]
    D --> E["content = conteúdo do invólucro"]
    E --> F["varre filhos: &lt;tag&gt;texto&lt;/tag&gt;"]
    F --> G{"o texto tem outro elemento lá dentro?"}
    G -- "sim" --> H["salta — só folhas"]
    G -- "não" --> I["result[tag] = unescapeXml(texto.trim())"]
    I --> F
    F --> J["devolve result — {} se nada casar (F66)"]
```

## O leitor de WSDL

```mermaid
flowchart LR
    A["wsdl.xml"] --> B["findServiceName: portType.name → service.name → fallback"]
    A --> C["collectOperationNames: só dentro do &lt;portType&gt;"]
    A --> D["collectActions: soapAction dentro de cada bloco &lt;operation&gt;"]
    C --> E["dedupe + isXmlName (salta os inválidos)"]
    E --> F["method({id, service, method, wire.soap, idempotent: false})"]
    D --> F
    F --> G["Record&lt;nome da operação, MethodDescriptor&gt;"]
```
