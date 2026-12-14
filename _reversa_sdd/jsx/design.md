# `jsx` — Design Técnico

> **Unit:** módulo `jsx` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `jsx` / `jsxs` | `(type, props, key?)` ⇒ descritor; **a mesma função** |
| `jsxDEV` | O mesmo, descartando a posição no ficheiro e o `self` |
| `Fragment` | `Symbol.for("dxjs.Fragment")` |
| `JSX.IntrinsicElements` | 38 elementos + assinatura de índice |

## Fluxo Principal

### O caminho completo, do `<tag/>` ao DOM 🟢

```mermaid
flowchart TD
  A["app.tsx: &lt;div class={() =&gt; cls()}&gt;"] --> B["tsc/esbuild: jsx=react-jsx<br/>jsxImportSource=@dxjs/jsx"]
  B --> C["jsx(type, props, key) em jsx-runtime.ts"]
  C --> D["jsxElement(type, props) — @dxjs/dom"]
  D --> E["descritor {_dxel: true, type, props}"]
  E --> F["render() / mount() → renderOne → realize()"]
  F --> G{type}
  G -- Fragment --> H["realizeChildren(props.children)"]
  G -- função --> I["corre UMA vez: renderOne(type(props))"]
  G -- string --> J["document.createElement(type)"]
  J --> K["bindProp por cada prop"]
  K --> K1["key → ignorada"]
  K --> K2["ref → chamada uma vez com o elemento"]
  K --> K3["onX / on:x → addEventListener"]
  K --> K4["className → class"]
  K --> K5["style objecto → style.setProperty (UMA vez)"]
  K --> K6["value/checked/selected/indeterminate → propriedade viva"]
  K --> K7["resto → effect + setAttribute (URLs saneadas)"]
  J --> L["children → realizeChildren"]
  L --> M{child}
  M -- "função ou list()" --> N["âncora + bindChild (reactivo)"]
  M -- "template/descritor/valor" --> O[renderOne]
```

O ponto que o pacote quer provar **está provado**: não há caminho nenhum de `jsx()` até
`innerHTML` de dados nem até um atributo `on*=` em linha — os sinks são `addEventListener`,
`setAttribute`, `textContent` e propriedades, **os mesmos do `html\`…\``**. 🟢

### A75 · Construção do descritor (`jsx-runtime.ts:21-25`) 🟢

`jsx(type, props)` devolve `jsxElement(type, props)`; `jsxs` **é a mesma função**
(`export { jsx as jsxs }`), porque um descritor instanciado uma só vez não distingue filhos
estáticos de dinâmicos. `jsxDEV` faz o mesmo e descarta os argumentos de desenvolvimento.

### A76 · Ordem de despacho do `bindProp` (`dom.ts:217-238`) 🟢

`key` → `ref` → eventos (`on` + maiúscula, ou `on:`) → `className`→`class` → `style` objecto
→ propriedades vivas (`AS_PROPERTY`) → atributo genérico num efeito. Um nome `on*` que
**não** case com o formato reconhecido (p. ex. `onclick` minúsculo, vindo de um *spread*) é
recusado **sem se tornar atributo** — é a auditoria **M1** codificada.

### A77 · A superfície de tipos (`jsx-runtime.ts:48-74`, `:174-223`) 🟢

9 elementos com atributos próprios (`a`, `img`, `input`, `button`, `label`, `form`, `option`,
`select`, `textarea`), 29 com os atributos comuns, 19 manipuladores de eventos, `aria-*` e
`data-*` sempre permitidos por assinatura de índice de *template literal*, e uma assinatura
de índice final `[tag: string]: HTMLAttributes` para elementos personalizados.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| `key` numa prop | Ignorada (R186) |
| `onclick` minúsculo | Recusado, sem virar atributo (R189) |
| Atributo a `null`/`false` | Removido; `true` ⇒ string vazia (R191) |
| Filho função ou `list()` | Âncora + ligação reactiva (R193) |
| Etiqueta desconhecida | Compila (assinatura de índice) e cria o elemento tal e qual |

## Dependências

**`@dxjs/dom`** — e é a totalidade do runtime: 5 linhas que delegam. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| JSX **opcional**, nunca obrigatório | `index.ts:1-2` | 🟢 |
| Compilar para o renderizador existente, sem VDOM | `jsx-runtime.ts:3-4` | 🟢 |
| `jsx` e `jsxs` unificados | `jsx-runtime.ts:25` | 🟢 |
| `key` aceite para não partir o transformador, e ignorada | `dom.ts:218` | 🟢 |
| Tipos como produto principal; runtime mínimo | 243 de 248 linhas | 🟢 |
| Portão de tipos por fixtures positiva e negativa | `test/types/` | 🟢 |

## Estado Interno

Nenhum: `jsx()` é uma função pura que devolve um descritor. Todo o estado é do
`@dxjs/dom`. 🟢

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F81 — JSX nunca cria elementos no namespace SVG — nos tipos nem no runtime.** O
  `realize()` chama `document.createElement(type)` **sem condição**, enquanto o caminho
  `html\`…\`` tem uma máquina inteira para isto (`svgCache`, `inSvg`, reparse dentro de um
  `<svg>`). **Medido:** `<svg><path/></svg>` por JSX sai com `namespaceURI`
  `…/1999/xhtml` nos **dois** elementos, e o atributo chega minúsculo (`viewbox`); o mesmo
  marcador em `html\`…\`` sai em `…/2000/svg`. Pior: um descritor JSX **dentro** de um
  `<svg>` de `html\`…\`` também sai em xhtml, porque o ramo `isElement` do `renderOne`
  **deita fora a flag `svg`** que recebeu. E os tipos rejeitam `d`, `viewBox`, `cx`/`cy`/`r`
  de qualquer forma (medido com `tsc`), apesar de `IntrinsicElements` **listar** `svg` e
  `path`. Um ícone ou um *sparkline* escrito em JSX não desenha nada — o elemento está no
  DOM, com o nome certo, e é invisível.
- 🔴 **F82 — Uma linha JSX dentro de `list()` rebenta, e `key` num elemento não serve para
  nada.** O `list()` chama `instantiate(lr.render(item, i), …)` directamente, e o
  `instantiate` faz `compile(view.strings)`. **Medido:** com uma função de linha que devolve
  `jsx("li", …)`, `render` lança `TypeError: Cannot read properties of undefined (reading
  'length')`. A assinatura de `list()` só aceita `TemplateResult`, por isso o caminho está
  fechado nos tipos — mas `DxChild` aceita `ListResult<any>` como filho e
  `IntrinsicAttributes` declara `key`. **Quem autora só em JSX não consegue escrever uma
  lista chaveada:** tem de descer a `html\`…\`` para as linhas. E a armadilha para quem chega
  do React está armada nos dois lados — `<li key={id}>` passa no `tsc` (medido) e é ignorado
  em silêncio no runtime.
- 🟡 **F83 — `style` como objecto não é reactivo, e a forma reactiva é proibida pelos
  tipos.** O ramo do objecto percorre as chaves **uma vez** e chama `setProperty`; não há
  efeito nem remoção do que desaparecer. **Medido:** depois de `w.set("99px")`, o atributo
  continua `width: 10px; background-color: red;`. E `style={() => "color:red"}` é
  **rejeitado** pelo `tsc` embora o runtime o suporte: cairia no atributo genérico, dentro de
  um efeito, e funcionaria. É a única prop do sistema que foge ao contrato «valor ou acessor»
  — e foge **nos dois sentidos ao mesmo tempo**.
- 🟡 **F84 — Uma etiqueta mal escrita passa no verificador de tipos.** **Medido:**
  `<dvi class="typo-no-tag" />` compila limpo, por causa da assinatura de índice. As 5
  asserções do `invalid.tsx` cobrem props erradas e props em falta; **nenhuma cobre uma
  etiqueta errada**. O pacote existe para dar «editor/tsc type-checking» e deixa passar o
  erro de escrita mais comum de todos.
- 🟡 **F85 — Elementos personalizados não podem levar atributos próprios.** A assinatura de
  índice é permissiva na **etiqueta** e fechada nas **props**: devolve `HTMLAttributes`, que
  não tem `value`. **Medido:** `<my-widget value="x" />` é rejeitado. Só `aria-*` e `data-*`
  escapam — o contrário do que um consumidor de *web components* precisa.
- 🟡 **F86 — A lista de eventos tem 19 nomes e não há como acrescentar um.** **Medido:**
  `onDrop`, `onWheel` e `onPaste` são rejeitados em `<div>`, embora o runtime aceite
  **qualquer** `onX`. *Drag-and-drop*, roda do rato e colar ficam fora do JSX tipado sem um
  *cast* — num kit que tem uma `dataTable` com reordenação e um `canvas` com interacção.
- 🟡 **F87 — `npm run check` nunca compila um único `.tsx`.** `check` = `gate:no-eval` +
  `gate:jsx-types` + `npm test` + `gate:size`; o `gate:jsx-types` só verifica tipos
  (`noEmit`), e `npm test` corre `packages/*/test/*.test.ts` — o `.tsx` → esbuild → DOM vivo
  está em `test:jsx`, **fora** do `check`. É a mesma forma de `test:csp`, `test:hmr` e
  `typecheck:consumer`: os portões que apanhariam uma regressão de integração são os que não
  correm por omissão.
- 🟡 **F88 — Os 10 testes de runtime não tocam em `ref`, `key`, `className`, `style`,
  `aria-*`, elemento personalizado nem SVG** — exactamente a superfície onde estão o F81, o
  F82, o F83 e o F85. O teste da lista chaveada usa linhas em `html\`…\``, por isso o caminho
  partido do F82 é invisível para ele. **A cobertura mede o que funciona**; quatro dos cinco
  defeitos estão a uma asserção de distância.
