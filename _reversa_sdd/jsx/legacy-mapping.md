# Mapeamento do legado — módulo `jsx`

**Pacote:** `@dxjs/jsx@1.5.0` · `packages/jsx` · 3 ficheiros de origem, 248 linhas (**das quais 5 são runtime**) · 10 testes + 1 e2e com esbuild + 1 portão de tipos.
**Depende de:** `@dxjs/dom`. **É usado por:** ninguém (folha, opcional por desenho).
**ADR:** `docs/adr/0001-transport-port-and-adapters.md`.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `jsx` | `jsx-runtime.ts:21` | descritor; delega em `jsxElement` |
| `jsxs` | `jsx-runtime.ts:25` | **a mesma função** que `jsx` |
| `Fragment` | `jsx-runtime.ts:17` | reexportado do `@dxjs/dom` |
| `jsxDEV` | `jsx-dev-runtime.ts:11` | igual; descarta os argumentos de desenvolvimento |
| *namespace* `JSX` | `jsx-runtime.ts:158-223` | `Element`, `ElementType`, `ElementChildrenAttribute`, `IntrinsicAttributes`, `IntrinsicElements` |

## Onde vive o comportamento real

O pacote é quase só tipos: **todo** o comportamento de execução está no `@dxjs/dom`.

| Função | Ficheiro:linha | Papel |
|---|---|---|
| `jsxElement` | `dom.ts:56` | constrói `{_dxel, type, props}` |
| `realize` | `dom.ts:291` | descritor → DOM; **`createElement` sem namespace** (F81) |
| `bindProp` | `dom.ts:217` | o despacho das props |
| `realizeChildren` | `dom.ts:268` | filhos, incluindo âncoras reactivas |
| `renderOne` | `dom.ts:194` | o ramo `isElement` que perde a flag `svg` (F81) |
| `instantiate` | `dom.ts:458` | o que `list()` chama e que rebenta com um descritor (F82) |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/runtime.test.ts` (10) | atributo + filho de texto · filho reactivo com identidade do irmão preservada · atributo reactivo · `onClick` sem atributo em linha · componente a correr uma vez · `Fragment` sem invólucro · lista chaveada com identidade preservada (linhas em `html`) · interligação JSX↔`html` nos dois sentidos · `value` como propriedade viva · disposer a limpar nós e ouvintes |
| `test/e2e/run.mjs` | a prova forte: o esbuild compila um `.tsx` a sério e o resultado rende, reage ao clique e desmonta — mas está **fora** do `npm run check` (F87) |
| `test/types/ok.tsx` | tem de compilar limpo: componente, acessores, `aria-`/`data-`, `list()` com linhas `html`, interligação |
| `test/types/invalid.tsx` | 5 `@ts-expect-error`: `typ`, `disabled="yes"`, `onClick="go"`, `<Badge />` sem `label`, `<Badge count={1} />` |

**Fora de teste:** `ref`, `key`, `className`, `style`, `aria-*`, elementos personalizados e SVG — exactamente onde estão o F81, o F82, o F83 e o F85. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Fazer SVG funcionar | `dom.ts:291-309` e `:199` | F81; são **duas** correcções e um terceiro passo nos tipos: (a) `realize` precisa de saber se está em SVG e usar `createElementNS`; (b) `renderOne` tem de passar a flag `svg` ao ramo `isElement`; (c) `IntrinsicElements` precisa de uma interface própria para SVG (`d`, `viewBox`, `fill`, `stroke`, `cx`/`cy`/`r`, …). Sem (c), o runtime passa a desenhar e o `tsc` continua a recusar |
| Linhas JSX numa lista chaveada | `dom.ts:320-324`, `:386` | F82; `list()` tem de aceitar `TemplateResult \| ElementResult` e chamar `renderOne` em vez de `instantiate`. Só depois faz sentido decidir o que fazer com o `key` do elemento (hoje descartado em `dom.ts:218`) |
| `style` reactivo | `dom.ts:240-246`, `jsx-runtime.ts:93` | F83; o tipo tem de passar a `Reactive<string> \| Record<…>` e o ramo do objecto tem de entrar num efeito **e** remover as chaves que desaparecerem |
| Apanhar etiquetas mal escritas | `jsx-runtime.ts:220-222` | F84; tirar a assinatura de índice obriga a listar todas as etiquetas e fecha a porta aos elementos personalizados. O caminho usual é exigir um hífen no nome (`[tag: \`${string}-${string}\`]`), que separa as duas coisas |
| Props de elementos personalizados | `jsx-runtime.ts:220-222` | F85; sai de graça com a mudança acima, se o tipo do ramo com hífen for permissivo |
| Mais eventos | `jsx-runtime.ts:48-68` | F86; o runtime já aceita qualquer `onX`; é só declarar — ou declarar por assinatura de índice `on${Capitalize<string>}` |
| Pôr o e2e no portão | `package.json:28` | F87; `test:jsx` custa um `esbuild` — a ordem natural é `gate:no-eval && gate:jsx-types && test && test:jsx && gate:size` |

## Dependentes

**Nenhum** — é uma das 16 folhas, e por desenho: o JSX é opcional e nenhum pacote do kit o usa. O preço disso é que os defeitos acima só aparecem a quem o adopta, não ao CI do próprio repo. 🟢 medido
