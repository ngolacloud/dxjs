# `server` — `@dxjs/server`

> **Unit:** módulo `server` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

SSR e hidratação de grão fino. Seis entradas, três estratégias (string, documento em
ordem, chegada fora de ordem), todas construídas **só** com APIs da Web padrão — corre
em Node e em qualquer runtime de *edge*. A garantia central é uma: **bytes emitidos
não se retiram**; toda a degradação acontece para dentro da fronteira que falhou. 🟢

`packages/server` · 4 ficheiros, 858 linhas · 9 ficheiros de teste · depende de `core`
e `dom` · nenhum pacote depende dele (é consumido pelas aplicações). 🟢

| Ficheiro | Linhas | Papel |
|---|---:|---|
| `render.ts` | 521 | string, streaming em ordem e fora de ordem, Suspense, fronteiras de erro, `planParts` |
| `hydrate.ts` | 250 | hidratação de grão fino sobre o HTML do servidor |
| `stream-client.ts` | 67 | o lado browser do streaming fora de ordem |
| `index.ts` | 20 | superfície pública |

## Responsabilidades

- Renderizar um `TemplateResult` para texto, sem DOM. 🟢
- Aplicar **no servidor as mesmas guardas do cliente** (URL, `on*`, HTML cru). 🟢
- Recusar interpolação em `<script>`/`<style>`. 🟢
- Emitir marcadores de hidratação quando `hydratable: true`. 🟢
- Limitar cada `load()` de Suspense por tempo, sinal e concorrência. 🟢
- Degradar por fronteira sem truncar o documento. 🟢
- Hidratar ligando bindings ao DOM existente, sem re-render. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R55 | **Eventos e `ref` são cortados antes de desembrulhar o valor**, para nunca correr um *handler* ou um `ref` no servidor | 🟢 |
| R56 | **Interpolação dentro de `<script>`/`<style>` é recusada**, porque **não existe escape genérico seguro** de dados para CSS ou JS (achado L1) | 🟢 |
| R57 | **Propriedades de HTML cru são cortadas por inteiro** — nem um atributo inerte é emitido, senão reintroduzia o desacordo SSR↔hidratação (achado M2) | 🟢 |
| R58 | **Mesmas guardas do cliente:** `on*` sem `@` cortado (M1); atributos de URL saneados **antes** de escapados (H1) | 🟢 |
| R59 | **Marcadores:** `<!--dx:i-->…<!--/dx:i-->` à volta de filhos dinâmicos e `data-dxh-i` nos elementos com ligação de atributo, só com `hydratable: true`. O `data-dxh-i` é emitido **mesmo quando o `appendAttr` descartou o valor** — é a raiz de F21/F22/F23 | 🟢 |
| R60 | **Templates aninhados são emitidos sem marcadores**, logo a hidratação usa substituição gerida em vez de adopção no lugar | 🟢 |
| R61 | **Marcação estática fora de um intervalo gerido nunca é tocada** — o `<ul>` pai de uma lista reactiva continua o mesmo nó | 🟢 |
| R62 | **O buffer só é descarregado em posições de filho**, por isso uma ligação de atributo **nunca atravessa a fronteira de um pedaço** | 🟢 |
| R63 | **Todo o streaming limita cada `load()`:** timeout de 30 000 ms, sinal opcional e, fora de ordem, concorrência de 8. Uma fronteira que falhe degrada para o seu *fallback* — nunca pendura nem trunca (achado M11) | 🟢 |
| R64 | **Sinal já abortado rejeita sem invocar `load()`**, para não criar promessa rejeitada sem *handler* | 🟢 |
| R65 | **`guarded` decide quem trata a falha:** com fronteira acima, **re-lança**; sem fronteira, degrada no lugar | 🟢 |
| R66 | **A fronteira de erro acumula a subárvore em buffer** e só emite no fim, para que um erro a meio renda **só** o *fallback*. O *fallback* da fronteira é **sempre função** do erro; o do Suspense é valor | 🟢 |
| R67 | **Fora de ordem sem script inline:** o shell leva `<dxs-slot>`, o conteúdo chega em `<template data-dxs-content>`, e um cliente de mesma origem — **que o consumidor empacota** — troca com `querySelector` + `replaceChildren` + `MutationObserver` | 🟢 |
| R68 | **Fronteira rejeitada ou expirada fica com o *fallback* que já está no shell** | 🟢 |
| R69 | **A lista hidratada é reconciliada por chave** depois da reconstrução da primeira corrida | 🟢 |
| R70 | **`planParts` mantém o `rawtext` como posição de filho** para alinhar índices; a hidratação não encontra marcador e **não liga nada**, em segurança | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | Seis entradas com as semânticas da tabela do `design.md` | Must | `renderToString` mostra o *fallback*; as assíncronas aguardam; as OOO resolvem em paralelo |
| RF-02 | Só APIs da Web padrão | Must | Corre em Node e em runtime de *edge* sem polyfill |
| RF-03 | Varrimento com três contextos: atributo, filho, **rawtext** | Must | A máquina segue o nome da etiqueta depois de `<` e só sai com a etiqueta de fecho, sem distinguir maiúsculas |
| RF-04 | Recusar interpolação em `rawtext` | Must | `<script>${x}</script>` é recusado, não escapado |
| RF-05 | `appendAttr` por reescrita de cauda, decidindo **pelo prefixo** | Must | `@`/`ref` cortados antes de desembrulhar; `?` booleano; `.` recusa HTML cru; URL saneado |
| RF-06 | Marcadores de hidratação só com `hydratable: true` | Must | `<!--dx:i-->`, `<!--/dx:i-->`, `data-dxh-i` |
| RF-07 | Descarregar o buffer **só** em posições de filho | Must | Uma ligação de atributo nunca atravessa um pedaço |
| RF-08 | `loadBounded` com timeout, sinal e `settle` que limpa sempre | Must | Um `load()` que nunca resolve não deixa nada vivo no *event loop* |
| RF-09 | Sinal já abortado rejeita **sem** invocar `load()` | Must | Sem `unhandledRejection` |
| RF-10 | Semântica `guarded` | Must | Com `errorBoundary` acima ⇒ re-lança; sem ⇒ *fallback* próprio no lugar |
| RF-11 | Fronteira de erro em buffer, emissão atómica | Must | Nunca meio filho escrito |
| RF-12 | Fora de ordem: shell inteiro já, piscina de 8, `<template data-dxs-content=N>` | Must | O shell sai antes de qualquer `load()` resolver |
| RF-13 | Suspense **aninhado** no conteúdo que chega volta para a fila | Must | `renderCollecting` devolve novas fronteiras a `waiting` |
| RF-14 | Hidratação por marcadores, com adopção gerida | Must | Atributo: acha `[data-dxh-i]`, remove o marcador, liga; filho: acha o par de comentários |
| RF-15 | Marcador em falta ⇒ **não liga nada** | Must | Comportamento seguro, sem excepção |
| RF-16 | Lista hidratada: apaga o conteúdo do servidor **uma vez** e reconcilia por chave | Must | As linhas mantêm identidade de nó daí em diante |
| RF-17 | Cliente de streaming empacotado pelo consumidor, de mesma origem | Should | Sem script inline, compatível com CSP estrita |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Recusa de `rawtext` — não há escape seguro para CSS/JS | `render.ts:21-26` | 🟢 |
| Segurança | Eventos e `ref` cortados **antes** de desembrulhar | `render.ts:140-144` | 🟢 |
| Segurança | HTML cru cortado por inteiro, nem atributo inerte | `render.ts:147-152` | 🟢 |
| Segurança | Streaming fora de ordem **sem script inline** | `render.ts:371-379` | 🟢 |
| Disponibilidade | Timeout de 30 000 ms por `load()`; `settle` limpa timer e *listener* | `render.ts:234-267` | 🟢 |
| Disponibilidade | Degradação por fronteira; nunca truncar | `render.ts:269-298, 468-471` | 🟢 |
| Escalabilidade | Concorrência de 8 cargas em voo no caminho OOO | `render.ts:433-473` | 🟢 |
| Performance | Tecto de **3584 B** gzip, subido quatro vezes com razão escrita | `scripts/size.mjs:19-27` | 🟢 |
| Portabilidade | Node **e** edge, só com APIs padrão | `render.ts:1-6` | 🟢 |

## Critérios de Aceitação

```gherkin
Dado <script>${x}</script>
Quando o servidor renderiza
Então a interpolação é recusada (não escapada)

Dado <button @click=${buy}> no servidor
Quando renderToString corre
Então buy() NÃO é chamado e o atributo não é emitido

Dado .innerHTML=${html} no servidor
Quando renderToString corre
Então nem o valor nem um atributo inerte são emitidos

Dado <a href=${() => "javascript:alert(1)"}> no servidor
Quando renderToString corre
Então o href sai vazio

Dado um Suspense cujo load() nunca resolve, num stream
Quando passam 30 segundos
Então a fronteira degrada para o seu fallback e o resto do documento é emitido

Dado um Suspense que rejeita COM errorBoundary acima
Quando o stream corre
Então a fronteira envolvente emite o seu fallback de forma atómica

Dado um Suspense que rejeita SEM fronteira acima
Quando o stream corre
Então é emitido o fallback do próprio Suspense e o documento continua

Dado um AbortSignal já abortado
Quando loadBounded corre
Então rejeita sem invocar load() e sem unhandledRejection

Dado renderToStreamOOO com dez fronteiras
Quando a primeira resolve
Então o shell inteiro já saiu antes e chega <template data-dxs-content=N>

Dado HTML hidratável com uma lista reactiva dentro de <ul>
Quando hydrate corre
Então o <ul> continua a ser o mesmo nó e as linhas passam a reconciliar por chave

Dado um marcador de hidratação em falta
Quando hydrate corre
Então nada é ligado e não há excepção
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Guardas de segurança no servidor (RF-04, RF-05) | **Must** | São H1/M1/M2/L1 da auditoria |
| `loadBounded` e degradação (RF-08…RF-11) | **Must** | É o M11: sem isto, uma fronteira pendura a resposta |
| Buffer só em posição de filho (RF-07) | **Must** | É o que dispensa script inline no streaming em ordem |
| Marcadores e hidratação (RF-06, RF-14…RF-16) | **Must** | É o contrato de dois lados do produto |
| Fora de ordem com piscina (RF-12, RF-13) | Should | Há a alternativa de usar o caminho em ordem |
| Cliente de troca (RF-17) | Should | Fica do lado do consumidor |
| Script inline de troca | **Won't** | Recusado por desenho: quebraria a CSP estrita |
| Escape de dados para `<script>`/`<style>` | **Won't** | Recusado: não existe forma segura (R56) |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `render.ts` | `renderToString`, `renderToStringAsync`, `renderToChunks`, `renderToStream`, `renderToChunksOOO`, `renderToStreamOOO`, `scanContexts`, `appendAttr`, `loadBounded`, `oooChunks`, `planParts` | 🟢 |
| `hydrate.ts` | `hydrate`, `collectComments`, `attachAttr`, `attachChildRange` | 🟢 |
| `stream-client.ts` | `installStreamClient`, `swapStreamTemplate` | 🟢 |
| `test/*` | 9 ficheiros | 🟢 |

## Referências

`code-analysis.md` cap. 6 (R55–R70, F20–F25, A29–A35) · `flowcharts/server*.md` ·
[ADR 0009](../adrs/0009-eventos-e-refs-sao-exclusivos-do-cliente.md) ·
[ADR 0010](../adrs/0010-hidratacao-de-grao-fino-por-marcadores.md) ·
[ADR 0011](../adrs/0011-resiliencia-do-streaming-por-fronteira.md) ·
`state-machines.md` M6 e M9 · `server/legacy-mapping.md`
