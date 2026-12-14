# `shell` — `@dxjs/shell`

> **Unit:** módulo `shell` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

Três primitivas para uma *Cloud Shell*, num único ficheiro de 334 linhas: **paleta de
comandos** com correspondência difusa, **toasts idempotentes** e um **construtor de grafo
de topologia** sobre o `@dxjs/canvas`. 🟢 `index.ts:1-3`

`packages/shell` · 1 ficheiro, 334 linhas · 3 ficheiros de teste · depende de
`@dxjs/core`, `@dxjs/dom`, `@dxjs/canvas` · **folha: ninguém o importa**. 🟢

## Responsabilidades

- Ordenar comandos por correspondência difusa e realçar o que casou. 🟢
- Mostrar e dispensar toasts, sem duplicar os que repetem. 🟢
- Montar um grafo de topologia em grelha a partir de serviços e ligações. 🟢
- Manter tudo CSP-safe: classes e `@event`, texto escapado, nenhum handler embutido. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R136 | **Correspondência por subsequência insensível a maiúsculas**: o que não for subsequência dá `null`; consulta vazia dá `score 0` e nenhuma posição | 🟢 medido |
| R137 | **Pontuação:** +1 base por carácter, +3 contíguo, +5 em fronteira de palavra, −`min(3, salto × 0,5)` pelo buraco; no fim +10 por substring contígua e +10 extra se essa substring começar numa fronteira. **O início do texto conta como fronteira** | 🟢 |
| R138 | **O ranking usa `title + keywords`; o realce usa só o título** — uma consulta que só case nas keywords mostra o título sem marcas | 🟢 |
| R139 | **`sort` é estável**: comandos com o mesmo score mantêm a ordem de declaração | 🟢 |
| R140 | **Consulta vazia devolve todos os comandos**, sem ordenar | 🟢 |
| R141 | **Uma consulta nova repõe o realce no topo**; `moveSelection` limita ao intervalo e não faz nada com zero resultados | 🟢 |
| R142 | **`runActive` fecha a paleta primeiro e só depois corre o comando** — o comando já corre com a paleta escondida | 🟢 |
| R143 | **CSP-safe por construção:** classes e `@event`, texto pelo *sink* escapado, `<mark>` com **classe** e sem estilo inline | 🟢 |
| R144 | **Toast idempotente pela `key`:** repetir `notify` com a mesma chave **actualiza no sítio** em vez de duplicar | 🟢 |
| R145 | **A lista de toasts usa `list()` com chave**, logo a reconciliação preserva a identidade dos nós | 🟢 |
| R146 | **Grelha da topologia:** `perColumn` 4, `colGap` 220, `rowGap` 110, nós de 160×64, portas fixas `in`/`out` com nome | 🟢 |
| R147 | **Ligações inválidas são saltadas em silêncio**, porque o `connect` do `@dxjs/canvas` devolve `null` | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `fuzzyMatch(text, query)` com pontuação | Must | **Medido:** `"term"` dá **41** em `"Terminal"`, **38** em `"Open Terminal"` e `null` em `"Trace memory"` |
| RF-02 | `highlightSegments(title, query)` | Must | `<mark class="dx-cmdk-hl">` por classe; 🔴 índices errados quando o `toLowerCase()` muda o comprimento (F56) |
| RF-03 | `results()` ordenado por score, `sort` estável | Must | Consulta vazia ⇒ todos, sem ordenar (R140) |
| RF-04 | `moveSelection` limitado ao intervalo | Must | Zero resultados ⇒ não faz nada |
| RF-05 | `runActive` fecha antes de correr | Must | R142 |
| RF-06 | Paleta renderizada CSP-safe | Must | Nenhum `style=` nem `on*` inline |
| RF-07 | `notify(toast)` idempotente pela `key` | Must | Segundo `notify` com a mesma chave ⇒ **um** toast, actualizado |
| RF-08 | `dismiss(key)` / `clear()` | Must | 🟡 nada expira sozinho (F61) |
| RF-09 | `topologyGraph(services, links, opts)` | Should | Grelha por `perColumn`; ligações inválidas saltadas (R147) |
| RF-10 | Acessibilidade da paleta | Should | 🟡 hoje falta foco inicial e ligação ARIA (F57, F58) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | CSP estrita por construção | `index.ts:1-3`, `:102` | 🟢 |
| Correcção | 🔴 **Realce desalinhado em alfabetos onde `toLowerCase()` cresce** | `index.ts:53`, `:77`, `:117-124` (F56) | 🟢 medido |
| Acessibilidade | 🟡 **Sem foco inicial nem armadilha de foco num `role="dialog"`** | `index.ts:180-189` (F57) | 🟢 |
| Acessibilidade | 🟡 **O `<input>` não é `combobox` nem tem `aria-activedescendant`** | `index.ts:182-199` (F58) | 🟢 |
| Performance | 🟡 **`results()` sem memo: recalculado 2–3× por tecla** | `index.ts:134-144`, `:151`, `:160` (F59) | 🟢 |
| Robustez | 🟡 **Id de serviço duplicado faz `topologyGraph` lançar** | `index.ts:314-329` (F60) | 🟢 |
| Robustez | 🟡 **`perColumn: 0` ⇒ coordenadas `Infinity`** | `index.ts:310`, `:315` (F62) | 🟢 |
| Memória | 🟡 **Toasts sem tecto nem dispensa automática** | `index.ts:246-283` (F61) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado a consulta "term"
Quando se pontua "Terminal", "Open Terminal" e "Trace memory"
Então os scores são 41, 38 e null

Dado uma consulta que só casa nas keywords
Quando se renderiza o item
Então o título aparece sem marcas (R138)

Dado dois comandos com o mesmo score
Quando se ordena
Então mantêm a ordem de declaração

Dado uma consulta nova
Quando os resultados mudam
Então o realce volta ao primeiro item

Dado um comando activo
Quando se executa
Então a paleta já está fechada quando a acção corre

Dado dois notify com a mesma key
Quando se renderiza
Então há um só toast, com o conteúdo do segundo

Dado uma ligação para um serviço inexistente
Quando se monta a topologia
Então a ligação é saltada, sem erro

Dado o título "İstanbul" e a consulta "ist"
Quando se realça
Então 🔴 hoje marca "İta" em vez de "İst" (F56)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Correspondência e ranking (RF-01, RF-03) | **Must** | É a paleta |
| CSP-safe (RF-06) | **Must** | Princípio transversal P3 |
| Realce correcto (RF-02) | **Must** | 🔴 hoje mostra letras erradas |
| Toast idempotente (RF-07) | **Must** | É a propriedade que torna seguro repetir |
| Foco e ARIA (RF-10) | Should | Uma paleta abre-se por atalho |
| Topologia (RF-09) | Should | Vem do `@dxjs/canvas` |
| Dispensa automática de toasts | Could | 🟡 F61 |
| Atalho global de teclado | **Won't** | O pacote não regista nada no `document` |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:51-91` | `fuzzyMatch` | 🟢 medido |
| `index.ts:103-127` | `highlightSegments` | 🟢 |
| `index.ts:134-162` | `results`, `moveSelection`, `runActive` | 🟢 |
| `index.ts:180-212` | render da paleta | 🟢 |
| `index.ts:230-283` | `notify`, `dismiss`, `clear`, lista | 🟢 |
| `index.ts:305-333` | `topologyGraph` | 🟢 |
| `test/*` | 3 ficheiros | 🟢 |

## Referências

`code-analysis.md` cap. 11 (R136–R147, F56–F62, A61–A64) ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) · [ADR 0004](../adrs/0004-escape-por-omissao-e-lista-branca-de-esquemas.md) ·
`_reversa_sdd/canvas/` · `shell/legacy-mapping.md`
