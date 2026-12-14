# `streamChild` e `loadBounded` — o streaming em ordem

🟢 `render.ts:234-337`

## `loadBounded` — nenhum Suspense pendura a resposta

```mermaid
flowchart TD
    A["loadBounded(load, o)"] --> B{"timeout &gt; 0 ou signal?"}
    B -- "nenhum dos dois" --> C["Promise.resolve().then(load)"]
    B -- "sim" --> D{"signal.aborted já?"}
    D -- "sim" --> E["rejeita SEM chamar load()<br/>evita uma promessa rejeitada sem handler (R64)"]
    D -- "não" --> F["p = Promise.resolve().then(load)"]
    F --> G["timer = setTimeout(→ reject, timeout)"]
    G --> H["signal.addEventListener('abort', → reject)"]
    H --> I["corrida: p · timer · abort"]
    I --> J["settle(): clearTimeout E removeEventListener, sempre"]
    J --> K["resolve(valor) ou reject(erro)"]
```

O `settle` corre nos três desfechos, por isso um `load()` que nunca resolve **não deixa nada vivo no event loop**. 🟢 `render.ts:234-267`

## `streamChild(value, o, guarded)` — degradar sem truncar

```mermaid
flowchart TD
    A["streamChild(value, o, guarded)"] --> B{"tipo do valor"}
    B -- "TemplateResult" --> C["delega em streamView (recursão)"]
    B -- "função" --> D["chama e volta a entrar com o resultado"]
    B -- "list / array" --> E["item a item, em ordem"]
    B -- "SuspenseResult" --> F["await loadBounded(load, o)"]
    B -- "ErrorBoundaryResult" --> G["ver abaixo"]
    B -- "escalar" --> H["escape(String(v))"]
    F --> I{"resolveu?"}
    I -- "sim" --> J["emite o conteúdo resolvido"]
    I -- "não" --> K{"guarded?"}
    K -- "sim" --> L["RE-LANÇA: a fronteira acima,<br/>que tem a subárvore em buffer,<br/>desenha o seu fallback de forma atómica (R65)"]
    K -- "não" --> M["emite o SEU fallback no lugar<br/>o resto do documento continua a ser emitido (R65)"]
```

## A fronteira de erro acumula antes de emitir

```mermaid
flowchart TD
    A["ErrorBoundaryResult"] --> B["parts = [] — buffer local"]
    B --> C["streamChild(children, o, guarded = true)<br/>escrevendo em parts, não na saída"]
    C --> D{"lançou?"}
    D -- "não" --> E["emite parts.join('') — subárvore completa"]
    D -- "sim" --> F["DESCARTA parts por inteiro"]
    F --> G["fallback(err) — é sempre função"]
    G --> H["emite só o fallback"]
```

Sem este buffer, um erro a meio da subárvore deixaria meio filho já escrito na resposta, impossível de retirar. 🟢 `render.ts:288-298`

## Onde o buffer é descarregado

🟢 `render.ts:317-337`

```mermaid
flowchart LR
    A["buf cresce com strings e atributos"] --> B{"posição de filho?"}
    B -- "não (atributo)" --> A
    B -- "sim" --> C["yield buf · buf = ''"]
    C --> A
```

O corte só acontece em posições de filho, por isso **uma ligação de atributo nunca atravessa a fronteira de um pedaço** (R62) — e é por isso que o streaming em ordem não precisa de script nenhum no cliente.
