# Fluxogramas — módulo `ui`

> Arqueólogo, nível `detalhado`. Fluxo do módulo; as funções com lógica não trivial têm ficheiro próprio:
> [`ui-dataTable.md`](ui-dataTable.md) · [`ui-virtualList.md`](ui-virtualList.md) · [`ui-exportTable.md`](ui-exportTable.md) · [`ui-uiLabel.md`](ui-uiLabel.md) · [`ui-holidaysFor.md`](ui-holidaysFor.md)

## Fluxo de uma chamada a um componente do kit

```mermaid
flowchart TD
    A["app chama p.ex. dataTable(o)"] --> B{"opção é Maybe&lt;T&gt;?"}
    B -- "função" --> C["read(v) chama v() DENTRO do binding<br/>→ fica reactivo"]
    B -- "valor" --> D["usa o valor tal como veio"]
    C --> E["monta classes com cx(...) + sizeClass(size)"]
    D --> E
    E --> F["html`...` do @dxjs/dom<br/>sinks seguros, escape por omissão"]
    F --> G{"precisa de dimensão dinâmica?"}
    G -- "não (regra)" --> H["só classes CSS → ui.css decide o aspecto"]
    G -- "sim (virtualList)" --> I["CSSOM: element.style.*<br/>NÃO é atributo style → CSP permite"]
    H --> J["TemplateResult devolvido"]
    I --> J
    J --> K["render/mount cria o Scope<br/>effects e listeners morrem no teardown"]
```

## Texto visível: onde entra a tradução

```mermaid
flowchart LR
    A["componente precisa de uma string"] --> B["uiLabel(key, params, o.labels)"]
    B --> C{"o.labels[key]?"}
    C -- "sim" --> I["interpolate"]
    C -- "não" --> D["registry() — signal do core"]
    D --> E{"tipo do registo"}
    E -- "função" --> F["src(key, params)"]
    E -- "objecto" --> G["src[key] ?? src.resolve?.(key, params)"]
    E -- "null" --> H["DEFAULT_UI_LABELS[key] (inglês)"]
    F --> I
    G --> I
    H --> I
    I --> J["string final"]
    D -. "setUiLabels a meio da sessão" .-> K["o signal re-deriva cada binding<br/>sem remontar nada"]
```

## Dependências internas do módulo

```mermaid
flowchart TD
    base["base.ts<br/>Tone · Size · Maybe · read · cx · nextId"]
    labels["labels.ts<br/>86 chaves + resolvedor"]
    index["index.ts<br/>fachada + appShell · statCard · card · pill · dataTable"]
    tables["tables.ts<br/>exportMenu · tableList"]
    exportm["export.ts<br/>toCsv · toXls · toXlsx · zipStore"]
    controls["controls.ts<br/>checkbox · input · button…"]
    virtual["virtual.ts<br/>visibleRange · virtualList"]
    holidays["holidays.ts<br/>computus + registo pt-AO"]
    calendar["calendar.ts"]
    metrics["metrics.ts"]
    spark["sparkline.ts"]

    index --> base
    index --> labels
    index --> controls
    index --> tables
    index --> exportm
    tables --> base
    tables --> controls
    tables --> exportm
    tables --> labels
    metrics --> base
    metrics --> spark
    calendar --> holidays
    virtual -.->|"redefine read/Maybe localmente<br/>em vez de importar base.ts"| base
```

🟡 O `virtual.ts` declara o seu próprio `Maybe` e `read` (linhas 12-13) em vez de importar de `base.ts` — duplicação pequena, registada para o `/reversa-refactor`.
