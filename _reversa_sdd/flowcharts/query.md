# Fluxogramas — módulo `query`

> Arqueólogo, nível `detalhado`.

## Ciclo de vida de uma query

```mermaid
flowchart TD
    A["query(client, key, fetcher, options)"] --> B["keyOf(key)"]
    B --> C{"a entrada existe?"}
    C -- não --> D["cria: sinais, fetcher, staleTime,<br/>updatedAt = initialData ? now : 0"]
    C -- sim --> E["REESCREVE e.fetcher e e.staleTime<br/>— os observadores antigos herdam (F97)"]
    D --> F["observers++ · onCleanup(observers--)"]
    E --> F
    F --> G{"isStale?"}
    G -- "updatedAt === 0 ou now - updatedAt >= staleTime" --> H["void runFetch(e)"]
    G -- não --> I["serve da cache, sem rede"]
    H --> J{"e.promise != null?"}
    J -- sim --> K["devolve a MESMA promessa (dedupe)"]
    J -- não --> L["isFetching(true) · fetcher()"]
    L -- resolve --> M["data(d) · hasData(true) · error(undefined) · updatedAt = now"]
    L -- rejeita --> N["error(err)<br/>data, hasData e updatedAt INTACTOS<br/>→ a entrada fica eternamente obsoleta (F104)"]
    M --> O["finally: promise = null · isFetching(false)"]
    N --> O
```

## `invalidate` e a correspondência por prefixo

```mermaid
flowchart TD
    A["invalidate(key)"] --> B["prefix = keyOf(key)"]
    B --> C{"prefix acaba em ']'?"}
    C -- sim --> D["open = prefix sem o ']'<br/>case: igual, open+']' ou começa por open+','"]
    C -- não --> E["só igualdade exacta<br/>(uma chave em string nunca apanha arrays)"]
    D --> F["por cada entrada que case"]
    E --> F
    F --> G["updatedAt = 0"]
    G --> H{"observers > 0?"}
    H -- sim --> I["jobs.push(runFetch(e))"]
    H -- não --> J["fica obsoleta, sem rede"]
    I --> K["await Promise.all(jobs)"]
    K --> L["RESOLVE sempre — o runFetch nunca rejeita (F105)"]
```

## `keyOf` e as colisões

```mermaid
flowchart TD
    A["QueryKey"] --> B{"é string?"}
    B -- sim --> C["devolve tal e qual<br/>→ '[\"todos\",1]' alia [\"todos\",1] (F101)"]
    B -- não --> D["JSON.stringify com replacer"]
    D --> E{"valor é objecto e não array?"}
    E -- sim --> F["{o: Object.keys(v).sort().map(k => [k, v[k]])}"]
    F --> G["preserva __proto__ como dado (L8)<br/>e mantém chavetas distintas de parênteses rectos"]
    F --> H["mas Set e Map viram {o: []}<br/>→ TODOS colidem (F102)"]
    E -- não --> I["valor tal e qual"]
    I --> J["undefined vira null<br/>→ colide com null explícito (F102)"]
```

## Os dois caminhos que deixam a UI desligada

```mermaid
flowchart LR
    subgraph clear["clear() (F98)"]
        A1["o handle fecha sobre o objecto Entry"] --> A2["clear() esvazia só o Map"]
        A2 --> A3["invalidate já não encontra a entrada<br/>setData já não encontra a entrada"]
        A3 --> A4["o componente mostra dados velhos PARA SEMPRE"]
    end
    subgraph owner["fora de um owner (F99)"]
        B1["onCleanup sem CurrentScope"] --> B2["no-op silencioso"]
        B2 --> B3["observers fica em 1 para sempre"]
        B3 --> B4["cada invalidate refaz o fetch de uma UI que já não existe"]
    end
```
