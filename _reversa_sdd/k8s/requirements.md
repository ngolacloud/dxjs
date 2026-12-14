# `k8s` — `@dxjs/k8s`

> **Unit:** módulo `k8s` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «applies watch events with **real watch semantics**: ADDED/MODIFIED upsert, DELETED
> removes, and the latest `resourceVersion` is tracked as the resume cursor … the store is
> **transport-agnostic**» 🟢 `index.ts:4-10`

Duas peças: um arquivo chaveado por `uid` com semântica de *watch*, e um explorador que o
mostra reutilizando o `dataTable` do `@dxjs/ui` — ordenação, pesquisa e paginação «de graça».
**O arquivo não sabe nada de rede:** alimenta-se por `apply()`, venha de onde vier. 🟢

`packages/k8s` · **1 ficheiro**, 130 linhas · 2 ficheiros de teste (3 testes + 2 de
auditoria) · depende de `@dxjs/core`, `@dxjs/dom` e `@dxjs/ui` · nenhum pacote o importa, mas
o `examples/cloud-shell` usa-o. 🟢

## Responsabilidades

- Aplicar eventos de *watch* com a semântica real do Kubernetes. 🟢
- Guardar o `resourceVersion` do último evento como cursor de retoma. 🟢
- Expor a lista ordenada como `computed`. 🟢
- Mostrar os recursos numa tabela, reutilizando o `dataTable`. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R249 | **A chave é o `uid`**, não o par nome/namespace — é a identidade real de um objecto no Kubernetes | 🟢 |
| R250 | **`ADDED` e `MODIFIED` são o mesmo *upsert***; só o `DELETED` é diferente | 🟢 |
| R251 | **O cursor é o `resourceVersion` do último evento aplicado**, e só é escrito quando o evento o traz | 🟢 |
| R252 | **Um evento malformado é saltado, não aborta o lote** (auditoria **L7**) | 🟢 |
| R253 | **`reset` substitui tudo** e redefine o cursor para o valor recebido | 🟢 |
| R254 | **A lista sai ordenada por *namespace* e depois por nome**, sempre | 🟢 |
| R255 | **Um lote dá uma só notificação** (`bump` depois do laço) | 🟢 |
| R256 | **O arquivo é agnóstico ao transporte:** nenhuma importação de rede, nenhuma subscrição | 🟢 |
| R257 | **Colunas por omissão:** Name, Namespace, Kind, Status (`status.phase`), todas ordenáveis, com `—` em falta | 🟢 |
| R258 | **A chave da linha do `dataTable` é o `uid`** | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createResourceStore()` | Must | `{list, resourceVersion, apply, reset, get, clear}` |
| RF-02 | `apply(evento \| lote)` | Must | *Upsert*/remoção por `uid`; malformado saltado (R252) |
| RF-03 | Cursor de retoma | Must | Último `resourceVersion` aplicado (R251) |
| RF-04 | `reset(items, rv?)` | Must | 🔴 **sem guarda nenhuma** (F125); 🟡 **sem `rv` apaga o cursor** (F126) |
| RF-05 | `list` ordenada | Must | `namespace` e depois `name`, com `localeCompare` |
| RF-06 | Um lote ⇒ uma notificação | Must | R255 |
| RF-07 | `get(uid)` | Should | 🟡 **não é reactivo** (F127) |
| RF-08 | `resourceExplorer(store, opts)` | Must | `dataTable` com `rowKey: uid` e as 4 colunas (R257) |
| RF-09 | Validação do que a lista desreferencia | Must | 🔴 **hoje só o `uid` é validado** (F124) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Robustez | Lote sobrevive a um evento malformado (L7) | `index.ts:73-76` | 🟢 |
| Robustez | 🔴 **Objecto com `uid` e sem `name` rebenta na LEITURA, dentro de um `computed`** | `index.ts:75-76` vs `:65` (F124, medido) | 🟢 |
| Robustez | 🔴 **`reset([{}])` lança** — o caminho do LIST não tem a guarda que o do watch tem | `index.ts:85-87` (F125, medido) | 🟢 |
| Correcção | 🟡 **`reset` sem `resourceVersion` apaga o cursor em silêncio** | `index.ts:88` (F126, medido) | 🟢 |
| Correcção | 🟡 **`get(uid)` não é reactivo**, ao lado de dois `Accessor` | `index.ts:96` (F127, medido) | 🟢 |
| Performance | 🟡 **Reordenação total por lote, redundante com o `dataTable`:** 4000 objectos ⇒ 2,1 ms/lote | `index.ts:61-67` (F128, medido) | 🟢 |
| Performance | 🟡 **`bump()` corre mesmo com o lote todo descartado** | `index.ts:71-82` (F129) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado um ADDED e depois um MODIFIED do mesmo uid
Quando se aplicam
Então há um só objecto, com o estado do segundo

Dado um DELETED
Quando se aplica
Então o objecto sai do arquivo

Dado eventos com resourceVersion 11, 12 e 13
Quando se aplicam
Então o cursor acaba em "13"

Dado um evento malformado no meio de um lote
Quando se aplica
Então é saltado e os válidos aplicam-se

Dado um evento malformado sozinho
Quando se aplica
Então é um no-op e não lança

Dado reset com itens e resourceVersion "100"
Quando se semeia
Então a lista sai ordenada por namespace e nome, com o cursor "100"

Dado o explorador montado e um ADDED novo
Quando chega
Então a linha aparece ao vivo

Dado um objecto com uid e sem name
Quando se lê list()
Então 🔴 hoje lança TypeError dentro do computed (F124)

Dado reset([{}])
Quando corre
Então 🔴 hoje lança TypeError (F125)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Semântica de *watch* e cursor (RF-02, RF-03) | **Must** | É o pacote |
| Guarda coerente nos dois caminhos (RF-04, RF-09) | **Must** | 🔴 o LIST vem da mesma API e não tem guarda |
| Lista ordenada (RF-05) | **Must** | R254 |
| `get` reactivo (RF-07) | Should | 🟡 um ecrã de detalhe fica congelado |
| Cursor preservado no `reset` (F126) | Should | 🟡 é a razão de ser do arquivo |
| Ordenação uma só vez (F128) | Should | 🟡 hoje paga-se duas vezes |
| Subscrição de *watch* | **Won't** | Agnóstico ao transporte, por desenho |
| *Patch* estratégico / *apply* do lado do servidor | **Won't** | Não existem |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:53-67` | `Map`, sinal-ficha, `computed list` | 🟢 |
| `index.ts:71-82` | `apply`, guarda L7, cursor | 🟢 2 auditorias |
| `index.ts:85-90` | `reset` | 🔴 **sem guarda e sem teste de lixo** |
| `index.ts:96` | `get` | 🟡 **não reactivo, sem teste** |
| `index.ts:114-128` | `resourceExplorer`, colunas, `rowKey` | 🟢 |

**Não coberto:** objecto com `uid` e sem `name` (F124) · `reset` com lixo (F125) · `reset`
sem `resourceVersion` (F126) · reactividade do `get` (F127) · o custo da ordenação (F128) ·
`clear()` · lote só de malformados (F129) · colunas personalizadas e `pageSize`. 🟢

## Referências

`code-analysis.md` cap. 21 (R249–R258, F124–F129, A97–A99) ·
`state-machines.md` M7 (watch k8s — **sem `BOOKMARK`**) ·
[ADR 0012](../adrs/0012-auditoria-de-seguranca-como-teste-de-regressao.md) (L7) ·
`_reversa_sdd/ui/` (o `dataTable`) · `k8s/legacy-mapping.md`
