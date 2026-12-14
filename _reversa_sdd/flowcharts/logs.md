# Fluxogramas — módulo `logs`

> Arqueólogo, nível `detalhado`.

## Ingestão: o caminho caro

```mermaid
flowchart TD
    A["append(linha ou lote)"] --> B{"vazio?"}
    B -- sim --> C["return"]
    B -- não --> D["buffer.concat(incoming) — cópia 1"]
    D --> E{"order"}
    E -- time --> F["buffer.sort por ts — ordenação COMPLETA a cada chamada"]
    E -- arrival --> G["ordem de chegada"]
    F --> H{"> maxLines?"}
    G --> H
    H -- sim --> I["slice(-maxLines) — cópia 2"]
    H -- não --> J[" "]
    I --> K["raw.set(buffer.slice()) — cópia 3"]
    J --> K
    K --> L["8000 linhas uma a uma: 1757 ms (time) · 499 ms (arrival) — quadrático (F136)"]
```

## Filtro e vista

```mermaid
flowchart TD
    A["raw()"] --> B["computed lines"]
    C["minLevel()"] --> B
    D["activeSources()"] --> B
    E["query().trim().toLowerCase()"] --> B
    B --> F["RANK[l.level] >= min"]
    F --> G["nível fora dos quatro → undefined >= min → FALSE<br/>a linha desaparece em silêncio (F137)"]
    B --> H["!active || active.size === 0 || active.has(l.source)"]
    H --> I["active.size === 0 é ramo MORTO: o setSources já converte [] em null (F140)"]
    B --> J["!q || l.text.toLowerCase().includes(q)"]
    B --> K["virtualList(rows: lines, rowHeight, height, key: índice, render)"]
    K --> L["só a janela visível vai ao DOM — provado: 5000 linhas, < 60 nós"]
    K --> M["mas nada escreve em scrollTop: sem seguimento do fim (F141)"]
    A --> N["computed sources: Set das fontes DAS LINHAS NO ANEL"]
    N --> O["uma fonte que saia do anel deixa de ser filtrável (F138)"]
```
