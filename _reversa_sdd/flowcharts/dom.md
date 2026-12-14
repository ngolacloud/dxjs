# Fluxogramas — módulo `dom`

> Arqueólogo, nível `detalhado`. Por função: [`dom-bindAttr.md`](dom-bindAttr.md) · [`dom-list.md`](dom-list.md)

## Do literal ao DOM vivo

```mermaid
flowchart TD
    A["html`&lt;div&gt;${v}&lt;/div&gt;`"] --> B["{_dx: true, strings, values}<br/>— só um descritor, nada é feito ainda"]
    B --> C["render(view, host) → createRoot"]
    C --> D["instantiate(view, svg)"]
    D --> E{"cache.get(strings)?"}
    E -- "acerto" --> G
    E -- "falha" --> F["compile: scanContexts decide attr vs child<br/>markup com __dxm_attr__ e &lt;!--dxm--&gt;<br/>template.innerHTML = literais ESTÁTICOS"]
    F --> G["content.cloneNode(true)"]
    G --> H["walk(frag): percorre atributos e comentários"]
    H --> I{"atributo === __dxm_attr__"}
    I -- "sim" --> J["bindAttr(el, nome, valor)"]
    I -- "parcial" --> K["lança: a interpolação tem de ser o atributo inteiro"]
    H --> L{"comentário === dxm"}
    L -- "sim" --> M["bindChild(comment, valor)"]
    J --> N["nós + disposers"]
    M --> N
    N --> O["host.appendChild(...) e onCleanup que remove e dispõe"]
```

## O único `innerHTML` do motor

```mermaid
flowchart LR
    A["literais do programador<br/>(TemplateStringsArray)"] --> B["template.innerHTML"]
    C["valores em runtime<br/>(dados, entrada do utilizador)"] --> D["textContent · setAttribute<br/>toggleAttribute · addEventListener · propriedade"]
    B -. "nunca recebe dados" .- C
    D -. "nunca é parseado como HTML" .- B
```

Esta separação é o contrato de segurança inteiro do dxjs: o que é parseado como HTML é código-fonte; o que vem de dados entra sempre por um *sink* que escapa. 🟢 `dom.ts:1-13`, `:118`

## Escolha de renderização por valor

```mermaid
flowchart TD
    A["renderOne(v)"] --> B{"v é null, false, true ou \"\"?"}
    B -- "sim" --> C["nada: nós = []"]
    B -- "não" --> D{"isTemplate(v)?"}
    D -- "sim" --> E["instantiate — caminho html"]
    D -- "não" --> F{"isElement(v)?"}
    F -- "sim" --> G["realize — caminho JSX"]
    F -- "não" --> H["createTextNode(String(v))<br/>— sink de texto, escapa"]
```
