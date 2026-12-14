# Fluxogramas — módulo `openapi`

> Arqueólogo, nível `detalhado`.

## Do documento ao cliente

```mermaid
flowchart TD
    A["openapi.json carregado em tempo de execução"] --> B["openapi(doc)"]
    B --> C["resolver de $ref sobre components.schemas"]
    B --> D["por cada path × verbo"]
    D --> E["id = operationId ?? verbo + segmentos capitalizados"]
    E --> F["service = tags[0] ?? 1.º segmento ?? 'api'"]
    F --> G["wire.http = {method: VERBO, path: literal ou função, query: !hasBody}"]
    G --> H["methods[id] = method({...})"]
    D --> I{"o verbo leva corpo?"}
    I -- "sim" --> J["bodySchema: application/json, senão o 1.º content"]
    I -- "não" --> K["paramSchema: parâmetros query e path"]
    J --> L["compileValidator(schema, resolve)"]
    K --> L
    L --> M["validators[id]"]
    H --> N["openapiClient(doc, transport)"]
    M --> O["createForm do @dxjs/forms"]
    N --> P["call(id, req, ctx) → transport.unary"]
```

## O validador, campo a campo

```mermaid
flowchart TD
    A["validator(values)"] --> B["por cada chave de properties"]
    B --> C["sub = deref(props[key]) — $ref até 10 níveis"]
    C --> D{"val é undefined, null ou ''?"}
    D -- "sim" --> E{"está em required?"}
    E -- "sim" --> F["'is required'"]
    E -- "não" --> G["salta — opcional e vazio está bem"]
    D -- "não" --> H["checkValue, pela ordem:"]
    H --> I["1. tipo (integer ≠ number)"]
    I --> J["2. minLength / maxLength (só strings)"]
    J --> K["3. format: email"]
    K --> L["4. pattern, pelo portão safePattern"]
    L --> M["5. minimum / maximum (só números)"]
    M --> N["6. enum"]
    N --> O["a PRIMEIRA falha vira a mensagem do campo"]
```

Repare no que não acontece: chaves que estão em `required` mas não em `properties` nunca são visitadas (F68).

## O portão anti-ReDoS, e o que lhe escapa

```mermaid
flowchart TD
    A["pattern vindo do openapi.json"] --> B{"NESTED_QUANTIFIER casa?"}
    B -- "sim" --> C["null — tratado como se não houvesse pattern"]
    B -- "não" --> D["new RegExp(src), em cache"]
    D --> E{"entrada ≤ 2048 caracteres?"}
    E -- "não" --> F["salta a verificação"]
    E -- "sim" --> G["re.test(value)"]
    C --> H["apanhados: (a+)+$ · (a*)*$"]
    G --> I["ESCAPAM: ((a+))+$ · (a|a)*$ · ^(([a-z])+.)+[A-Z]([a-z])+$"]
    I --> J["backtracking exponencial no COMPRIMENTO DA ENTRADA"]
```

**Medições** (validador real, entrada `"a".repeat(n) + "!"`):

| Padrão | Portão | n=20 | n=22 | n=26 | n=28 | n=32 |
|---|---|---:|---:|---:|---:|---:|
| `(a+)+$` | apanhado | 0,4 ms | — | — | — | — |
| `(a*)*$` | apanhado | 0,5 ms | — | — | — | — |
| `(a\|a)*$` | **escapa** | 296 ms | 1 167 ms | **>10 s** | — | — |
| `((a+))+$` | **escapa** | — | — | **>10 s** | — | — |
| `^(([a-z])+.)+[A-Z]([a-z])+$` | **escapa** | 1,8 ms | — | — | 65 ms | 462 ms |

O tecto de 2048 caracteres nunca chega a ser relevante: a explosão acontece bem antes dos 30. 🟢
