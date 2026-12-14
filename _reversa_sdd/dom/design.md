# `dom` — Design Técnico

> **Unit:** módulo `dom` · **Gerado:** 2026-12-14 · 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Interface

| Símbolo | Assinatura | Devolve | Observação |
|---|---|---|---|
| `html` | `` html`…${v}…` `` | `TemplateResult` | Compila uma vez por *call-site*; os literais **são** a chave da cache |
| `render` | `(fn: () => TemplateResult, host: Element)` | `dispose` | Monta e devolve o descarte |
| `list` | `(items: Accessor<T[]>, render: (item, i) => TemplateResult, key?: (item, i) => K)` | binding | Com `key`: reconciliação por chave, raiz por linha |
| `escape` | `(s: string)` | `string` | **Não** serve o renderizador vivo (R27) |
| `sanitizeUrl` | `(value: string)` | `string` | `""` quando o esquema é proibido |

### Os cinco *sinks* 🟢

| Forma no template | *Sink* | Escapa? |
|---|---|---|
| filho de texto | `textContent` / `createTextNode` | intrinsecamente |
| `attr=${}` | `setAttribute` | intrinsecamente |
| `.prop=${}` | propriedade do elemento | — (**recusa** propriedades de HTML cru) |
| `?attr=${}` | `toggleAttribute` | booleano |
| `@event=${}` | `addEventListener` | **nunca** um `on*=` inline |

`ref=${}` é o sexto ponto, e **não é reactivo**: dispara uma vez (F11).

## Fluxo Principal

### 1. Varrimento de contexto (`scanContexts`, `dom.ts:78-100`) 🟢

Máquina de estados minúscula — dentro/fora de tag, dentro de aspas — que decide, para
cada interpolação, se ela cai num atributo ou em texto. O resultado escolhe o
marcador: `__dxm_attr__` (atributo) ou `<!--dxm-->` (comentário, para texto).

### 2. Compilação com cache por *call-site* (`dom.ts:66-124`) 🟢

`WeakMap<TemplateStringsArray, HTMLTemplateElement>`: a identidade do array de
literais **é** a chave, logo cada local de chamada compila uma vez e a entrada morre
com o código.

**Há duas caches**, porque o mesmo literal parseado sob um pai SVG precisa de ser
embrulhado em `<svg>` para nascer no namespace certo (ADR 0016).

### 3. Instanciação e ligação

Clonar o `<template>`, percorrer os marcadores, ligar cada *thunk* ao seu *sink*.
`bindAttr` decide **pelo nome** antes de tocar no valor — a mesma ordem que o
`@dxjs/server` teve de aprender ([ADR 0009](../adrs/0009-eventos-e-refs-sao-exclusivos-do-cliente.md)).

### 4. Reconciliação de lista com chave (`dom.ts:366-425`) 🟢

```mermaid
flowchart TD
  A["effect: arr = items()"] --> B["para cada item: k = key(item, i)"]
  B --> C{"rows.has(k)?"}
  C -- sim --> D["reaproveita a Instance — os nós mantêm identidade"]
  C -- não --> E["buildRow: createRoot PRÓPRIO"]
  D --> F["ordered.push(row)"]
  E --> F
  F --> G["remove as chaves que já não aparecem: dispose + removeChild"]
  G --> H["reordena: insertBefore(n, anchor) por ordem"]
```

Duas subtilezas que explicam porque é assim e não mais simples:

1. **Cada linha vive no seu próprio `createRoot`.** Se as ligações da linha fossem criadas dentro do efeito da lista, pertenceriam a esse efeito — e um efeito dispõe tudo o que possui sempre que volta a correr, por isso a **primeira** alteração mataria as ligações das linhas que ficam.
2. **O `createRoot` corre o `render` sem rastreio** (`Listener = null`, R21), logo ler um signal ao construir uma linha não subscreve a lista inteira.

### 5. A âncora é a autoridade de posição (`dom.ts:336-341`) 🟢

Um binding de filho é instanciado dentro do `DocumentFragment` do template e **depois**
movido para o host pelo `render`/`mount` — o `parent` original fica obsoleto. Por isso
`into()` lê `anchor.parentNode` **a cada operação**: a âncora viaja sempre com os
irmãos.

### 6. Saneamento de esquema (`escape.ts:22-61`) 🟢

```
probe = valor sem caracteres de controlo (U+0000–U+0020), em minúsculas
se probe casa /^(javascript|vbscript):/                                   → ""
se probe começa por "data:" e value.trim() não casa
        /^data:(image|audio|video|font)\//                                → ""
senão                                                                     → valor intacto
```

A remoção dos caracteres escondidos é o que apanha `java\tscript:` e quebras de linha
antes do esquema. `data:` de media continua permitido para que
`<img src=data:image/…>` funcione sob `img-src 'self' data:`.

## Fluxos Alternativos

- **Interpolação parcial num atributo:** lança, em vez de concatenar às cegas (R26).
- **`.prop` de HTML cru:** recusado **em silêncio** — sem erro, sem aviso (R23).
- **`on*` sem `@`:** recusado e o atributo é removido (R24).
- **Filho sob `<foreignObject>`:** volta a HTML, mesmo dentro de um `<svg>` (R28).
- **Forma assíncrona já com dados:** não é «pendente»; é o que o `keepPrevious` explora (R30).
- **Lista sem `key`:** caminho não-keyed, sem reaproveitamento por identidade.

## Dependências

- **`@dxjs/core`** — signals, efeitos, posse e, decisivamente, `createRoot` com `Listener = null`. 🟢
- **Nada mais.** A aceitação **estrutural** das formas assíncronas (R29) existe precisamente para não depender de `@dxjs/transport`, `@dxjs/query` nem `@dxjs/stream`: evitar o ciclo é requisito explícito. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Um só `innerHTML`, sobre literais de código | `dom.ts:1-13` · [ADR 0003](../adrs/0003-templates-sem-eval.md) | 🟢 |
| Cache por *call-site* com `WeakMap`, e **duas** caches por causa do SVG | `dom.ts:66-124` | 🟢 |
| Raiz por linha de lista com chave | `dom.ts:366-425` · [ADR 0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md) | 🟢 |
| Âncora lida a cada operação, em vez de `parent` guardado | `dom.ts:336-341` | 🟢 |
| Namespace herdado do pai, excepto `<foreignObject>` | `dom.ts:72-76` · [ADR 0016](../adrs/0016-templates-aninhados-herdam-o-namespace-svg.md) | 🟢 |
| Aceitação estrutural do assíncrono para evitar ciclo de dependências | `async.ts:6-8, 38-60` | 🟢 |
| `escape` fora do caminho vivo | `escape.ts:1-6` | 🟢 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| cache HTML | `WeakMap` de módulo | Uma entrada por *call-site*; morre com o código |
| cache SVG | `WeakMap` de módulo | Idem, para literais sob pai SVG |
| `rows` da lista | por binding de lista | `Map<K, Instance>`; entradas criadas/removidas por chave |
| `anchor` | por binding de filho | Nó-comentário; o `parentNode` é relido a cada operação |

## Observabilidade

Nenhuma própria. Os nós criados herdam a instrumentação do `@dxjs/core` (R22), que é
o que o `@dxjs/devtools` lê. 🟢

## Riscos e Lacunas

- 🟡 **F9 — Assimetria entre JSX e `html`.** O caminho JSX tem açúcar que o `html` não tem: `style` como objecto (escrito pelo CSSOM), `className`, e o conjunto `AS_PROPERTY` (`value`, `checked`, `selected`, `indeterminate`) ligado como propriedade viva. Em `html` o autor escreve `.value=${}` à mão. **A documentar na spec, não é defeito.** (`dom.ts:205-212, 232-251`)
- 🟡 **F10 — `sanitizeUrl` testa o esquema no valor limpo e o `data:` no valor original** (`probe` vs `value.trim()`). A assimetria **falha fechada** — `data:\timage/png` é bloqueado em vez de passar — mas é um ponto a **não «simplificar» sem teste**. (`escape.ts:56-60`)
- 🟡 **F11 — `ref` não é reactivo:** dispara uma vez. O contrato é o mesmo nos dois caminhos, mas só está escrito em comentário. (`dom.ts:140-147`)
- 🔴 **JSX dentro de `<svg>` continua no espaço XHTML.** Medido a 2026-12-13: `<svg><path/></svg>` por JSX dá `namespaceURI` xhtml (contra `…/2000/svg` no caminho `` html`` ``) e o atributo sai `viewbox`; o mesmo acontece a JSX dentro de um `<svg>` de `` html`` `` — `dom.ts:199` deita fora a marca. **Por decidir pelo dono** (ver ADR 0016 §4).
- 🔴 **Linha JSX dentro de `list()`** dá `TypeError: Cannot read properties of undefined (reading 'length')`. Medido. Faz par com a lacuna anterior.
