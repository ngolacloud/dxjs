# Mapeamento do legado — módulo `shell`

**Pacote:** `@dxjs/shell@1.5.0` · `packages/shell` · 1 ficheiro, 334 linhas · 3 ficheiros de teste · depende de `@dxjs/core`, `@dxjs/dom` e `@dxjs/canvas`.
**Sem ADR próprio.**

## Superfície pública

| Símbolo | Linha | Natureza |
|---|---|---|
| `fuzzyMatch` | `index.ts:51` | score + posições dos caracteres que casaram |
| `fuzzyScore` | `index.ts:95` | só o score (`fuzzyMatch(...)?.score ?? null`) |
| `createCommandPalette` | `index.ts:129` | a paleta completa, com vista |
| `createToaster` | `index.ts:246` | toasts idempotentes, com vista |
| `topologyGraph` | `index.ts:305` | constrói um `Graph` do `@dxjs/canvas` |

## Internos relevantes

| Símbolo | Linha | Papel |
|---|---|---|
| `BOUNDARY` | `index.ts:37` | `Set` de `␣ - / _ : .` — os separadores que valem bónus |
| `highlightSegments` | `index.ts:103` | parte o título em texto e `<mark>` |
| `onKey` | `index.ts:164` | ArrowUp/Down, Enter, Escape — **ligado só ao `<input>`** |
| `runCommand` | `index.ts:155` | fecha e corre |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/fuzzy.test.ts` | ordem do ranking, não-subsequência, consulta vazia, bónus de contiguidade e fronteira |
| `test/highlight.test.ts` | segmentos de realce, consulta que só casa nas keywords, consulta vazia |
| `test/shell.test.ts` | paleta (filtrar, navegar com limites, correr o activo, clique na vista), toasts (idempotência por chave, chaves distintas) e **a topologia** («builds a canvas graph from services + links (invalid skipped)») |

São 10 testes ao todo. **Não cobrem** o foco e o teclado fora do campo (F57), os atributos ARIA em falta (F58), o caso de `toLowerCase` mudar o comprimento (F56), serviços com id duplicado (F60) nem `perColumn: 0` (F62).

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Corrigir o realce em Unicode | `index.ts:53`, `:117-124` | F56; a correcção honesta é comparar carácter a carácter com `toLowerCase()` por carácter, ou guardar o mapa de índices; mexer só no loop do realce não chega |
| Focar o campo ao abrir e ouvir o teclado no documento | `index.ts:180`, `:209` | F57; precisa de `ref` (o `@dxjs/dom` suporta) e de um listener de documento com remoção no teardown |
| Completar a semântica ARIA | `index.ts:182-199` | F58; obriga a dar `id` a cada item para o `aria-activedescendant` |
| Memoizar os resultados | `index.ts:134-144` | F59; o `@dxjs/core` tem derivados com cache e o pacote ainda não os importa |
| Tolerar serviços duplicados | `index.ts:314-329` | F60; decidir entre saltar, substituir ou propagar o erro |
| Expirar os toasts | `index.ts:246-283` | F61; um temporizador exige teardown determinista — o padrão está no `@dxjs/stream` |

## Dependentes

**Nenhum** — é uma das 16 folhas. O `@dxjs/canvas` é usado por aqui (é o único consumidor dele no monorepo). 🟢 `dependencies.md`
