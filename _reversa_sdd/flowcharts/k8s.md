# Fluxogramas — módulo `k8s`

> Arqueólogo, nível `detalhado`.

## `apply` — semântica de watch

```mermaid
flowchart TD
    A["apply(evento ou lote)"] --> B["events = Array.isArray ? evento : [evento]"]
    B --> C{"events.length === 0?"}
    C -- sim --> D["return"]
    C -- não --> E["por cada evento e"]
    E --> F{"e?.object?.metadata?.uid presente?"}
    F -- não --> G["continue — auditoria L7"]
    F -- sim --> H{"tipo em ADDED/MODIFIED/DELETED?"}
    H -- não --> G
    H -- sim --> I{"DELETED?"}
    I -- sim --> J["map.delete(uid)"]
    I -- não --> K["map.set(uid, object)"]
    J --> L{"object.metadata.resourceVersion?"}
    K --> L
    L -- sim --> M["rv.set(next)"]
    L -- não --> N["cursor intacto"]
    E --> O["bump() — mesmo que TUDO tenha sido saltado (F129)"]
    P["o que a guarda NÃO verifica: metadata.name"] -.-> Q["entra no mapa e rebenta no list() (F124)"]
```

## Reactividade por sinal-ficha

```mermaid
flowchart TD
    A["map (Map, FORA do grafo)"] --> B["computed list"]
    C["version: signal<string[]>"] --> B
    D["bump(): version.set([String(tick++)])"] --> C
    B --> E["version() — declara a dependência"]
    E --> F["[...map.values()].sort(namespace, depois name)"]
    F --> G["dois localeCompare por comparação<br/>2,1 ms por lote com 4000 objectos (F128)"]
    G --> H["resourceExplorer → dataTable — que ORDENA outra vez (F128)"]
    I["get(uid): map.get(uid) directo"] --> J["não lê version() → NÃO é reactivo (F127)"]
```

## Os dois caminhos de entrada, com durezas diferentes

```mermaid
flowchart LR
    subgraph ap["apply — endurecido (L7)"]
        A1["evento sem uid"] --> A2["saltado, lote continua ✓"]
        A3["tipo desconhecido"] --> A2
    end
    subgraph re["reset — sem guarda nenhuma"]
        B1["reset([{}])"] --> B2["TypeError: reading 'uid' (F125)"]
        B3["reset(items) sem RV"] --> B4["rv.set(undefined) — cursor apagado (F126)"]
    end
```
