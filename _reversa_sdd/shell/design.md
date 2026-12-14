# `shell` — Design Técnico

> **Unit:** módulo `shell` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `fuzzyMatch(text, query)` | `{score, positions}` ou `null` |
| `highlightSegments(title, query)` | Lista de texto e `<mark>` |
| `createCommandPalette(commands)` | `show`, `hide`, `results`, `moveSelection`, `runActive` |
| `createToasts()` | `notify`, `dismiss`, `clear`, vista |
| `topologyGraph(services, links, opts)` | Grafo do `@dxjs/canvas` em grelha |

## Fluxo Principal

### A61 · `fuzzyMatch` — subsequência com pontuação (`index.ts:51-91`) 🟢

```mermaid
flowchart TD
  A["fuzzyMatch(text, query)"] --> B{"query vazia?"}
  B -- sim --> C["{score: 0, positions: []} — casa com tudo"]
  B -- não --> D["t = text.toLowerCase() · q = query.toLowerCase()"]
  D --> E["para cada carácter da consulta"]
  E --> F["procura-o em t a partir de ti"]
  F --> G{encontrou?}
  G -- não --> H["null — não é subsequência"]
  G -- sim --> I["s = 1"]
  I --> J{"found === last + 1?"}
  J -- sim --> K["s += 3 — contíguo"]
  I --> L{"o anterior é fronteira? (espaço - / _ : .) ou o início"}
  L -- sim --> M["s += 5 — fronteira de palavra"]
  I --> N{"last ≥ 0?"}
  N -- sim --> O["s −= min(3, salto × 0,5) — penaliza o buraco"]
  K --> P["score += s · positions.push(found) · ti = found + 1"]
  M --> P
  O --> P
  P --> E
  E --> Q["no fim: t.indexOf(q)"]
  Q --> R{"a consulta aparece contígua?"}
  R -- sim --> S["score += 10"]
  S --> T{"e na fronteira?"}
  T -- sim --> U["score += 10 — é isto que põe 'Terminal' acima de um acerto disperso"]
```

**Medido:** `"term"` dá **41** em `"Terminal"`, **38** em `"Open Terminal"` e **`null`** em
`"Trace memory"` (onde não há `m` depois do `r`).

### A62 · `highlightSegments` — realce sem estilo inline (`index.ts:103-127`) 🟢

```mermaid
flowchart TD
  A["highlightSegments(title, query)"] --> B{"consulta vazia?"}
  B -- sim --> C["[title]"]
  B -- não --> D["m = fuzzyMatch(title, q)"]
  D --> E{"sem acerto ou sem posições?"}
  E -- sim --> F["[title] — p.ex. a consulta só casou nas keywords"]
  E -- não --> G["hit = Set(m.positions)"]
  G --> H["percorre title, acumulando um 'run'"]
  H --> I{"mudou de dentro/fora do realce?"}
  I -- sim --> J["flush: texto, ou html`&lt;mark class=dx-cmdk-hl&gt;`"]
  I -- não --> H
  J --> H
```

O texto passa pelo *sink* escapado do `@dxjs/dom` e o `<mark>` leva **classe**, não estilo
inline — é o que mantém a CSP estrita.

### A63 · Toast idempotente (`index.ts:249-259`, `:266-273`) 🟢

```mermaid
flowchart TD
  A["notify(toast)"] --> B["i = índice do toast com a mesma key"]
  B --> C{existe?}
  C -- sim --> D["copia o array e substitui NO SÍTIO → sem segundo toast"]
  C -- não --> E["acrescenta ao fim"]
  D --> F["toastsSig.set(novo array)"]
  E --> F
  F --> G["a vista usa list() com chave: a identidade de nó sobrevive"]
```

É a propriedade que torna seguro chamar `notify` de dentro de uma operação que repete.

### A64 · Grelha da topologia (`index.ts:305-333`) 🟢

```mermaid
flowchart LR
  A["serviço i"] --> B["col = floor(i / perColumn)"]
  A --> C["row = i % perColumn"]
  B --> D["x = 40 + col × colGap (220)"]
  C --> E["y = 40 + row × rowGap (110)"]
  D --> F["nó 160 × 64 com portas fixas in e out"]
  E --> F
  F --> G["por cada ligação: connect(from:out → to:in)"]
  G --> H["o connect devolve null em extremos desconhecidos → ligação saltada"]
```

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Consulta vazia | Todos os comandos, sem ordenar (R140) |
| Consulta só casa nas keywords | Entra no ranking, título **sem** marcas (R138) |
| Zero resultados | `moveSelection` não faz nada (R141) |
| Ligação com extremo desconhecido | Saltada em silêncio (R147) |
| Id de serviço duplicado | 🟡 **lança** (F60) — assimetria com o caso acima |

## Dependências

`@dxjs/core` (signals), `@dxjs/dom` (`html`, `list`, *sink* escapado), `@dxjs/canvas`
(grafo). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Bónus duplo por substring contígua em fronteira | `index.ts:85-89` | 🟢 |
| Ranking sobre `title + keywords`, realce só no título | `index.ts:140`, `:99-107` | 🟢 |
| `sort` estável como critério de desempate | `index.ts:137-143` | 🟢 |
| Fechar antes de correr o comando | `index.ts:155-162` | 🟢 |
| `<mark>` por classe, nunca estilo inline | `index.ts:102` | 🟢 |
| Idempotência do toast pela `key` | `index.ts:249-259` | 🟢 |
| Ligações degradam, serviços não | `index.ts:314-332` | 🟡 |

## Estado Interno

| Campo | Onde | Evolução |
|---|---|---|
| `querySig` | paleta | Nova consulta ⇒ `activeSig` volta a 0 |
| `activeSig` | paleta | Limitado a `[0, n-1]` |
| `openSig` | paleta | `show`/`hide`; 🟡 `show` **não** dá foco (F57) |
| `toastsSig` | toasts | Substituição no sítio por `key`; 🟡 sem tecto (F61) |

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F56 — O realce aponta para os caracteres errados quando `toLowerCase()` muda o
  comprimento.** As `positions` são índices em `t` (minúsculas), mas o `highlightSegments`
  percorre `title` (original). **Medido:** `fuzzyMatch("İstanbul", "ist")` devolve
  `[0, 2, 3]`, que no texto original apontam `İ`, `t`, `a` — o realce marcaria **«İta»** em
  vez de «İst»; `"İstanbul".length` é **8** e `.toLowerCase().length` é **9**. Turco,
  lituano e alemão (ß/ẞ) têm destes casos. O defeito é silencioso: o utilizador vê as letras
  erradas sublinhadas na porta de entrada da aplicação.
- 🟡 **F57 — A paleta abre sem foco, e o `Escape` só funciona se o `input` estiver
  focado.** O `show()` só escreve o signal; o handler de teclado está no `<input>`, logo com
  o foco noutro sítio nem `Escape`, nem `ArrowUp/Down`, nem `Enter` fazem nada. O
  `role="dialog"` agrava: não há foco inicial, nem armadilha de foco, nem devolução do foco
  ao fechar.
- 🟡 **F58 — A relação entre o campo e a lista não é anunciada.** O `<ul>` é
  `role="listbox"` e os itens `role="option"` com `aria-selected`, mas o `<input>` não é
  `role="combobox"`, não tem `aria-controls` nem `aria-activedescendant`: num leitor de ecrã,
  mover a selecção não anuncia nada.
- 🟡 **F59 — `results()` é recalculado do zero em cada chamada.** A vista chama-o, o
  `moveSelection` chama-o só para saber o comprimento e o `runActive` chama-o outra vez —
  cada um refaz o varrimento difuso e a ordenação. O `@dxjs/core` tem derivados com cache,
  que o pacote nem importa.
- 🟡 **F60 — `topologyGraph` lança com dois serviços do mesmo id.** O `addNode` lança em id
  duplicado (R123) e o construtor não o apanha, enquanto o contrato só promete que
  «invalid links … are skipped». Uma topologia vem de dados de um sistema vivo.
- 🟡 **F61 — Os toasts não têm tecto nem dispensa automática.** A idempotência por chave
  ajuda nas repetições, não em eventos distintos.
- 🟡 **F62 — `perColumn: 0` produz coordenadas infinitas.** `Math.floor(i / 0)` é
  `Infinity`; o grafo desenha em `Infinity` sem erro nenhum.
