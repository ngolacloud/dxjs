# Fluxogramas — módulo `core`

> Arqueólogo, nível `detalhado`. Por função: [`core-updateIfNecessary.md`](core-updateIfNecessary.md) · [`core-flush.md`](core-flush.md)

## Ciclo de vida de uma escrita

```mermaid
flowchart TD
    A["s.set(v) / s(v) / s.update(fn)"] --> B["writeNode(node, next)"]
    B --> C{"node.equals(valor, next)?"}
    C -- "igual" --> D["devolve o valor antigo<br/>NINGUÉM é marcado"]
    C -- "diferente" --> E["node.value = next"]
    E --> F["inspector?.onUpdate (se instrumentado)"]
    F --> G["para cada observador: markStale(o, DIRTY)"]
    G --> H{"batchDepth > 0?"}
    H -- "sim" --> I["não faz flush — espera o fim do batch"]
    H -- "não" --> J["flush()"]
```

## Coloração: quem fica em CHECK e quem fica em DIRTY

```mermaid
flowchart TD
    A["markStale(node, state)"] --> B{"node.state < state?"}
    B -- "não" --> C["já estava marcado — pára<br/>(é o que impede propagação exponencial)"]
    B -- "sim" --> D["wasClean = (state era CLEAN)"]
    D --> E["node.state = state"]
    E --> F{"wasClean?"}
    F -- "não" --> G["pára"]
    F -- "sim" --> H{"node.effect?"}
    H -- "sim" --> I["enqueue(node) — vai à fila do flush"]
    H -- "não" --> J["propaga CHECK aos SEUS observadores<br/>(nunca DIRTY: ainda não se sabe se o valor muda)"]
```

## Árvore de donos e teardown

```mermaid
flowchart TD
    A["createRoot(fn)"] --> B["scope = makeNode(...)<br/>Listener = null · CurrentScope = scope"]
    B --> C["fn(dispose) constrói computeds/effects"]
    C --> D["cada novo nó: parent = CurrentScope<br/>e own(node) empurra para CurrentScope.owned"]
    D --> E["dispose() → disposeNode(scope)"]
    E --> F["cleanupNode(scope, dispose=true)"]
    F --> G["dispõe recursivamente os filhos (owned)"]
    G --> H["corre os cleanups registados por onCleanup"]
    H --> I["desliga as fontes: s.observers.delete(node)"]
    I --> J["desliga os observadores e marca disposed"]
```

## Fronteira de erro

```mermaid
flowchart TD
    A["fn() de um efeito/computed lança"] --> B["dispõe os filhos criados antes do throw"]
    B --> C["runErrorHandlers(node, err)"]
    C --> D["sobe por node.parent"]
    D --> E{"scope tem errorHandlers?"}
    E -- "não" --> D
    E -- "sim" --> F["corre os handlers dentro de untrack"]
    F --> G["devolve tratado"]
    D -- "chegou à raiz sem handler" --> H["re-lança ao chamador<br/>(o flush, ou a corrida inicial)"]
```
