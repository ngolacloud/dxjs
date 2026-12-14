# `query` — `@dxjs/query`

> **Unit:** módulo `query` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «cached, deduped, stale-while-revalidate async queries … **the signal-reactive answer to
> react-query**» 🟢 `index.ts:1-3`

A comparação é do próprio ficheiro, e é a medida honesta a usar: **222 linhas** contra as
muitas milhares do react-query. O que lá está funciona e está testado; o que importa
documentar é **o que não lá está**, porque quem vem do react-query vai contar com isso.

`packages/query` · **1 ficheiro**, 222 linhas · 2 ficheiros de teste (8 testes + 3 de
auditoria) · depende de `@dxjs/core` · usado por `@dxjs/seiva` (só em tipos), pelo
`examples/delonix-dx-console` e pelo `e2e/consumer`. 🟢

## Responsabilidades

- Manter uma entrada de cache por chave serializada, num cliente. 🟢
- Deduplicar pedidos em voo e servir dados obsoletos enquanto revalida. 🟢
- Invalidar por prefixo de chave. 🟢
- Expor `data`/`error`/`isLoading`/`isFetching` como sinais — **sem enum de estado**. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R208 | **Uma entrada por chave serializada**, num `Map` de um só cliente; **o cliente é a unidade de cache** | 🟢 |
| R209 | **`staleTime` por omissão é 0** — revalida sempre que um observador novo monta; `Infinity` fixa a entrada | 🟢 |
| R210 | **`updatedAt === 0` significa obsoleto**, e é o estado inicial de quem nunca carregou com sucesso | 🟢 |
| R211 | **Dedupe por entrada:** quem chega a meio recebe a promessa em voo | 🟢 |
| R212 | **Stale-while-revalidate:** os dados antigos continuam expostos durante o refrescamento; **uma falha não os apaga** nem mexe no `updatedAt` | 🟢 |
| R213 | **O erro só é limpo no sucesso seguinte**, nunca ao começar um *fetch* | 🟢 |
| R214 | **`isLoading` é `isFetching && !hasData`** — só a primeira carga, não o refrescamento | 🟢 |
| R215 | **`invalidate` marca tudo o que case por prefixo** e só refaz o que tem observadores vivos | 🟢 |
| R216 | **`prefetch` aquece sem observador** e só busca se estiver obsoleto | 🟢 |
| R217 | **`refetch()` força:** põe `updatedAt = 0` e chama o *fetch* (que ainda pode cair no dedupe) | 🟢 |
| R218 | **`initialData` conta como carga bem-sucedida:** `updatedAt = now()` e `hasData = true` | 🟢 |
| R219 | **Todas as escritas no grafo são `untrack`adas**, para o *fetch* nunca criar dependências | 🟢 |
| R220 | **`query()` é uma casca sobre `client._query`**; o cliente é que tem o estado todo | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `keyOf(key)` determinística | Must | Objecto ⇒ `{o: [[chave, valor] ordenados]}`; `__proto__` preservado (L8) |
| RF-02 | `matchesPrefix` sobre a string serializada | Must | `["todos"]` apanha `["todos",1]` e `["todos",2]` |
| RF-03 | `query(client, key, fetcher, options)` | Must | Devolve `{data, error, isLoading, isFetching, refetch}` |
| RF-04 | Dedupe por entrada | Must | Dois observadores ⇒ **um** *fetch* |
| RF-05 | SWR | Must | Falha mantém `data` e `updatedAt` (R212) |
| RF-06 | `invalidate(key)` por prefixo | Must | 🟡 **resolve mesmo quando tudo falha** (F105) |
| RF-07 | `prefetch`, `getData`, `setData`, `clear` | Should | 🟡 `setData` em chave nova é no-op (F103); 🔴 `clear` órfã handles (F98) |
| RF-08 | `refetch()` forçado | Must | R217 |
| RF-09 | Opções por entrada coerentes | Must | 🔴 **hoje o último observador reescreve as de todos** (F97) |
| RF-10 | Recolha de lixo da cache | Could | 🟡 **não existe `cacheTime`/`gcTime`** (F100) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Chaves sem colisão por `__proto__` (auditoria L8) | `index.ts:68-82` | 🟢 |
| Correcção | 🔴 **O último observador reescreve `fetcher` e `staleTime`** | `index.ts:106-109` (F97, medido) | 🟢 |
| Correcção | 🔴 **`clear()` deixa os handles vivos e desligados** | `index.ts:172-174` (F98, medido) | 🟢 |
| Correcção | 🟡 **Fora de um *owner*, o observador nunca é libertado** | `index.ts:178-180` (F99, medido) | 🟢 |
| Memória | 🟡 **Sem recolha de lixo: a cache cresce com as chaves visitadas** | `index.ts:88` (F100, medido) | 🟢 |
| Segurança | 🟡 **String pode aliasar array** (`'["todos",1]'`) | `index.ts:75-76` (F101, medido) | 🟢 |
| Correcção | 🟡 **`Set`, `Map` e `undefined` colapsam na chave** | `index.ts:77-81` (F102, medido) | 🟢 |
| UX | 🟡 **`setData` em chave inexistente é no-op** | `index.ts:161-171` (F103, medido) | 🟢 |
| Disponibilidade | 🟡 **Sem recuo: cada observador de uma chave que falha dispara outro *fetch*** | `index.ts:127-129` (F104, medido) | 🟢 |
| Observabilidade | 🟡 **`invalidate` resolve mesmo com tudo a falhar** | `index.ts:151` (F105, medido) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado duas chaves que diferem só no __proto__
Quando se serializam
Então não colidem e a palavra fica preservada no texto

Dado dois observadores da mesma chave ao mesmo tempo
Quando montam
Então o fetcher corre uma só vez

Dado staleTime Infinity e dados em cache
Quando um observador novo monta
Então serve da cache, sem fetch

Dado invalidate(["todos"])
Quando há entradas ["todos",1] e ["todos",2] com observadores
Então ambas são refeitas

Dado um fetch que falha
Quando o erro chega
Então data e updatedAt ficam intactos e o erro aparece em error()

Dado um sucesso depois de um erro
Quando os dados chegam
Então error() volta a undefined

Dado isFetching com dados já em cache
Quando se lê isLoading
Então é falso (só a primeira carga conta)

Dado dois componentes a pedir a mesma chave com staleTime diferente
Quando o segundo monta
Então 🔴 hoje a política e o fetcher do primeiro são substituídos (F97)

Dado clear() com uma query viva
Quando se invalida a seguir
Então 🔴 hoje o fetcher não corre e a UI fica com dados velhos (F98)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Chave determinística e segura (RF-01) | **Must** | É a auditoria L8 |
| Dedupe e SWR (RF-04, RF-05) | **Must** | É a tese do pacote |
| Invalidação por prefixo (RF-06) | **Must** | É como as mutações falam com a cache |
| Opções coerentes por entrada (RF-09) | **Must** | 🔴 hoje interferem em silêncio |
| `clear()` que desliga mesmo (RF-07) | **Must** | 🔴 o uso óbvio é o *logout* |
| Recuo entre tentativas (F104) | Should | Um *endpoint* em baixo é martelado |
| Recolha de lixo (RF-10) | Could | 🟡 a diferença mais consequente face ao react-query |
| Enum de estado (`status`) | **Won't** | O pacote expõe sinais booleanos, por desenho |
| Mutações, infinite queries, janelas de foco | **Won't** | Não existem: 222 linhas, assumido |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:68-82` | `keyOf` | 🟢 3 testes de auditoria |
| `index.ts:88-109` | `Map`, `ensure` | 🔴 **a reescrita não está coberta** (F97) |
| `index.ts:113-137` | `runFetch`, dedupe, SWR | 🟢 |
| `index.ts:139-156` | `isStale`, `invalidate`, `prefetch` | 🟡 **`prefetch` sem nenhum teste** |
| `index.ts:161-174` | `getData`, `setData`, `clear` | 🟡 só o caminho feliz |
| `index.ts:178-222` | observadores, handle, `query()` | 🟡 |

**Não coberto:** F97 · F98 · F99 · F100 · F101 · F102 · F103 · F104 · F105 · e `prefetch`,
que não tem **nenhum** teste. 🟢

## Referências

`code-analysis.md` cap. 17 (R208–R220, F97–F105, A83–A85) ·
`state-machines.md` M5 (cache do `query`, **sem enum**) ·
`_reversa_sdd/seiva/`, `_reversa_sdd/core/` · `query/legacy-mapping.md`
