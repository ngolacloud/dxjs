# `query` — Design Técnico

> **Unit:** módulo `query` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createQueryClient()` | A unidade de cache: um `Map` de entradas |
| `query(client, key, fetcher, options)` | Handle com `data`, `error`, `isLoading`, `isFetching`, `refetch` |
| `client.invalidate(key)` | Marca por prefixo e refaz o que tem observadores |
| `client.prefetch` / `getData` / `setData` / `clear` | Operações directas sobre a cache |

```mermaid
flowchart TD
  A["query(client, key, fetcher, options)"] --> B["keyOf(key) — string determinística"]
  B --> C["ensure(): cria ou REESCREVE a entrada"]
  C --> D["observers++ · onCleanup(observers--)"]
  D --> E{"isStale?<br/>updatedAt === 0 || now - updatedAt >= staleTime"}
  E -- sim --> F["runFetch (SWR: os dados em cache já estão expostos)"]
  E -- não --> G["serve só da cache"]
  F --> H{"já há promessa em voo?"}
  H -- sim --> I["devolve a MESMA — dedupe"]
  H -- não --> J["isFetching(true) → fetcher()"]
  J -- sucesso --> K["data · hasData(true) · error(undefined) · updatedAt = now"]
  J -- falha --> L["error(err) — data e updatedAt INTACTOS"]
  K --> M["finally: promise = null · isFetching(false)"]
  L --> M
  A --> N["handle: data, error, isLoading, isFetching, refetch"]
  O["invalidate(key)"] --> P["por cada entrada com prefixo correspondente:<br/>updatedAt = 0; se observers > 0, runFetch"]
```

## Fluxo Principal

### A83 · `keyOf` — a chave determinística, e a auditoria L8 (`index.ts:68-82`) 🟢

Uma string é a própria chave. Um array é serializado com um *replacer* que transforma
**todo** objecto simples em `{o: [[chave, valor] ordenados]}`. O comentário documenta **duas
tentativas falhadas** antes desta:

1. reconstruir com `o[k] = …` fazia a chave `__proto__` cair no *setter* do protótipo e
   desaparecer — colisão entre chaves;
2. um array de pares nu fazia `[{a:1}]` aliasar `[[["a",1]]]`.

O invólucro `{o: …}` resolve as duas: **chaves próprias preservadas, chavetas distintas de
parênteses rectos**.

### A84 · `matchesPrefix` — prefixo por texto (`index.ts:200-208`) 🟢

A correspondência é feita **sobre a string serializada**: se o prefixo acaba em `]`,
retira-se o `]` e aceita-se igualdade, `entryKey === open + "]"` ou
`entryKey.startsWith(open + ",")`. É o que faz `["todos"]` apanhar `["todos",1]` e
`["todos",2]`. Uma chave que seja string pura **só casa por igualdade exacta**.

### A85 · Dedupe e SWR (`index.ts:113-137`) 🟢

Uma só promessa em voo por entrada (`e.promise`), devolvida a quem chegar entretanto; os
dados em cache ficam expostos durante o refrescamento de fundo. Todas as escritas de sinal
passam por `untrack` para não criar dependências a partir de dentro do *fetch*.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| `staleTime: Infinity` | Nunca revalida por montagem (R209) |
| Falha do *fetch* | `error` escrito; `data` e `updatedAt` intactos (R212) |
| Novo *fetch* depois de erro | 🟡 `error()` ainda dá o erro velho **e** `isLoading` é `true` (F104) |
| `invalidate` sem observadores | Marca obsoleto, não busca (R215) |
| `initialData` | Conta como sucesso: `updatedAt = now()` (R218) |

## Dependências

**`@dxjs/core`** (signal, `untrack`, `onCleanup`). 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Sinais booleanos em vez de um enum de estado | `index.ts:29-42` | 🟢 |
| Chave como **string** serializada, e prefixo por texto | `index.ts:68-82`, `:200-208` | 🟢 |
| Invólucro `{o: …}` depois de duas tentativas falhadas | `index.ts:68-74` | 🟢 |
| Erro limpo só no sucesso seguinte | `index.ts:123` | 🟢 |
| `isLoading` distinto de `isFetching` | `index.ts:189` | 🟢 |
| Escritas sempre `untrack`adas | `index.ts:115-133` | 🟢 |
| Cliente como unidade de cache | `index.ts:88` | 🟢 |

## Estado Interno

| Campo da `Entry` | Evolução |
|---|---|
| `data` / `hasData` | Escritos no sucesso e pelo `setData` |
| `error` | Escrito na falha, limpo **só** no sucesso (R213) |
| `isFetching` | `true` ao começar, `false` no `finally` |
| `updatedAt` | `now()` no sucesso; `0` no `invalidate`/`refetch`; **intacto** na falha |
| `promise` | A promessa em voo; `null` no `finally` |
| `observers` | `++` na montagem, `--` no `onCleanup` — 🟡 no-op fora de um *owner* (F99) |
| `fetcher` / `staleTime` | 🔴 **reescritos por cada `ensure`** (F97) |

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F97 — O último observador a montar reescreve o `fetcher` e o `staleTime` de todos os
  outros.** O `ensure` de uma entrada existente faz `e.fetcher = fetcher; e.staleTime =
  staleTime` **sem comparar nada**. **Medido:** A monta `["k"]` com `staleTime: Infinity` e vê
  «de A»; B monta a **mesma** chave com `staleTime: 0` e outro *fetcher*; a seguir **A passa a
  ver «de B»**, e a política de A (fixada para sempre) passou a revalidar a cada montagem.
  Dois componentes que peçam a mesma chave com opções diferentes — o caso mais banal numa
  aplicação grande — interferem silenciosamente, e **quem perde é quem montou primeiro**.
- 🔴 **F98 — `clear()` órfã todas as queries vivas.** O handle devolvido por `query()` fecha
  sobre o objecto `Entry`; o `clear()` esvazia o `Map` mas **não toca nos handles**.
  **Medido:** depois de `clear()` seguido de `invalidate(["z"])`, o *fetcher* **não** voltou a
  correr (1 vez, não 2) e `q.data()` continua a mostrar o valor velho — para sempre. O
  componente fica vivo, a mostrar dados antigos, desligado da cache: nem o `invalidate` lhe
  chega, nem o `setData`. **Um `clear()` no *logout* — o uso óbvio — deixa a UI anterior a
  mostrar dados do utilizador anterior.**
- 🟡 **F99 — Fora de um *owner*, o observador nunca é libertado.** O
  `onCleanup(() => e.observers--)` é um no-op silencioso sem *scope*, por isso `observers`
  fica em 1 para sempre. **Medido:** `query()` fora de `createRoot` + dois `invalidate` ⇒
  **3** execuções do *fetcher*. A documentação diz «Call inside a component…», mas fora dele
  não há erro nem aviso.
- 🟡 **F100 — Não há recolha de lixo da cache.** Não existe `cacheTime`/`gcTime`: uma entrada
  sem observadores fica no `Map` até alguém chamar `clear()`. **Medido:** depois do `dispose`
  do único observador, `getData(["gc"])` continua a devolver o valor. Com chaves por id
  (`["conta", id]`), a cache cresce com o número de registos vistos. É a diferença mais
  consequente face ao react-query, que recolhe ao fim de 5 minutos.
- 🟡 **F101 — Uma chave em string pode aliasar uma chave em array.** **Medido:**
  `keyOf('["todos",1]') === keyOf(["todos",1])` ⇒ `true`. É a mesma família da auditoria L8,
  fechada só do lado dos objectos. Com chaves construídas a partir de entrada externa, duas
  queries diferentes passam a partilhar dados.
- 🟡 **F102 — `Set`, `Map` e `undefined` colapsam dentro de uma chave.** **Medido:**
  `keyOf([new Set([1])]) === keyOf([new Set([2,3])])` ⇒ `true` (ambos `[{"o":[]}]`); o mesmo
  para dois `Map`; e `keyOf(["a", undefined]) === keyOf(["a", null])` ⇒ `true`. Um filtro
  guardado num `Set` produz **uma** entrada para todos os filtros.
- 🟡 **F103 — `setData` numa chave que ainda não existe não faz nada.** **Medido:**
  `setData(["nunca-vista"], "optimista")` seguido de `getData` ⇒ `undefined`. O caso de uso
  declarado é a actualização optimista, e o padrão «cria e navega» é precisamente fazê-la
  antes de o ecrã de destino montar.
- 🟡 **F104 — Não há recuo nem cache de erro.** Uma falha não mexe no `updatedAt`, logo a
  entrada fica eternamente obsoleta. **Medido:** três observadores de uma chave que rejeita ⇒
  **3** execuções; e com um *fetch* novo em curso, `error()` ainda devolve o erro velho e
  `isLoading` é `true`. Um *endpoint* em baixo é martelado uma vez por componente, sem espera,
  e a UI tem ao mesmo tempo «a carregar» e o erro anterior.
- 🟡 **F105 — `invalidate` resolve mesmo quando todos os refrescamentos falham.** O `runFetch`
  trata a rejeição dentro do `then(onOk, onErr)`, por isso a promessa nunca rejeita e o
  `Promise.all` resolve sempre. **Medido:** com o *fetcher* a lançar, `await
  invalidate(["f2"])` resolveu. Quem escreve `await client.invalidate(key)` depois de uma
  mutação fica convencido de que os dados estão frescos; **estão obsoletos e com erro**.
