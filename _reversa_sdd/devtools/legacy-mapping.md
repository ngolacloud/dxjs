# Mapeamento do legado — módulo `devtools`

**Pacote:** `@dxjs/devtools@1.5.0` · `packages/devtools` · **1 ficheiro**, 164 linhas · 2 ficheiros de teste (3 + 2).
**Depende de:** `@dxjs/core` (`setInspector`, `withoutInspector`) e `@dxjs/dom` (`html`, `render`). **É usado por:** ninguém (folha).

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createDevtools` | `index.ts:39` | instala o inspector e capta o grafo |
| `devtoolsPanel` | `index.ts:114` | a vista, em `html\`…\`` |
| `renderPanel` | `index.ts:162` | monta a vista sem auto-observação |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `publish` | `index.ts:44` | reconstrói o array a cada evento (F106) |
| `formatValue` | `index.ts:96` | os três degraus de formatação |
| `rows` | `index.ts:118` | o filtro composto do painel |
| `chip` | `index.ts:124` | o botão de filtro (F112) |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/devtools.test.ts` | captura com tipo, nome, valor e `runs` para sinal, computado e efeito · `disposed` marcado e excluído do `live()` · nada capturado depois do `stop()` |
| `test/panel.test.ts` | uma linha por nó, valores e contagens a actualizar ao vivo numa escrita · os dois filtros (esconder descartados e por tipo) |

**Fora de teste:** F106 a F112, o `clear()`, e os degraus do `formatValue`. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Tirar o custo quadrático | `index.ts:44-46` | F106; duas vias, ambas pequenas: publicar por lote num microtask (`queueMicrotask` com um sinalizador de «sujo»), ou substituir o array por `Map` + contador de versão — esta última muda o tipo público `nodes: Accessor<DevtoolsNode[]>` e obriga a mexer no painel |
| Corrigir o comentário | `index.ts:112` | F107; a forma certa já existe (`renderPanel`); o comentário é que aponta para a errada |
| Proteger o *slot* do inspector | `index.ts:48`, `:84` | F108; o `@dxjs/core` é que tem o *slot* único — aqui o mínimo é detectar que já havia um inspector e avisar, e no `stop()` repor o anterior em vez de pôr `null` |
| Corrigir a justificação | `index.ts:158-161` | F109; o embrulho fica, a frase é que tem de dizer o que **medimos**: observa-se a si próprio e enche a vista, não faz ciclo |
| Não reter valores | `index.ts:50`, `:70` | F110; limpar o `value` no `onDispose`, ou guardar só a sua forma formatada |
| Linhas com chave | `index.ts:143-152` | F111; `list(rows, (n) => n.id, (n) => html\`…\`)` — a chave já existe |
| `type="button"` | `index.ts:125-129` | F112; uma palavra |

## Dependentes

**Nenhum** — é uma das 16 folhas. 🟢 medido. O inspector é opcional por desenho: sem ele, o caminho quente do `@dxjs/core` é uma única verificação de nulo (R221), e é essa a razão de o pacote existir em separado.
