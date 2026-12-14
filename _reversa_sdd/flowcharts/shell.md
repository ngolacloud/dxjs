# Fluxogramas — módulo `shell`

> Arqueólogo, nível `detalhado`.

## Três primitivas num ficheiro

```mermaid
flowchart TD
    subgraph P["paleta de comandos"]
        P1["signals: open · query · active"]
        P2["results(): fuzzyScore sobre title + keywords, ordenado"]
        P3["view(): dialog + input + listbox"]
        P4["onKey: ArrowUp/Down · Enter · Escape"]
    end
    subgraph T["toasts"]
        T1["signal toasts: Toast[]"]
        T2["notify: actualiza no sítio pela key"]
        T3["view(): list() com chave"]
    end
    subgraph G["topologia"]
        G1["topologyGraph(services, links, options)"]
        G2["grelha perColumn × colGap/rowGap"]
        G3["devolve um Graph do @dxjs/canvas"]
    end
    P1 --> P2 --> P3
    P4 --> P2
    T1 --> T2 --> T3
    G1 --> G2 --> G3
```

## Uma tecla na paleta

```mermaid
sequenceDiagram
    participant U as utilizador
    participant I as input
    participant S as signals
    participant V as vista
    U->>I: escreve "term"
    I->>S: setQuery("term") → query = "term", active = 0
    S->>V: a vista reavalia results()
    V->>V: fuzzyScore por comando, filtra os null, ordena por score desc
    V->>V: highlightSegments(title, query) por item
    V-->>U: lista ordenada, com &lt;mark&gt; nos caracteres que casaram
    U->>I: ArrowDown
    I->>S: moveSelection(+1) → results() OUTRA VEZ só para saber o comprimento
    U->>I: Enter
    I->>S: runActive(): open = false, depois c.run()
```

## O caminho do realce

```mermaid
flowchart LR
    A["title original"] --> B["t = title.toLowerCase()"]
    B --> C["positions são índices em t"]
    C --> D["highlightSegments percorre o ORIGINAL"]
    D --> E{"len(original) === len(t)?"}
    E -- "sim" --> F["realce correcto"]
    E -- "não (İ, ß, ...)" --> G["marca os caracteres errados (F56)"]
```

**Medido:** `İstanbul` tem 8 caracteres e 9 em minúsculas; as posições `[0,2,3]` apontam `İ`, `t`, `a`. 🟢
