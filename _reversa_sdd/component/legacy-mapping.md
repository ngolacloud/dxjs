# Mapeamento do legado — módulo `component`

**Pacote:** `@dxjs/component@1.5.0` · `packages/component` · 3 ficheiros, 497 linhas · 6 ficheiros de teste · depende de `@dxjs/core` e `@dxjs/dom`.

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `component` | `packages/component/src/index.ts:20` | auxiliar de tipagem (identidade) |
| `mount` | `index.ts:37` | monta num host; devolve disposer idempotente |
| `onMount` | `index.ts:28` | callback após os nós estarem no DOM |
| `defineElement` | `element.ts:32` | embrulha um componente como custom element |
| `createRouter` | `router.ts:174` | router da History API, com rotas aninhadas |
| `Outlet` | `router.ts:305` | slot do filho activo num layout |
| re-exportações do core | `index.ts:58-59` | `onCleanup`, `onError`, `createContext`, `provide`, `inject`, `Context` |
| Tipos | `index.ts:14`, `router.ts:42-96`, `element.ts:13-22` | `Component`, `Route`, `RouteContext`, `Router`, `RouterOptions`, `Guard`, `Match`, `MatchLevel`, `DefineElementOptions`, `ElementProps` |

## Internos do router

| Função | Linha | Papel |
|---|---|---|
| `safeDecode` | `router.ts:34` | escape malformado não derruba o router (L3) |
| `ownNames` | `router.ts:110` | nomes de parâmetro introduzidos por um nível |
| `joinPath` | `router.ts:120` | junta prefixo e caminho sem barras duplicadas |
| `flatten` | `router.ts:129` | árvore → uma entrada por folha, com a cadeia |
| `compile` | `router.ts:143` | padrão → RegExp, com metacaracteres escapados |
| `getLocation` | `router.ts:166` | lê `globalThis.location` com omissões seguras |
| `buildLevels` | `router.ts:180` | params, loaders e chave por nível |
| `resolve` | `router.ts:205` | correspondência, guardas e fallback |
| `mountLevel` | `router.ts:244` | monta um nível, com testemunho de geração |

## Rastreabilidade dos achados

| Achado | Caminho:linha |
|---|---|
| F12 — loaders correm antes das guardas | `router.ts:205-226` + `:186-194` |
| F13 — `mountLevel` e `Outlet` duplicados | `router.ts:244-281` e `:306-345` |
| F14 — bloqueio sem `fallback` dá ecrã vazio | `router.ts:227-232` |
