# `k8s` — Design Técnico

> **Unit:** módulo `k8s` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createResourceStore()` | `{list, resourceVersion, apply, reset, get, clear}` |
| `resourceExplorer(store, opts?)` | `dataTable` do `@dxjs/ui` sobre `store.list` |

```mermaid
flowchart TD
  A["reset(items, resourceVersion?)"] --> B["map.clear() · map.set(o.metadata.uid, o) por item"]
  B --> C["rv.set(resourceVersion) — undefined APAGA o cursor"]
  C --> D["bump()"]
  E["apply(evento ou lote)"] --> F{"lote vazio?"}
  F -- sim --> G[return]
  F -- não --> H["por cada evento"]
  H --> I{"uid presente E tipo conhecido?"}
  I -- não --> J["continue — salta (auditoria L7)"]
  I -- sim --> K{tipo}
  K -- DELETED --> L["map.delete(uid)"]
  K -- "ADDED / MODIFIED" --> M["map.set(uid, object) — upsert"]
  L --> N{"object.metadata.resourceVersion?"}
  M --> N
  N -- sim --> O["rv.set(next) — o watch é ordenado"]
  H --> P["bump() — uma vez por lote, mesmo que tudo tenha sido saltado"]
  D --> Q["version.set([String(tick++)])"]
  P --> Q
  Q --> R["computed list: [...map.values()].sort(namespace, depois name)"]
  R --> S["resourceExplorer → dataTable(rows: store.list, rowKey: uid)"]
```

## Fluxo Principal

### A97 · Semântica de *watch* e cursor de retoma (`index.ts:72-82`) 🟢

`ADDED` e `MODIFIED` são o mesmo *upsert* por `uid`; `DELETED` apaga. O `resourceVersion` do
**último** evento aplicado é guardado como cursor, apoiado na garantia de ordenação do *watch*
do Kubernetes — é o que permite a uma ligação caída voltar com `?resourceVersion=…` sem perder
nem repetir.

### A98 · Reactividade por sinal-ficha (`index.ts:54-67`, `:82`) 🟢

O estado vive num `Map` (**fora do grafo**) e a reactividade é dada por um sinal-ficha:
`version.set([String(tick++)])` cria sempre um valor novo, e o `computed` da lista lê-o para
declarar a dependência. O lote inteiro dá **um** `bump`.

### A99 · Ordenação estável por *namespace* e nome (`index.ts:63-66`) 🟢

Duas comparações por par, ambas com `localeCompare`, com `""` para um *namespace* ausente.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Lote vazio | Sai sem `bump` (R255) |
| Evento sem `uid` ou de tipo desconhecido | Saltado (R252) |
| Evento sem `resourceVersion` | O cursor **não** é tocado (R251) |
| `reset` sem `rv` | 🟡 **apaga o cursor** (F126) |
| Lote só de malformados | 🟡 `bump()` corre à mesma (F129) |

## Dependências

`@dxjs/core` (sinal, `computed`), `@dxjs/dom` (`html`) e `@dxjs/ui` (`dataTable`). Nenhuma
dependência de rede. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Chave por `uid`, a identidade real | `index.ts:53` | 🟢 |
| Arquivo agnóstico ao transporte | `index.ts:9-10` | 🟢 |
| `Map` fora do grafo + sinal-ficha | `index.ts:54-60` | 🟢 |
| Uma notificação por lote | `index.ts:82` | 🟢 |
| Cursor apoiado na ordenação do *watch* | `index.ts:79-80` | 🟢 |
| Reutilizar o `dataTable` em vez de outra tabela | `index.ts:123-128` | 🟢 |
| Tolerância a eventos malformados (L7) | `index.ts:73-76` | 🟢 |

## Estado Interno

| Campo | Evolução |
|---|---|
| `map` | `uid` ⇒ objecto; *upsert* e remoção |
| `tick`/`version` | Ficha nova a cada `bump` |
| `rv` | Último `resourceVersion` — 🟡 apagável pelo `reset` (F126) |

## Observabilidade

Nenhuma própria — e os eventos saltados pela guarda L7 **não deixam rasto nenhum**. 🟡

## Riscos e Lacunas

- 🔴 **F124 — A guarda da auditoria L7 valida o `uid` e mais nada, e o campo que falta rebenta
  na LEITURA.** O `apply` verifica `e?.object?.metadata?.uid` e o tipo; **não** verifica o
  `metadata.name`, que o comparador da lista desreferencia sem rede. **Medido:** dois objectos
  com `uid` e sem `name` entram pelo `apply` sem erro e o `list()` lança
  `TypeError: Cannot read properties of undefined (reading 'localeCompare')`. O erro muda de
  sítio: não acontece ao aplicar o evento, acontece **dentro de um `computed`** — durante a
  renderização, longe da origem. O teste de auditoria chega a ler o `list()`, mas só com
  eventos **sem `uid`**, que são saltados: fica a um passo de apanhar isto.
- 🔴 **F125 — O `reset` não tem guarda nenhuma.** **Medido:** `reset([{}])` lança
  `TypeError: Cannot read properties of undefined (reading 'uid')`. É a assimetria mais clara
  do pacote: o caminho dos eventos tem auditoria própria e tolera lixo; **o caminho do LIST
  inicial — que vem exactamente da mesma API e do mesmo servidor — rebenta à primeira.** Um
  LIST truncado ou um erro de desserialização derruba o arranque do ecrã inteiro.
- 🟡 **F126 — `reset(items)` sem `resourceVersion` apaga o cursor de retoma, em silêncio.** O
  parâmetro é opcional e a atribuição é incondicional (`rv.set(resourceVersion)`). **Medido:**
  cursor `"1"` antes, `undefined` depois. O cursor é a razão de ser do arquivo: sem ele, uma
  reconexão recomeça do zero e repete o mundo todo. Um `reset` feito para «voltar a semear» —
  o uso natural do nome — desarma a retoma sem dizer nada. **Se o valor é opcional, não devia
  poder apagar.**
- 🟡 **F127 — `get(uid)` não é reactivo.** Lê o `Map` directamente, sem passar pelo
  sinal-ficha. **Medido:** um efeito que lê `get("u1")?.status?.phase` corre **uma** vez e
  continua a ver `"Running"` depois de um `MODIFIED` que o põe a `"Failed"`. O tipo chama-lhe
  «Look one up by uid», ao lado de `list` e `resourceVersion`, que são `Accessor`: um ecrã de
  detalhe — o uso óbvio — fica congelado no primeiro valor, e nada no tipo o avisa.
- 🟡 **F128 — A lista é reordenada por inteiro a cada lote, e no explorador essa ordenação é
  redundante.** São dois `localeCompare` por comparação (colação ICU, a mais cara das
  comparações de texto). **Medido:** 50 lotes sobre 500 objectos custam 13 ms (0,2 ms/lote);
  sobre 4000, **102 ms (2,1 ms/lote)**. Um *watch* ocupado a 100 eventos por segundo gasta aí
  **um quinto de um núcleo** — e o `dataTable` para onde a lista vai **já ordena**. O pacote
  vende «sort/search/paginate for free» do `@dxjs/ui` e paga a ordenação duas vezes.
- 🟡 **F129 — O `bump()` corre mesmo quando o lote inteiro foi descartado.** A única saída
  antecipada é `events.length === 0`; um lote só com eventos malformados chega ao `bump` e
  desencadeia a recomputação da lista. Combina-se com o F128: um fluxo de eventos corrompidos
  custa uma reordenação completa por lote **sem mudar nada**. Um contador de aplicados resolve.
