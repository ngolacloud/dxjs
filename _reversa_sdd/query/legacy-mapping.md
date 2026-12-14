# Mapeamento do legado — módulo `query`

**Pacote:** `@dxjs/query@1.5.0` · `packages/query` · **1 ficheiro**, 222 linhas · 2 ficheiros de teste (8 + 3).
**Depende de:** `@dxjs/core`. **É usado por:** `@dxjs/seiva` (só em tipos).

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createQueryClient` | `index.ts:87` | uma cache |
| `query` | `index.ts:215` | casca sobre `client._query` |
| `keyOf` | `index.ts:75` | chave determinística (auditoria L8) |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `ensure` | `index.ts:90` | cria **ou reescreve** a entrada (F97) |
| `runFetch` | `index.ts:113` | dedupe, SWR e tratamento do erro (F104, F105) |
| `isStale` | `index.ts:139` | `updatedAt === 0 \|\| now - updatedAt >= staleTime` |
| `matchesPrefix` | `index.ts:201` | correspondência por prefixo sobre a string |
| `now` | `index.ts:84` | `Date.now()` com guarda |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/query.test.ts` | serialização determinística · `isLoading` e primeiro *fetch* · dedupe · cache com `staleTime: Infinity` · `invalidate` por prefixo · `refetch()` · `setData`/`getData` · erro no `.error()` com `data` intacto |
| `test/security-l8-keyof-proto.audit.test.ts` | `__proto__` não colapsa nem colide, e a palavra fica no texto da chave · determinismo ordinário · objecto não alia array de pares, aninhamento incluído |

**Fora de teste:** F97 a F105, e o `prefetch`, que não tem nenhum teste. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Não deixar o 2.º observador reescrever o 1.º | `index.ts:106-109` | F97; a decisão não é técnica, é de contrato: ou a primeira montagem fixa a política (e as opções seguintes são ignoradas, de preferência com aviso), ou opções diferentes passam a ser chaves diferentes. Reescrever o `fetcher` tem um motivo legítimo — a *closure* nova fecha sobre props novas — e por isso a correcção não é simplesmente «não reescrever» |
| `clear()` sem órfãos | `index.ts:172-174` | F98; marcar cada entrada como descartada e fazer os handles consultarem o `Map` em vez de fecharem sobre o objecto, ou reaproveitar a entrada em vez de a deitar fora |
| Libertar o observador fora de um *owner* | `index.ts:178-180` | F99; ou se exige *scope* (lançar), ou o handle ganha um `dispose()` explícito |
| Recolha da cache | `index.ts:88` | F100; precisa de `gcTime` e de um temporizador por entrada quando `observers` chega a 0 — e de decidir o que fazer com uma entrada obsoleta que um `prefetch` acabou de aquecer |
| Fechar as colisões de chave | `index.ts:75-81` | F101 e F102; prefixar o espaço da string (`s:` vs `a:`) fecha o F101; `Set`/`Map`/`undefined` precisam de ramos próprios no *replacer*, à imagem do que o `{o:…}` já faz para objectos |
| `setData` a criar a entrada | `index.ts:161-171` | F103; criar exige um `fetcher` — o mínimo honesto é um que rejeite até o primeiro `query()` o substituir |
| Recuo e cache de erro | `index.ts:127-129`, `:139` | F104; `retry`/`retryDelay` e um `errorUpdatedAt` que conte para o `isStale` |
| `invalidate` com desfecho | `index.ts:116-151` | F105; deixar a promessa rejeitar muda o contrato de `runFetch` em todos os chamadores (o `void runFetch` passaria a rejeição não tratada) — tem de ser feito a par |

## Dependentes

**`@dxjs/seiva`**, e só em tipos (`import type { QueryClient, QueryKey }`): o `liveInvalidation` precisa apenas de `{invalidate}`. 🟢 medido — o próprio teste do seiva documenta esse contrato mínimo (`packages/seiva/test/seiva.test.ts:153`).
