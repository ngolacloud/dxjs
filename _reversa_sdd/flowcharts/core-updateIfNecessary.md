# Fluxograma — `updateIfNecessary(node)`

> `packages/core/src/graph.ts:188` · o coração da validação *pull*. É aqui que o sistema é *glitch-free*.

```mermaid
flowchart TD
    A["updateIfNecessary(node)"] --> B{"state === CLEAN?"}
    B -- "sim" --> C["nada a fazer"]
    B -- "não" --> D{"state === CHECK e tem sources?"}
    D -- "não" --> H
    D -- "sim" --> E["para cada fonte s"]
    E --> F{"s é computed?"}
    F -- "sim" --> G["updateIfNecessary(s) — recursão"]
    F -- "não" --> E2["segue"]
    G --> I{"este node já é DIRTY?"}
    E2 --> I
    I -- "sim" --> J["break — não vale validar mais fontes"]
    I -- "não" --> E
    J --> H
    E --> H{"state === DIRTY?"}
    H -- "sim" --> K["update(node) — recomputa"]
    H -- "não" --> L["o valor das fontes não mudou:<br/>NÃO recomputa"]
    K --> M["state = CLEAN"]
    L --> M
```

## As duas finezas

1. **A escalada de CHECK para DIRTY vem de dentro da recursão.** Quando `update(s)` descobre que o valor de `s` mudou, escreve `o.state = DIRTY` directamente nos observadores — incluindo este nó. Por isso o ciclo testa o estado **a cada volta** e interrompe. 🟢 `graph.ts:236-240`, `:194-197`
2. **O TypeScript não vê essa mutação.** O código escreve `(node.state as State) === DIRTY` de propósito, com comentário, porque o estreitamento de fluxo assumiria que `state` continua `CHECK` dentro do ciclo. 🟢 `graph.ts:195-196`

**Consequência prática:** um *computed* cuja dependência foi escrita com um valor igual ao anterior **não** recomputa, e nenhum efeito a jusante volta a correr — o `CHECK` morre aqui em vez de se propagar.
