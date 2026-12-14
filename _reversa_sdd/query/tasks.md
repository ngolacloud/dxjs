# `query` — Tarefas de Implementação

> **Unit:** módulo `query` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` (signal, `untrack`, `onCleanup`)
- [ ] Ler os 3 testes de auditoria da **L8** antes de tocar no `keyOf`
- [ ] 🔴 **Decidir F97 e F98 antes de usar em mais do que um ecrã**

## Tarefas

- [ ] **T-01** — `keyOf` determinística
  - Origem: `index.ts:68-82`
  - Pronto: invólucro `{o: [[k,v] ordenados]}`; `__proto__` preservado; objecto não alia array de pares (L8)
  - Confiança: 🟡 — **F101** string vs array · **F102** `Set`/`Map`/`undefined`

- [ ] **T-02** — `matchesPrefix`
  - Origem: `index.ts:200-208`
  - Pronto: `["todos"]` apanha `["todos",1]`; string pura só por igualdade (A84)
  - Confiança: 🟢

- [ ] **T-03** — `ensure` da entrada
  - Origem: `index.ts:96-109`
  - Pronto: cria com `initialData` a contar como sucesso (R218)
  - Confiança: 🔴 — **corrige F97:** não reescrever `fetcher`/`staleTime` de uma entrada existente (comparar, avisar, ou distinguir a chave)

- [ ] **T-04** — `runFetch` com dedupe e SWR
  - Origem: `index.ts:113-137`
  - Pronto: uma promessa em voo (R211); falha mantém `data` e `updatedAt` (R212); erro limpo só no sucesso (R213); escritas `untrack`adas (R219)
  - Confiança: 🟡 — **F104:** recuo entre tentativas e decidir o que mostrar durante a nova

- [ ] **T-05** — `isStale`
  - Origem: `index.ts:139`
  - Pronto: `updatedAt === 0 || now - updatedAt >= staleTime` (R210)
  - Confiança: 🟢

- [ ] **T-06** — `invalidate(key)`
  - Origem: `index.ts:142-152`
  - Pronto: marca por prefixo, refaz só com observadores (R215)
  - Confiança: 🟡 — **F105:** o valor de retorno tem de distinguir «fresco» de «falhou»

- [ ] **T-07** — `prefetch`
  - Origem: `index.ts:153-156`
  - Pronto: aquece sem observador, só se obsoleto (R216)
  - Confiança: 🟡 — **sem nenhum teste hoje**

- [ ] **T-08** — `getData` / `setData`
  - Origem: `index.ts:161-171`
  - Pronto: actualização optimista
  - Confiança: 🟡 — **F103:** `setData` numa chave nova deve criar a entrada

- [ ] **T-09** — `clear()`
  - Origem: `index.ts:172-174`
  - Pronto: esvazia a cache
  - Confiança: 🔴 — **corrige F98:** os handles vivos têm de ficar ligados (ou ser marcados como inválidos)

- [ ] **T-10** — Contagem de observadores
  - Origem: `index.ts:178-180`
  - Pronto: `++` na montagem, `--` no `onCleanup` (R214 depende disto)
  - Confiança: 🟡 — **F99:** avisar quando não há *owner*

- [ ] **T-11** — Handle e `refetch`
  - Origem: `index.ts:185-193`
  - Pronto: `isLoading = isFetching && !hasData` (R214); `refetch` põe `updatedAt = 0` (R217)
  - Confiança: 🟢

- [ ] **T-12** — Recolha de lixo
  - Origem: `index.ts:88`
  - Pronto: `gcTime` por entrada, ou política explícita e documentada
  - Confiança: 🟡 — **F100**

## Tarefas de Teste

- [ ] **TT-01** — Serialização determinística *(existe)*
- [ ] **TT-02** — Primeiro *fetch* e `isLoading` *(existe)*
- [ ] **TT-03** — Dedupe de dois observadores *(existe)*
- [ ] **TT-04** — Cache com `staleTime: Infinity` *(existe)*
- [ ] **TT-05** — `invalidate` por prefixo refaz o observador vivo *(existe)*
- [ ] **TT-06** — `refetch()` forçado *(existe)*
- [ ] **TT-07** — `setData`/`getData` para actualização optimista *(existe)*
- [ ] **TT-08** — Erro em `.error()` com `data` intacto *(existe)*
- [ ] **TT-09** — `__proto__` em chaves: sem colisão, palavra preservada *(auditoria L8, existe)*
- [ ] **TT-10** — Objecto não alia array de pares, com aninhamento *(auditoria L8, existe)*
- [ ] **TT-11** — 🔴 Duas montagens da mesma chave com `staleTime` e *fetcher* diferentes ⇒ a primeira mantém a sua política e os seus dados (F97)
- [ ] **TT-12** — 🔴 `clear()` com query viva + `invalidate` ⇒ o *fetcher* corre (F98)
- [ ] **TT-13** — 🟡 `query()` fora de `createRoot` + dois `invalidate` ⇒ comportamento documentado ou aviso (F99)
- [ ] **TT-14** — 🟡 `dispose` do único observador ⇒ a entrada é recolhida (F100)
- [ ] **TT-15** — 🟡 `keyOf('["todos",1]')` ≠ `keyOf(["todos",1])` (F101)
- [ ] **TT-16** — 🟡 Dois `Set` distintos, dois `Map` distintos, `undefined` vs `null` ⇒ chaves distintas (F102)
- [ ] **TT-17** — 🟡 `setData` numa chave nunca vista ⇒ `getData` devolve-a (F103)
- [ ] **TT-18** — 🟡 Três observadores de uma chave que falha ⇒ **menos** de 3 *fetch*, com recuo (F104)
- [ ] **TT-19** — 🟡 Durante um *fetch* novo depois de um erro ⇒ a UI sabe o que mostrar (F104)
- [ ] **TT-20** — 🟡 `await invalidate(key)` com *fetcher* a lançar ⇒ o desfecho é distinguível (F105)
- [ ] **TT-21** — `prefetch` aquece sem observador e não busca se estiver fresco (R216)

## Ordem Sugerida

1. **T-03** com **TT-11 primeiro** — a interferência entre componentes é o defeito que mais
   depressa aparece numa aplicação real.
2. **T-09** com **TT-12** — `clear()` no *logout* é o uso óbvio e hoje deixa dados do
   utilizador anterior no ecrã.
3. **T-01** com **TT-15 e TT-16** — fechar a família da L8 do lado das strings e dos
   `Set`/`Map`.
4. **T-04 → T-06 → T-08** com **TT-17…TT-20** — recuo, desfecho do `invalidate`, `setData`.
5. **T-07, T-10, T-12** com **TT-13, TT-14, TT-21** — o que não tem teste nenhum.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F97 — o último observador reescreve a política e o *fetcher* dos outros** (medido: A passa a ver os dados de B, e a sua política fixa passa a revalidar) | Comparar e avisar, ignorar o segundo, ou incluir as opções na chave? |
| 🔴 2 | **F98 — `clear()` órfã os handles** (medido: `invalidate` deixa de chegar e os dados velhos ficam para sempre). O uso óbvio é o *logout* | Reatar os handles, ou marcá-los como inválidos? |
| 🟡 3 | **F99…F105** — observador não libertado, sem GC, colisões de chave, `setData` no-op, sem recuo, desfecho do `invalidate` | Quais entram? O pacote assume-se pequeno (222 linhas); vale a pena declarar o que **não** faz |
