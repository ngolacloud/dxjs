# Mapeamento do legado — módulo `core`

**Pacote:** `@dxjs/core@1.5.0` · `packages/core` · 3 ficheiros, 500 linhas · 4 ficheiros de teste · **zero dependências**.

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `signal` | `packages/core/src/graph.ts:334` | fábrica de estado reactivo |
| `computed` | `graph.ts:354` | valor derivado memoizado |
| `effect` | `graph.ts:366` | reacção com cleanup; devolve disposer |
| `batch` | `graph.ts:377` | agrupa escritas num só flush |
| `untrack` | `graph.ts:389` | leitura sem subscrição |
| `onCleanup` | `graph.ts:400` | regista cleanup no dono corrente |
| `onError` | `graph.ts:410` | fronteira de erro no dono corrente |
| `createRoot` | `graph.ts:418` | âmbito disponível; também desliga o rastreio |
| `setInspector` · `withoutInspector` | `graph.ts:82` · `:88` | instrumentação de DevTools |
| `createContext` · `provide` · `inject` | `context.ts:21` · `:29` · `:44` | injecção por âmbito de construção |
| Tipos | `graph.ts:12-33`, `:64-80`, `context.ts:11` | `Signal`, `Accessor`, `EqualsFn`, `SignalOptions`, `InspectNode`, `DxInspector`, `Context` |

## Internos (não exportados, mas onde vive o algoritmo)

| Função | Linha | Papel |
|---|---|---|
| `makeNode` | `graph.ts:105` | cria o nó e herda dono, `parent` e `ignored` |
| `readNode` · `writeNode` | `:145` · `:155` | leitura com registo de dependência · escrita com comparação |
| `markStale` | `:163` | fase push |
| `enqueue` | `:180` | fila de efeitos |
| `updateIfNecessary` | `:188` | fase pull |
| `update` | `:201` | recomputação, erro e escalada de observadores |
| `runErrorHandlers` | `:248` | subida pela árvore de donos |
| `cleanupNode` · `disposeNode` | `:265` · `:288` | teardown |
| `flush` | `:286` | escalonador com isolamento por efeito |

## Constantes

`CLEAN=0` · `CHECK=1` · `DIRTY=2` (`graph.ts:35-38`) · `LOOP_LIMIT=1_000_000` (`:285`)

## Rastreabilidade dos achados

| Achado | Caminho:linha |
|---|---|
| F6 — dependências truncadas quando um efeito lança | `graph.ts:218-230` |
| F7 — o erro do efeito sobe a quem escreveu no signal | `graph.ts:320-324` |
| F8 — `s(fn)` tratado como actualizador | `graph.ts:344-348` |
