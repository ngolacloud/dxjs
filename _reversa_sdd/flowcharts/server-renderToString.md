# `renderToString` — @dxjs/server

🟢 `render.ts:168-201`

```mermaid
flowchart TD
    A["renderToString(view, o)"] --> B["ctx = scanContexts(strings)"]
    B --> C["out = \"\" · i = 0"]
    C --> D{"há mais strings?"}
    D -- "não" --> Z["devolve out"]
    D -- "sim" --> E["out += strings[i]"]
    E --> F{"existe values[i]?"}
    F -- "não" --> D
    F -- "sim" --> G{"ctx[i]"}
    G -- "rawtext" --> H["DESCARTA o valor (R56)<br/>nenhuma interpolação entra em script ou style"]
    G -- "attr" --> I["out = appendAttr(out, values[i])"]
    I --> J{"hydratable?"}
    J -- "sim" --> K["out += ' data-dxh-i=\"\"'"]
    G -- "child" --> L["childToString(values[i])"]
    L --> M{"hydratable?"}
    M -- "sim" --> N["envolve em &lt;!--dx:i--&gt; … &lt;!--/dx:i--&gt;"]
    M -- "não" --> O["concatena directo"]
    H --> D
    J -- "não" --> D
    K --> D
    N --> D
    O --> D
```

## `childToString` — como cada tipo de filho vira texto

🟢 `render.ts:78-124`

| Valor | Saída |
|---|---|
| `null` · `undefined` · `false` · `true` · `""` | nada |
| `TemplateResult` | recursão **sem marcadores** (é por isso que a hidratação usa substituição gerida — R60) |
| função (signal ou derivado) | chama-a e trata o resultado; um erro propaga para a fronteira |
| `list(...)` | concatena as linhas, cada uma como template aninhado |
| array | concatena item a item |
| `SuspenseResult` | **o `fallback`** — `renderToString` é síncrono, não espera |
| `ErrorBoundaryResult` | tenta os `children`; se lançar, `fallback(err)` — é **sempre** função |
| outro | `escape(String(v))` |

## `appendAttr` — a ordem das decisões

🟢 `render.ts:127-163`

```mermaid
flowchart TD
    A["out termina em nome=?"] -- "não casa" --> B["devolve out — valor DESCARTADO (F21)"]
    A -- "casa" --> C{"nome é ref, ou prefixo @?"}
    C -- "sim" --> D["remove a cauda nome= e devolve<br/>NUNCA desembrulha: chamar a função correria o handler no servidor (R55)"]
    C -- "não" --> E["v = desembrulha (chama a função, se for função)"]
    E --> F{"prefixo ?"}
    F -- "sim" --> G["v verdadeiro → escreve só o nome; falso → nada"]
    F -- "não" --> H{"prefixo ."}
    H -- "sim" --> I{"isUnsafeProp(nome)?"}
    I -- "sim" --> J["corta por inteiro, nem atributo inerte (R57)"]
    I -- "não" --> K["nome=\"escape(v)\""]
    H -- "não" --> L{"/^on/i sem @?"}
    L -- "sim" --> M["corta (R58)"]
    L -- "não" --> N{"v null ou false?"}
    N -- "sim" --> O["omite o atributo"]
    N -- "não" --> P{"v === true?"}
    P -- "sim" --> Q["atributo booleano: só o nome"]
    P -- "não" --> R{"isUrlAttr(nome)?"}
    R -- "sim" --> S["escape(sanitizeUrl(v))"]
    R -- "não" --> T["escape(v)"]
```
