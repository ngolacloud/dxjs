# `jsx` — `@dxjs/jsx`

> **Unit:** módulo `jsx` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «optional type-safe JSX for dxjs that compiles to the existing reactive renderer
> (**no VDOM, no eval, CSP-safe**) and interleaves with html\`…\`» 🟢 `index.ts:1-2`

O pacote tem 248 linhas **das quais o runtime são 5**: duas funções de três linhas que
delegam em `jsxElement` do `@dxjs/dom`. Tudo o resto é a **superfície de tipos** — e é aí
que vive o valor, e também os defeitos. 🟢

`packages/jsx` · 3 ficheiros de origem, 248 linhas · 10 testes de execução + 1 e2e com
esbuild + 1 portão de tipos (2 fixtures) · depende de `@dxjs/dom` · **ninguém o usa**:
nenhum pacote, nenhum exemplo, nenhum e2e; nas docs só é **mencionado**
(`docs/src/pages.ts:651`). Folha, e **opcional por desenho**. 🟢 medido

## Responsabilidades

- Traduzir `jsx(type, props)` para o descritor que o renderizador do `@dxjs/dom` já conhece. 🟢
- Dar verificação de tipos no editor e no `tsc` para 38 elementos e 19 eventos. 🟢
- Interligar com `html\`…\`` nos dois sentidos. 🟢
- Provar que nenhum caminho leva a `innerHTML` de dados nem a `on*=` em linha. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R184 | **A configuração é `"jsx": "react-jsx"` + `"jsxImportSource": "@dxjs/jsx"`**; o transformador importa o subcaminho `@dxjs/jsx/jsx-runtime` | 🟢 |
| R185 | **`jsx` e `jsxs` são a mesma função** — um descritor instanciado uma vez não precisa da distinção | 🟢 |
| R186 | **`key` é aceite pela assinatura e ignorada:** o dxjs chaveia listas com `list()`, não com `key`. **Medido:** `jsx("li", {key: 7, id: "k"})` rende `<li id="k">x</li>` | 🟢 medido |
| R187 | **Um componente é uma função `(props) => Element`** que corre **uma só vez**, dentro do *owner* activo | 🟢 |
| R188 | **`Fragment` é um símbolo partilhado** (`Symbol.for("dxjs.Fragment")`) e rende os filhos sem invólucro | 🟢 |
| R189 | **Eventos só por `addEventListener`**: `onClick` e `on:click` passam, **`onclick` é recusado sem virar atributo** (M1) | 🟢 |
| R190 | **`className` é traduzido para `class`** e `value`/`checked`/`selected`/`indeterminate` ligam como **propriedade viva** | 🟢 medido |
| R191 | **Atributos genéricos passam por um efeito**: `null`/`false` removem, `true` dá string vazia, e atributos que carregam URL são saneados contra `javascript:`/`data:text/html` (H1) | 🟢 |
| R192 | **`ref` recebe o elemento real uma única vez**, no momento da ligação; **não é reactivo** | 🟢 |
| R193 | **Um filho que seja função ou `list()` ganha uma âncora** e a mesma ligação reactiva do caminho `html`; os restantes são realizados de imediato | 🟢 |
| R194 | **O portão de tipos é uma prova por duas fixtures:** `ok.tsx` tem de compilar limpo e `invalid.tsx` tem 5 `@ts-expect-error` — se um deles deixar de ser erro, o `tsc` acusa directiva inútil e `gate:jsx-types` falha | 🟢 |
| R195 | **`aria-*` e `data-*` são sempre permitidos em qualquer elemento**, por assinatura de índice de *template literal*. **Medido:** `<div aria-hidden="true" data-x="1" />` compila limpo | 🟢 medido |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `jsx(type, props, key)` ⇒ descritor `{_dxel: true, type, props}` | Must | Sem VDOM, sem `eval` |
| RF-02 | `jsxs` como alias e `jsxDEV` a descartar os argumentos de dev | Must | R185 |
| RF-03 | `Fragment` sem invólucro | Must | R188 |
| RF-04 | Componente a correr uma vez, no *owner* activo | Must | R187 |
| RF-05 | Ordem do `bindProp` | Must | `key` → `ref` → eventos → `className` → `style` → propriedades vivas → atributo |
| RF-06 | `onclick` minúsculo recusado | Must | Nem evento nem atributo (M1) |
| RF-07 | URL saneada em atributos que a carregam | Must | H1 |
| RF-08 | Interligação JSX ↔ `html\`…\`` | Must | Nos **dois** sentidos |
| RF-09 | Tipos: 9 elementos próprios, 29 comuns, 19 eventos, `aria-*`/`data-*` | Must | R195 |
| RF-10 | Portão `gate:jsx-types` com as 2 fixtures | Must | R194 |
| RF-11 | SVG | Should | 🔴 **não existe, nos tipos nem no runtime** (F81) |
| RF-12 | Lista chaveada escrita em JSX | Should | 🔴 **rebenta** (F82) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Nenhum caminho até `innerHTML` de dados ou `on*=` | `jsx-runtime.ts:1-9`, `dom.ts:217-263` | 🟢 |
| Correcção | 🔴 **JSX nunca cria elementos no namespace SVG** | `dom.ts:297` vs `:108-125` (F81, medido) | 🟢 |
| Correcção | 🔴 **Linha JSX dentro de `list()` lança `TypeError`** | `dom.ts:386`, `:459` (F82, medido) | 🟢 |
| Correcção | 🟡 **`style` objecto não reage, e a forma reactiva não compila** | `dom.ts:240-246`, `jsx-runtime.ts:93` (F83, medido) | 🟢 |
| Tipos | 🟡 **Etiqueta mal escrita compila limpo** (`<dvi />`) | `jsx-runtime.ts:220-222` (F84, medido) | 🟢 |
| Tipos | 🟡 **Elementos personalizados não levam atributos próprios** | `jsx-runtime.ts:220-222` (F85, medido) | 🟢 |
| Tipos | 🟡 **19 eventos fixos: `onDrop`, `onWheel`, `onPaste` rejeitados** | vs `dom.ts:224-234` (F86, medido) | 🟢 |
| Processo | 🟡 **`npm run check` nunca compila um único `.tsx`** | `package.json:17`, `:25`, `:28` (F87) | 🟢 |
| Cobertura | 🟡 **Os 10 testes não tocam em `ref`, `key`, `className`, `style`, `aria-*`, custom element nem SVG** | `test/runtime.test.ts:70-100` (F88) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado <div class={() => cls()}>
Quando se rende
Então o atributo acompanha o signal, sem VDOM

Dado onClick e on:click
Quando se ligam
Então são addEventListener, sem atributo em linha

Dado onclick minúsculo vindo de um spread
Quando se liga
Então é recusado e não vira atributo

Dado key={7} num <li>
Quando se rende
Então o atributo não aparece e nada falha

Dado um componente
Quando se rende duas vezes o mesmo descritor
Então a função corre uma só vez por instância

Dado um Fragment
Quando se rende
Então os filhos entram sem invólucro

Dado value num <input>
Quando se liga
Então é propriedade viva, não atributo

Dado <svg><path/></svg> em JSX
Quando se rende
Então 🔴 hoje sai em xhtml e não desenha (F81)

Dado uma linha de list() escrita em JSX
Quando se rende
Então 🔴 hoje lança TypeError (F82)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Runtime e segurança (RF-01…RF-08) | **Must** | É a tese provada pelo e2e |
| Portão de tipos (RF-10) | **Must** | É a prova das fixtures |
| SVG (RF-11) | **Must** | 🔴 `IntrinsicElements` já lista `svg` e `path` |
| Lista chaveada em JSX (RF-12) | **Must** | 🔴 quem autora só em JSX não consegue escrever uma lista |
| Eventos extensíveis (F86) | Should | Falta `onDrop`/`onWheel`/`onPaste` |
| Atributos de *web components* (F85) | Should | Hoje só por `data-*` ou *cast* |
| VDOM, reconciliação por `key` | **Won't** | Contrário ao desenho (R186) |
| JSX obrigatório | **Won't** | É **opcional** por desenho |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `jsx-runtime.ts:21-25` | `jsx`, `jsxs`, `Fragment` | 🟢 10 testes |
| `jsx-dev-runtime.ts:11-13` | `jsxDEV` | 🟢 e2e |
| `jsx-runtime.ts:48-74`, `:174-223` | superfície de tipos | 🟡 2 fixtures |
| `dom.ts:217-263` | `bindProp` (herdado) | 🟢 |
| `e2e/run.mjs` | esbuild → happy-dom | 🟡 **fora do `check`** (F87) |

## Referências

`code-analysis.md` cap. 15 (R184–R195, F81–F88, A75–A77) ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) ·
[ADR 0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) ·
[ADR 0009](../adrs/0009-eventos-e-refs-sao-exclusivos-do-cliente.md) ·
[ADR 0016](../adrs/0016-templates-aninhados-herdam-o-namespace-svg.md) (F81 é o mesmo tema no caminho JSX) ·
`_reversa_sdd/dom/` · `jsx/legacy-mapping.md`
