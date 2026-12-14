# Fluxogramas — módulo `charts`

> Arqueólogo, nível `detalhado`.

## As duas camadas

```mermaid
flowchart TD
    subgraph decl["Camada declarativa — exige contexto de componente"]
        A["chart(spec, opts)"] --> B["id = dxc{seq++} (contador de MÓDULO)"]
        B --> C["onMount registado"]
        A --> D["devolve html`&lt;div.dx-chart-wrap&gt;&lt;canvas data-dxc=id&gt;`"]
        C --> E["document.querySelector('canvas[data-dxc=id]')"]
        E --> F{"encontrou?"}
        F -- não --> G["return — desiste em SILÊNCIO<br/>(shadow DOM, subárvore destacada, ids de SSR trocados)"]
        F -- sim --> H
    end
    subgraph imp["Camada imperativa — auto-suficiente"]
        I["mountChart(canvas, spec)"] --> H["createRoot"]
        H --> J["effect"]
        J --> K["readSpec: valor ou acessor"]
        K --> L["buildConfig(spec)"]
        L --> M{"já há instância?"}
        M -- não --> N["new Chart(canvas, config)"]
        M -- sim --> O["chart.data = next.data<br/>chart.options = next.options (substitui TUDO)<br/>chart.update() — animado"]
        H --> P["onCleanup: chart.destroy()"]
    end
    Q["Chart.register(13 peças) no carregamento do módulo"] -.-> N
```

## O mapeador puro `buildConfig`

```mermaid
flowchart TD
    A["ChartSpec"] --> B["opts = spec.options ?? {}"]
    B --> C{"opts.palette com comprimento?"}
    C -- sim --> D["palette = opts.palette"]
    C -- "não, ou lista vazia" --> E["palette = DX_PALETTE (6 cores)"]
    A --> F{"kind cartesiano (bar/line)?"}
    F -- sim --> G["um dataset POR SÉRIE"]
    G --> H["cor = s.color ?? palette[i % palette.length]"]
    H --> I{"kind"}
    I -- line --> J["borderColor/backgroundColor = cor<br/>borderWidth 2 · pointRadius 3/5<br/>tension 0.25 · fill false"]
    I -- bar --> K["backgroundColor/borderColor = cor<br/>borderWidth 0 · borderRadius 4<br/>maxBarThickness 48"]
    G --> L["scales: x.stacked/y.stacked, x.grid oculta,<br/>y.beginAtZero (por omissão true)"]
    F -- "não (pie/doughnut)" --> M["UM dataset, só de series[0]<br/>— as restantes séries são DESCARTADAS"]
    M --> N["backgroundColor = uma cor por fatia (também dá a volta)<br/>borderColor '#ffffff' fixo · borderWidth 2"]
    M --> O["sem chave scales"]
    B --> P["legend = opts.legend ?? (!cartesiano || ≥2 séries)"]
    B --> Q["animation = opts.animate === false ? false : undefined"]
    P --> R["ChartConfiguration"]
    Q --> R
    J --> R
    K --> R
    L --> R
    N --> R
    O --> R
```

## A volta da paleta (medida)

```mermaid
flowchart LR
    S0["série 0"] --> C0["#2563eb"]
    S1["série 1"] --> C1["#16a34a"]
    S5["série 5"] --> C5["#0891b2"]
    S6["série 6"] --> C6["#2563eb — IGUAL à série 0"]
    S7["série 7"] --> C7["#16a34a — IGUAL à série 1"]
    N["o cabeçalho aconselha dobrar os extras em 'Other'<br/>— nada o faz, nada avisa"] -.-> C6
```
