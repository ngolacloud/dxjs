# `dom` — `@dxjs/dom`

> **Unit:** módulo `dom` · **Gerado:** 2026-12-14 pelo Redator · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

O renderizador seguro: transforma `` html`…` `` em DOM vivo, ligando *thunks* a *sinks*
que escapam por construção. É o pacote onde mora o **único `innerHTML` do motor** — e
onde se prova que isso não é um vector, porque corre sobre literais de código e nunca
sobre dados. 🟢

`packages/dom` · 4 ficheiros, 776 linhas (`dom.ts` 486, `async.ts` 222, `escape.ts` 61,
`index.ts` 7) · 8 ficheiros de teste · depende só do `@dxjs/core` · **10 dependentes**. 🟢

## Responsabilidades

- Compilar um *tagged template* **uma vez por *call-site*** e cloná-lo por instância. 🟢
- Decidir, por varrimento, se cada interpolação cai em atributo ou em texto. 🟢
- Ligar *thunks* aos cinco *sinks*: texto, `attr`, `.prop`, `?attr`, `@event` (+ `ref`). 🟢
- Escapar por construção e sanear esquemas de URL. 🟢
- Reconciliar listas com chave, com uma raiz por linha. 🟢
- Resolver o espaço de nomes SVG pelo pai. 🟢
- Aceitar formas assíncronas **estruturalmente**, para não depender de `transport`/`query`/`stream`. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R23 | **`.prop` nunca é sink de HTML cru:** `innerHTML`, `outerHTML` e `srcdoc` são recusados **em silêncio** (`dom.ts:158-167`) | 🟢 |
| R24 | **Um nome `on*` sem o prefixo `@` é recusado** e o atributo removido; o único caminho de evento é `addEventListener`. Vale em `html` **e** em JSX (onde apanha o `onclick` minúsculo vindo de um *spread*) | 🟢 |
| R25 | **Atributos que carregam URL passam por `sanitizeUrl`** nos dois caminhos e também no renderizador de string do SSR | 🟢 |
| R26 | **A interpolação tem de ser o atributo inteiro:** `class="a ${b}"` lança `"dxjs: an interpolation must be the entire attribute value"` em vez de concatenar às cegas | 🟢 |
| R27 | **`escape` não serve o renderizador vivo** — serve o SSR e quem construa fragmentos à mão; os *sinks* já escapam | 🟢 |
| R28 | **Namespace SVG resolvido pelo pai**, com excepção explícita do `<foreignObject>`, cujos filhos voltam a ser HTML | 🟢 |
| R29 | **Formas assíncronas aceites estruturalmente** (`pending`/`data`/`error`, ou acessor chamável com `.loading`/`.isLoading`) para **evitar o ciclo de dependências** — requisito explícito | 🟢 |
| R30 | **«Pendente» significa primeiro valor:** uma nova busca sobre dados já existentes **não** é pendente — é disso que o `keepPrevious` vive | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | Compilar o template uma vez por *call-site*, com a identidade do `TemplateStringsArray` como chave | Must | Duas instâncias do mesmo literal partilham um `<template>`; dois literais distintos não |
| RF-02 | Decidir o contexto de cada interpolação por varrimento (dentro/fora de tag, dentro de aspas) | Must | Marcador `__dxm_attr__` em atributo, `<!--dxm-->` em texto |
| RF-03 | Função é reactivo, valor é estático | Must | `${() => s()}` actualiza; `${s()}` fica fixo |
| RF-04 | Recusar `.innerHTML`/`.outerHTML`/`.srcdoc` como `.prop` | Must | Atribuição ignorada, sem erro |
| RF-05 | Recusar `on*` sem `@` e remover o atributo | Must | Nenhum `on*=` inline sobrevive, nos dois caminhos |
| RF-06 | Sanear `href`/`src`/`action`: `javascript:`/`vbscript:` → `""`; `data:` só para media | Must | `java\tscript:` é bloqueado; `data:image/png` passa |
| RF-07 | Lançar quando a interpolação não é o atributo inteiro | Must | Mensagem exacta de R26 |
| RF-08 | Reconciliar lista com chave reaproveitando a instância da linha | Must | Os nós da linha mantida mantêm identidade ao longo de adição, remoção e reordenação |
| RF-09 | Cada linha com chave vive na **sua** raiz, descartada quando a chave sai | Must | As ligações da linha mantida continuam vivas após a primeira mudança |
| RF-10 | Construir a linha sem rastreio | Must | Ler um signal ao construir uma linha não re-corre a lista inteira |
| RF-11 | Ler `anchor.parentNode` a cada operação de posição | Must | Um binding movido do fragmento para o host continua a inserir no sítio certo |
| RF-12 | Resolver o espaço de nomes pelo pai, com excepção do `<foreignObject>` | Must | `` html`<path/>` `` sob `<svg>` nasce em `…/2000/svg` |
| RF-13 | Aceitar formas assíncronas estruturalmente | Should | Um objecto `{pending,data,error}` e um acessor com `.loading` são ambos aceites |
| RF-14 | `keepPrevious`: nova busca sobre dados existentes não é pendente | Should | O conteúdo antigo fica no ecrã durante a revalidação |
| RF-15 | Açúcar do caminho JSX: `style` objecto, `className`, `AS_PROPERTY` | Could | `value`, `checked`, `selected`, `indeterminate` ligados como propriedade viva |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | O único `innerHTML` do motor corre sobre literais de código, nunca sobre dados | `dom.ts:1-13` | 🟢 |
| Segurança | Cinco *sinks*, todos com escape intrínseco ou recusa | `dom.ts` (tabela §3.1 do cap. 3) | 🟢 |
| Segurança | Saneamento de esquema que remove caracteres de controlo U+0000–U+0020 antes de testar | `escape.ts:22-61` | 🟢 |
| Segurança | Sem `eval`/`new Function` — portão `gate:no-eval` | `scripts/no-eval-gate.mjs` | 🟢 |
| Performance | Tecto de **3200 B** gzip (subido de 3072 pelo namespace SVG; medido 3114 B) | `scripts/size.mjs:14-16` | 🟢 |
| Performance | Cache por *call-site* em `WeakMap`: a entrada morre com o código | `dom.ts:66-124` | 🟢 |
| Manutenibilidade | Duas caches (HTML e SVG) em vez de uma, por causa do namespace | `dom.ts:66-124` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um template com ${() => s()} num nó de texto
Quando s muda
Então só esse nó de texto é actualizado

Dado um template com ${s()} (valor, não função)
Quando s muda
Então nada no DOM muda

Dado <a href=${() => "javascript:alert(1)"}>
Quando o binding corre
Então o atributo href fica vazio

Dado <a href=${() => "java\tscript:alert(1)"}>
Quando o binding corre
Então o atributo href fica vazio (os caracteres de controlo são removidos antes do teste)

Dado <img src=${() => "data:image/png;base64,…"}>
Quando o binding corre
Então o src é mantido intacto

Dado <div class="a ${b}">
Quando o template é compilado
Então lança "dxjs: an interpolation must be the entire attribute value"

Dado uma list() com chave e uma linha mantida entre duas renderizações
Quando se acrescenta um item à lista
Então o texto e os atributos da linha mantida continuam a actualizar

Dado uma linha removida da lista
Quando a lista re-corre
Então essa linha é disposta e nunca mais actualizada

Dado html`<path/>` interpolado dentro de <svg>
Quando o template é compilado
Então o elemento nasce no namespace http://www.w3.org/2000/svg

Dado um filho de <foreignObject>
Quando o template é compilado
Então o elemento nasce em HTML
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Compilação por *call-site* e *sinks* seguros (RF-01…RF-07) | **Must** | 10 pacotes dependem; é o contrato de segurança do produto |
| Raiz por linha e construção sem rastreio (RF-09, RF-10) | **Must** | Sem isto, a primeira mudança numa lista mata as ligações das linhas mantidas |
| Âncora como autoridade de posição (RF-11) | **Must** | Sem isto, um binding movido insere no sítio errado |
| Namespace pelo pai (RF-12) | **Must** | Sem isto, **todos** os `icon()` do `@dxjs/ui` desenham vazio |
| Formas assíncronas estruturais (RF-13, RF-14) | Should | Alternativa: a aplicação desembrulha à mão |
| Açúcar JSX (RF-15) | Could | Só existe no caminho JSX; em `html` escreve-se `.value=${}` |
| HTML cru por `.prop` | **Won't** | Recusado por desenho (R23, achado M2) |
| Evento por atributo `on*` inline | **Won't** | Recusado por desenho (R24, achado M1) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `packages/dom/src/dom.ts` | `html`, `render`, `mount`, `scanContexts`, `bindAttr`, `list`, `into` | 🟢 |
| `packages/dom/src/async.ts` | formas assíncronas, `keepPrevious` | 🟢 |
| `packages/dom/src/escape.ts` | `escape`, `sanitizeUrl` | 🟢 |
| `packages/dom/test/*` | 8 ficheiros | 🟢 |

## Referências

`code-analysis.md` cap. 3 (R23–R30, F9–F11, A11–A15) ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) ·
[ADR 0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) ·
[ADR 0008](../adrs/0008-cada-linha-com-chave-tem-raiz-propria.md) ·
[ADR 0016](../adrs/0016-templates-aninhados-herdam-o-namespace-svg.md) · `dom/legacy-mapping.md`
