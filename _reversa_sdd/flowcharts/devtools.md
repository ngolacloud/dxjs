# Fluxogramas — módulo `devtools`

> Arqueólogo, nível `detalhado`.

## Captura do grafo

```mermaid
flowchart TD
    A["createDevtools()"] --> B["Map + signal([]) criados ANTES do setInspector"]
    B --> C["setInspector({...4 ganchos})"]
    C --> D["onCreate"] --> H["publish()"]
    C --> E["onUpdate: d.value = value"] --> H
    C --> F["onRun: d.runs += 1"] --> H
    C --> G["onDispose: d.disposed = true"] --> H
    H --> I["snap.set([...map.values()]) — array NOVO, objectos os MESMOS"]
    I --> J["custo O(n) por evento → O(n²) na sessão (F106)"]
    C -.->|"slot único e global"| K["uma 2.ª instância substitui a 1.ª;<br/>o stop() de uma desliga a outra (F108)"]
```

## As duas formas de montar o painel

```mermaid
flowchart TD
    A["renderPanel(dev, host, options)"] --> B["withoutInspector(() => render(devtoolsPanel(dev, options), host))"]
    B --> C["os 2 sinais do painel e os efeitos do renderer<br/>ficam FORA da captura ✓"]
    D["render(() => devtoolsPanel(dev), host)<br/>— o que o comentário do devtoolsPanel documenta"] --> E["renderOne: não é template nem descritor"]
    E --> F["createTextNode(String(função))"]
    F --> G["o host mostra '() =&gt; devtoolsPanel(dev)' como TEXTO (F107)"]
    H["render(devtoolsPanel(dev), host) — sem withoutInspector"] --> I["rende bem, NÃO faz ciclo (refutação)"]
    I --> J["mas captura 168 nós do seu próprio renderer<br/>e afoga o grafo da aplicação (F109)"]
```

## O painel

```mermaid
flowchart TD
    A["devtoolsPanel(dev, options)"] --> B["signal kind: all|signal|computed|effect"]
    A --> C["signal hideDisposed: false"]
    B --> D["rows() = dev.nodes().filter(tipo e descartado)"]
    C --> D
    D --> E["span.dx-dt-count → rows().length"]
    D --> F["tbody → rows().map(n => html`<tr>…`)"]
    F --> G["sem list() com chave: a tabela inteira é refeita a cada evento (F111)"]
    A --> H["chips: button.dx-dt-chip, classe is-active calculada, @click → kind.set"]
    H --> I["sem type → submit dentro de um <form> (F112)"]
    D --> J["cada célula de valor passa por formatValue (—, JSON 48 car., String)"]
```
