# Fluxogramas — módulo `jsx`

> Arqueólogo, nível `detalhado`.

## Do `.tsx` ao DOM

```mermaid
flowchart TD
    A["app.tsx"] --> B["tsc ou esbuild<br/>jsx: react-jsx · jsxImportSource: @dxjs/jsx"]
    B --> C["import { jsx, jsxs, Fragment } from '@dxjs/jsx/jsx-runtime'"]
    C --> D["jsx(type, props, key) — key chega e é DESCARTADA"]
    D --> E["jsxElement(type, props) no @dxjs/dom"]
    E --> F["{_dxel: true, type, props: props ?? {}}"]
    F --> G["render(view, host) / mount(Comp, host)"]
    G --> H["renderOne"]
    H --> I{"o que é?"}
    I -- "TemplateResult" --> J["instantiate — caminho html`…`, com suporte de SVG"]
    I -- "ElementResult" --> K["realize — SEM suporte de SVG (perde a flag svg)"]
    I -- "valor" --> L["createTextNode — escapado"]
    K --> M{"type"}
    M -- "Fragment" --> N["realizeChildren(props.children) — sem invólucro"]
    M -- "função" --> O["corre UMA vez no owner activo → renderOne do resultado"]
    M -- "string" --> P["document.createElement(type) — sempre XHTML"]
    M -- "outro" --> Q["EMPTY"]
    P --> R["bindProp por cada prop (menos children)"]
    P --> S["children → realizeChildren → anexados"]
```

## Despacho de uma prop (`bindProp`)

```mermaid
flowchart TD
    A["nome, valor"] --> B{"key?"}
    B -- sim --> C["return — ignorada"]
    B -- não --> D{"ref?"}
    D -- sim --> E["valor(elemento), uma vez, não reactivo"]
    D -- não --> F{"começa por 'on' e tem >2 letras?"}
    F -- sim --> G{"3.º carácter"}
    G -- "':'" --> H["tipo = nome.slice(3)"]
    G -- "maiúscula" --> I["tipo = nome.slice(2).toLowerCase()"]
    G -- "outro (onclick)" --> J["RECUSADO — nunca vira atributo (M1)"]
    H --> K["addEventListener + remoção no disposer"]
    I --> K
    F -- não --> L{"className?"}
    L -- sim --> M["nome = 'class'"]
    L -- não --> N{"style e é objecto?"}
    N -- sim --> O["for…in → style.setProperty(dashCase(k))<br/>UMA vez, sem efeito, sem remoção"]
    N -- não --> P{"value/checked/selected/indeterminate?"}
    P -- sim --> Q["effect → elemento[nome] = val(valor)"]
    P -- não --> R["effect → setAttribute<br/>null/false removem · true → ''<br/>URLs saneadas (H1)"]
    M --> R
```

## Os dois caminhos partidos (medidos)

```mermaid
flowchart TD
    subgraph svg["SVG"]
        A1["&lt;svg&gt;&lt;path d=…/&gt;&lt;/svg&gt; em JSX"] --> A2["createElement('svg') e createElement('path')"]
        A2 --> A3["namespaceURI = …/1999/xhtml<br/>atributo sai 'viewbox' minúsculo<br/>→ NADA desenha"]
        B1["o mesmo em html`…`"] --> B2["compile(strings, svg=true) + reparse dentro de &lt;svg&gt;"]
        B2 --> B3["namespaceURI = …/2000/svg — desenha"]
        C1["descritor JSX DENTRO de um &lt;svg&gt; de html`…`"] --> C2["renderOne(v, svg) → ramo isElement → realize(v)"]
        C2 --> C3["a flag svg é deitada fora → xhtml outra vez"]
        D1["e os tipos rejeitam d, viewBox, cx/cy/r"] --> D2["IntrinsicElements declara svg e path<br/>sem um único atributo de SVG"]
    end
    subgraph lista["Lista chaveada"]
        E1["list(items, key, (i) =&gt; jsx('li', …))"] --> E2["instantiate(lr.render(item, i))"]
        E2 --> E3["compile(view.strings) com strings === undefined"]
        E3 --> E4["TypeError: Cannot read properties of undefined (reading 'length')"]
        F1["e a assinatura de list() só aceita TemplateResult"] --> F2["quem autora só em JSX não tem lista chaveada;<br/>&lt;li key={id}&gt; compila e não faz nada"]
    end
```
