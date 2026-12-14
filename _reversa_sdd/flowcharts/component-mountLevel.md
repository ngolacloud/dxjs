# Fluxograma — `mountLevel(host, level)` e `Outlet()`

> `packages/component/src/router.ts:244` e `:306` · o mesmo algoritmo, escrito duas vezes (achado F13).

```mermaid
flowchart TD
    A["effect sobre matchesSig()[level]"] --> B["key = lvl ? lvl.key : null"]
    B --> C{"key === curKey?"}
    C -- "sim" --> D["RETURN — o nível fica montado<br/>← é isto que preserva o layout partilhado"]
    C -- "não" --> E["curKey = key · token = ++gen"]
    E --> F{"havia algo montado?"}
    F -- "sim" --> G["disposeCur() — mata o anterior<br/>sem deixar efeitos nem listeners"]
    F -- "não" --> H["segue"]
    G --> I{"lvl existe?"}
    H --> I
    I -- "não" --> J["fica vazio"]
    I -- "sim" --> K["childCtx = { matches, depth: level + 1 }"]
    K --> L{"route.component ou route.load?"}
    L -- "component" --> M["place(component) já"]
    L -- "load (lazy)" --> N["load().then(mod => place(mod.default))"]
    M --> O{"token === gen?"}
    N --> O
    O -- "não" --> P["DESCARTA — chegou uma navegação mais recente"]
    O -- "sim" --> Q["disposeCur = provide(RouterContext, childCtx,<br/>() => mount(comp, host, lvl.ctx))"]
    Q --> R["onCleanup: stop() do effect + disposeCur()"]
```

## Porque a chave preserva o layout

A chave de um nível só inclui **os parâmetros introduzidos nesse nível**. Navegar de `/users/1/posts` para `/users/1/settings`:

| Nível | Chave antes | Chave depois | Resultado |
|---|---|---|---|
| `users/:id` (layout) | `users/:id|1` | `users/:id|1` | **mantém-se montado** |
| folha | `posts|` | `settings|` | remonta só esta |

🟢 `router.ts:196-199`, `:258-262`

## Diferença entre os dois sítios

| | `mountLevel` | `Outlet` |
|---|---|---|
| De onde vem a profundidade | argumento `level` | `inject(RouterContext).depth` |
| Onde monta | `host` recebido pelo `outlet(host)` | o elemento `<dx-outlet>` via `ref` |
| Dono | o `createRoot` do `outlet` | o root do layout envolvente |
| Sem contexto | não aplicável | não monta nada (R35) |

O resto — testemunho de geração, `disposeCur`, `curKey`, `provide`, `onCleanup` — é idêntico linha a linha. 🟡 **F13**
