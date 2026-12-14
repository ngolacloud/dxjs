# Fluxograma — `dataTable<T>()`

> `packages/ui/src/index.ts:262` · a função mais complexa do `@dxjs/ui`.

## Estado interno

| Signal | Tipo | Inicial |
|---|---|---|
| `query` | `string` | `""` |
| `sortKey` | `string \| null` | `null` |
| `sortDesc` | `boolean` | `false` |
| `page` | `number` | `0` |
| `sel` | `Set<string \| number>` | vazio |

## Escrita na busca (com *debounce*)

```mermaid
flowchart TD
    A["@input no campo de busca"] --> B{"debounceMs &lt;= 0?"}
    B -- "sim" --> C["applyQuery(value) já"]
    B -- "não" --> D{"searchTimer pendente?"}
    D -- "sim" --> E["clearTimeout(searchTimer)"]
    D -- "não" --> F["segue"]
    E --> G["setTimeout(applyQuery, 150ms)"]
    F --> G
    C --> H["query.set(value)<br/>page.set(0)"]
    G -. "ao disparar" .-> H
    H --> I["re-deriva filtered → sorted → paged"]
    G -. "F1: sem onCleanup(clearTimeout)" .-> X["dispara depois do teardown<br/>e escreve num Scope disposto"]
```

O `<input>` é **não-controlado**: o texto aparece imediatamente no ecrã; só o signal `query` — que arrasta o filtro O(n·m) — é adiado. 🟢 `index.ts:270-275`

## Derivação: filtrar → ordenar → paginar

```mermaid
flowchart TD
    R["read(o.rows)"] --> F{"query vazia?"}
    F -- "sim" --> S["rows tal como vieram"]
    F -- "não" --> F2["rows.filter: ALGUMA coluna<br/>String(cellValue).toLowerCase().includes(q)"]
    F2 --> S
    S --> O{"sortKey definida<br/>e coluna existe?"}
    O -- "não" --> P["mantém a ordem"]
    O -- "sim" --> O2["[...rows].sort — cópia, nunca in-place"]
    O2 --> O3{"ambos os valores são number?"}
    O3 -- "sim" --> O4["(av - bv) * dir"]
    O3 -- "não" --> O5["String(av).localeCompare(String(bv)) * dir"]
    O4 --> P
    O5 --> P
    P --> T["total = sorted().length"]
    T --> C["pageCount = max(1, ceil(total / pageSize))"]
    C --> G["p = min(page(), pageCount() - 1) ← fixa a página"]
    G --> V["paged = sorted().slice(p*pageSize, p*pageSize + pageSize)"]
```

**Invariante garantida:** encolher o conjunto filtrado nunca deixa a tabela numa página vazia, porque `p` é fixado ao máximo **a cada leitura**, em vez de ser corrigido na escrita. 🟢 `index.ts:314-317`

## Ordenação por clique ou teclado

```mermaid
flowchart TD
    A["clique no th, ou Enter/Espaço"] --> B{"col.sortable?"}
    B -- "não" --> Z["ignora"]
    B -- "sim" --> C{"sortKey() === col.key?"}
    C -- "sim" --> D["sortDesc.set(!sortDesc()) ← inverte"]
    C -- "não" --> E["sortKey.set(col.key)<br/>sortDesc.set(false) ← nova coluna começa ascendente"]
    D --> F["aria-sort = ascending | descending"]
    E --> F
```
