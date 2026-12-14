# `transformModule` e o plugin `dx-externalize`

🟢 `server.ts:182-226`

```mermaid
flowchart TD
    A["transformModule(abs)"] --> B["esbuild.build · entryPoints [abs] · bundle true · write false"]
    B --> C["onResolve filtro /.*/"]
    C --> D{"kind === 'entry-point'?"}
    D -- "sim" --> E["null — é o módulo pedido"]
    D -- "não" --> F{"pluginData === DX_RESOLVE_SKIP?"}
    F -- "sim" --> G["null — deixa o esbuild resolver (corta a recursão)"]
    F -- "não" --> I["build.resolve(path, {importer, resolveDir, kind, pluginData: DX_RESOLVE_SKIP})"]
    I --> J{"r.errors?"}
    J -- "sim" --> K["devolve {errors} — o build falha e a rota dá 500 genérico"]
    J -- "não" --> L["served.add(r.path) — entra no grafo vigiado"]
    L --> M["{path: '/@fs' + r.path + '?v=' + versionOf(r.path), external: true}"]
    M --> N["o browser recebe um grafo de módulos, não um bundle"]
    N --> O["banner:<br/>import {createHotContext as __dxhot} from '/@dx/client.js'<br/>import.meta.hot = __dxhot('/@fs' + abs)"]
```

## Porque é que o `bundle: true` não junta nada

O esbuild só mostra ao plugin os imports se estiver em modo bundle. Como **todos** saem com `external: true`, não há junção: a saída é o módulo sozinho, com os seus `import` reescritos para URLs `/@fs…?v=N`. É esse o grão de que o HMR precisa — trocar um ficheiro, não a aplicação. 🟢 `server.ts:204`

## A versão que não se propaga

```mermaid
flowchart TD
    A["edição de counter.ts"] --> B["versions[counter.ts]: 1 → 2"]
    B --> C["o URL de counter.ts muda: ?v=1 → ?v=2"]
    C --> D["o browser re-importa counter.ts"]
    D --> E["os imports DENTRO do novo counter.ts<br/>continuam a apontar a graph.ts?v=1"]
    E --> F["o browser serve esse URL da cache:<br/>a MESMA instância de @dxjs/core"]
    F --> G["o signal guardado em hot.data continua ligado ao grafo vivo"]
    G --> H["contador preservado ao longo da edição"]
```

Uma versão **global** rebentava este desenho: `graph.ts?v=2` seria um módulo novo, com um grafo de signals novo, e o valor guardado ficaria órfão. 🟢 `server.ts:9-11`, `:118-122`
