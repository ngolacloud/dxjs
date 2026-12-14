# Fluxogramas — módulo `component`

> Arqueólogo, nível `detalhado`. Por função: [`component-resolve.md`](component-resolve.md) · [`component-mountLevel.md`](component-mountLevel.md)

## `mount`: o componente corre uma vez

```mermaid
flowchart TD
    A["mount(comp, host, props)"] --> B["createRoot(dispose)"]
    B --> C["collected = [] · currentMounts = collected"]
    C --> D["view = comp(props) — UMA vez, dentro de try/finally"]
    D --> E["currentMounts restaurado no finally<br/>(aninhamento de mounts não se mistura)"]
    E --> F["disposeView = render(view, host)"]
    F --> G["onCleanup(disposeView)"]
    G --> H["para cada callback recolhido por onMount"]
    H --> I{"devolveu função?"}
    I -- "sim" --> J["onCleanup(essa função)"]
    I -- "não" --> H
    J --> H
    H --> K["devolve dispose"]
```

`onMount` chamado **fora** de um `mount` não espera por nada: corre já e o seu cleanup vai para o scope corrente. 🟢 `index.ts:28-34`

## `defineElement`: dxjs embrulhado como Web Component

```mermaid
flowchart TD
    A["defineElement(tag, comp, options)"] --> B{"há customElements<br/>e a tag está livre?"}
    B -- "não" --> C["no-op — idempotente"]
    B -- "sim" --> D["classe DxElement extends HTMLElement"]
    D --> E["constructor: cria um signal por atributo observado<br/>← antes do connect, porque o upgrade pode<br/>disparar attributeChangedCallback"]
    E --> F["connectedCallback"]
    F --> G["lê os atributos para os signals"]
    G --> H["props = { camelCase(attr): () => signal() }"]
    H --> I{"options.shadow?"}
    I -- "sim" --> J["attachShadow(mode)"]
    I -- "não" --> K["light DOM: o ui.css da app aplica-se"]
    J --> L["dispose = mount(comp, host, props)"]
    K --> L
    L --> M["attributeChangedCallback → signal.set(valor)<br/>→ re-render cirúrgico"]
    M --> N["disconnectedCallback → dispose()"]
```

## Árvore de rotas → cadeias

```mermaid
flowchart TD
    A["createRouter(routes)"] --> B["flatten: profundidade, UMA entrada por FOLHA"]
    B --> C["cada entrada: chain (raiz→folha), pattern completo, levelNames"]
    C --> D["compile(pattern) → RegExp + nomes"]
    D --> E[":param → ([^/]+)  ·  * → (.*) chamado rest<br/>literais com metacaracteres escapados"]
    E --> F["resolve() na criação, e a cada popstate/navigate"]
```
