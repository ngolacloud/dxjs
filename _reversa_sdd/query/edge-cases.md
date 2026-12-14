# `query` — Casos de Borda

> **Unit:** módulo `query` · **Gerado:** 2026-12-14
> Cada caso tem evidência. **Medido** quer dizer que foi executado contra o código real.

## Chaves

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-01 | Duas chaves que diferem só no `__proto__` | **Não colidem** e a palavra fica preservada no texto | 🟢 auditoria L8 |
| EC-02 | `[{a:1}]` vs `[[["a",1]]]` | Não aliasam — é o que o invólucro `{o: …}` resolve | 🟢 auditoria L8 |
| EC-03 | Objecto com as chaves por ordem diferente | Mesma chave: as entradas são ordenadas | 🟢 |
| EC-04 | `keyOf('["todos",1]')` vs `keyOf(["todos",1])` | 🟡 **iguais** — a string é usada tal e qual (F101) | 🟢 medido |
| EC-05 | `keyOf([new Set([1])])` vs `keyOf([new Set([2,3])])` | 🟡 **iguais** (`[{"o":[]}]`) (F102) | 🟢 medido |
| EC-06 | Dois `Map` distintos numa chave | 🟡 **iguais** (F102) | 🟢 medido |
| EC-07 | `keyOf(["a", undefined])` vs `keyOf(["a", null])` | 🟡 **iguais** (F102) | 🟢 medido |
| EC-08 | Chave em string pura e `invalidate` por prefixo | Só casa por **igualdade exacta** (A84) | 🟢 |
| EC-09 | `["todos"]` com entradas `["todos",1]` e `["todos",2]` | Ambas casam | 🟢 teste |

## Ciclo de vida da entrada

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-10 | Dois observadores simultâneos da mesma chave | **Um** *fetch*; o segundo recebe a promessa em voo | 🟢 teste |
| EC-11 | Segundo observador com `staleTime` e *fetcher* diferentes | 🔴 **reescreve os do primeiro**; A passa a ver os dados de B (F97) | 🟢 medido |
| EC-12 | `staleTime: Infinity` com dados em cache | Serve da cache, sem *fetch* | 🟢 teste |
| EC-13 | `initialData` | Conta como sucesso: `updatedAt = now()`, `hasData = true` | 🟢 |
| EC-14 | `query()` fora de `createRoot` | 🟡 `observers` fica em 1 **para sempre**; 2 `invalidate` ⇒ 3 *fetch* (F99) | 🟢 medido |
| EC-15 | `dispose` do único observador | 🟡 A entrada **fica no `Map`**: `getData` continua a devolver (F100) | 🟢 medido |
| EC-16 | `clear()` com uma query viva | 🔴 O handle fica **órfão**: `invalidate` não lhe chega e os dados velhos ficam (F98) | 🟢 medido |

## Falha e revalidação

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-17 | *Fetch* falha com dados em cache | `error` escrito; `data` e `updatedAt` **intactos** (R212) | 🟢 teste |
| EC-18 | Sucesso depois de um erro | `error` volta a `undefined` (R213) | 🟢 |
| EC-19 | Novo *fetch* a correr depois de um erro | 🟡 `error()` dá o **erro velho** e `isLoading` é `true` ao mesmo tempo (F104) | 🟢 medido |
| EC-20 | Três observadores de uma chave que rejeita | 🟡 **3** execuções, sem espera entre elas (F104) | 🟢 medido |
| EC-21 | `await invalidate(key)` com o *fetcher* a lançar | 🟡 **Resolve** — não distingue fresco de falhado (F105) | 🟢 medido |
| EC-22 | `invalidate` numa entrada sem observadores | Marca obsoleto, **não** busca (R215) | 🟢 |
| EC-23 | `refetch()` com uma promessa já em voo | Força `updatedAt = 0` mas **ainda cai no dedupe** (R217) | 🟢 |
| EC-24 | `isFetching` com dados em cache | `isLoading` é **falso** — só a primeira carga conta (R214) | 🟢 teste |

## Escrita directa

| # | Caso | Comportamento | Conf. |
|---|---|---|---|
| EC-25 | `setData` numa chave existente | Actualização optimista aplicada | 🟢 teste |
| EC-26 | `setData` numa chave nunca vista | 🟡 **No-op silencioso**: `getData` dá `undefined` (F103) | 🟢 medido |
| EC-27 | `prefetch` de uma chave fresca | Não busca (R216) | 🟢 — **sem teste** |
| EC-28 | Escrita de sinal feita de dentro do *fetch* | `untrack`ada: não cria dependência (R219) | 🟢 |

## O que o pacote não faz (e o react-query faz)

| Ausência | Consequência |
|---|---|
| `cacheTime`/`gcTime` | A cache cresce com as chaves visitadas (F100) |
| Recuo exponencial / limite de tentativas | Um *endpoint* em baixo é martelado por componente (F104) |
| Mutações, *infinite queries*, refrescamento ao focar a janela | Não existem |
| Enum `status` | Por desenho: sinais booleanos (`state-machines.md` M5) |
| Devtools próprios | O `@dxjs/devtools` observa o grafo, não a cache |
