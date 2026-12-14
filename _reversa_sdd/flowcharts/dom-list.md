# Fluxograma — `list()` e o reconciliador com chave

> `packages/dom/src/dom.ts:366-425` · a parte mais subtil do renderizador.

## Porque cada linha tem o seu próprio root

```mermaid
flowchart TD
    A["effect da lista volta a correr"] --> B{"as linhas pertencem a quem?"}
    B -- "ao efeito (ingénuo)" --> C["o efeito dispõe TUDO o que possui<br/>ao re-correr"]
    C --> D["as ligações das linhas MANTIDAS morrem<br/>→ a primeira alteração parte a lista"]
    B -- "a um createRoot por linha (real)" --> E["a linha vive exactamente<br/>enquanto estiver na lista"]
    E --> F["re-correr o efeito não lhe toca"]
```

## A passagem de reconciliação

```mermaid
flowchart TD
    A["effect: arr = items() — ÚNICA leitura rastreada"] --> B["seen = ∅ · ordered = []"]
    B --> C["para cada (item, i)"]
    C --> D["k = key(item, i) · seen.add(k)"]
    D --> E{"rows.get(k)?"}
    E -- "existe" --> F["reaproveita: os nós do DOM mantêm identidade<br/>(foco, selecção e scroll sobrevivem)"]
    E -- "não existe" --> G["buildRow: createRoot próprio<br/>→ Listener = null, o render NÃO subscreve a lista"]
    G --> H{"o render lançou?"}
    H -- "sim" --> I["disposeRoot() e re-lança<br/>— uma linha falhada não deixa efeitos vivos"]
    H -- "não" --> J["rows.set(k, row)"]
    F --> K["ordered.push(row)"]
    J --> K
    K --> C
    C --> L["para cada chave em rows que não está em seen"]
    L --> M["row.dispose() + removeChild"]
    M --> N["rows.delete(k)"]
    N --> O["host = into() ← lê anchor.parentNode AGORA"]
    O --> P["para cada row por ordem:<br/>insertBefore(n, anchor) — reordena movendo nós"]
```

## Teardown em dois tempos

Os roots das linhas **não estão na árvore de donos** (foram criados com `createRoot`, que abre uma raiz nova). Por isso são desligados de duas maneiras: com a instância da lista, pelos `ds`, e, como rede de segurança, pelo `onCleanup` do scope que a construiu. 🟢 `dom.ts:421-424`

```mermaid
flowchart LR
    A["disposeRows"] --> B["ds.push(disposeRows)<br/>morre com a instância da lista"]
    A --> C["onCleanup(disposeRows)<br/>morre com o scope envolvente"]
```
