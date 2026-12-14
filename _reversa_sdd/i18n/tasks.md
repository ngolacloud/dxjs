# `i18n` — Tarefas de Implementação

> **Unit:** módulo `i18n` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Pré-requisitos

- [ ] `@dxjs/core` (signal)
- [ ] `Intl` completo no runtime (Node ≥ 22 trás ICU completo)
- [ ] Catálogos de mensagens: objectos aninhados com folhas string
- [ ] 🔴 **Decidir F142 e F143 antes de expor a troca de locale ao utilizador**

## Tarefas

- [ ] **T-01** — `createI18n` com as omissões
  - Origem: `index.ts:44-45`, `:67-69`
  - Pronto: `pt-AO` e `AOA` (R278); **nenhum caso especial para `en-US`**
  - Confiança: 🟢

- [ ] **T-02** — `resolve` por caminho com pontos
  - Origem: `index.ts:47-54`
  - Pronto: só desce em objectos; só devolve folha string (R280)
  - Confiança: 🟢 — ⚠️ **as duas guardas também fecham as chaves de protótipo: não as relaxar**

- [ ] **T-03** — `interpolate`
  - Origem: `index.ts:56-63`
  - Pronto: só `{\w+}` (R283); sem valor ⇒ literal (R281); nunca compila dados
  - Confiança: 🟢

- [ ] **T-04** — `t` com os três degraus
  - Origem: `index.ts:101-102`
  - Pronto: locale activo → `fallbackLocale` → a própria chave (R279); lê o sinal (R282)
  - Confiança: 🟡 — **F146:** gancho ou contagem de chaves em falta

- [ ] **T-05** — Caches do `Intl`
  - Origem: `index.ts:72-93`
  - Pronto: chave por locale + opções, construção preguiçosa (R284)
  - Confiança: 🟡 — **F145:** tecto e chave normalizada (ordenar as propriedades)

- [ ] **T-06** — `n`, `d`, `currency`
  - Origem: `index.ts:106-112`
  - Pronto: leem o sinal do locale; moeda por omissão `AOA` com símbolo `Kz`
  - Confiança: 🔴 — **corrige F143:** passar `[locale, fallbackLocale]` ao `Intl`, que aceita lista

- [ ] **T-07** — `setLocale`
  - Origem: `index.ts:97-99`
  - Pronto: troca o locale e re-deriva tudo
  - Confiança: 🔴 — **corrige F142:** validar com `Intl.getCanonicalLocales(next)` dentro de um `try`, e falhar **onde o erro é accionável**

- [ ] **T-08** — Pluralização
  - Origem: inexistente
  - Pronto: `Intl.PluralRules` com formas por chave (`one`/`other`, e as restantes categorias)
  - Confiança: 🟡 — **F144**

## Tarefas de Teste

- [ ] **TT-01** — `t` com interpolação e caminho com pontos, parâmetros numéricos convertidos *(existe)*
- [ ] **TT-02** — Os três degraus e o marcador literal quando falta o valor *(existe)*
- [ ] **TT-03** — `n`/`d`/`currency` comparados com o `Intl` para `pt-AO`, **exigindo `Kz`** *(existe)*
- [ ] **TT-04** — Troca de locale re-deriva `t` **e** `n` dentro de um efeito *(existe)*
- [ ] **TT-05** — 🔴 `setLocale("pt_AO")` ⇒ **erro no `setLocale`**, não no `n()` (F142)
- [ ] **TT-06** — 🔴 `locale: "xx-YY"` com `fallbackLocale: "pt-AO"` ⇒ `n(1234.5)` dá `"1 234,5"` e `currency` traz `Kz` (F143)
- [ ] **TT-07** — 🟡 `t("items", {count: 1})` e `{count: 0}` ⇒ formas correctas (F144)
- [ ] **TT-08** — 🟡 Opções com a mesma forma e ordem diferente ⇒ **um** formatador em cache (F145)
- [ ] **TT-09** — 🟡 Muitas opções distintas ⇒ a cache não cresce sem limite (F145)
- [ ] **TT-10** — 🟡 Chave em falta ⇒ contabilizada ou reportada (F146)
- [ ] **TT-11** — `messages` vazio ou sem o locale activo ⇒ cai no fallback, depois na chave
- [ ] **TT-12** — Chave cujo caminho pára num nó intermédio ⇒ devolve a chave (R280)
- [ ] **TT-13** — `t("constructor.name")` e `t("__proto__.constructor.name")` ⇒ a própria chave *(regressão da refutação — não deixar isto partir)*

## Ordem Sugerida

1. **T-07** com **TT-05 primeiro** — validar onde o erro é accionável.
2. **T-06** com **TT-06** — a coerência entre texto e números resolve-se numa linha e evita um
   erro de três ordens de grandeza em facturação.
3. **T-02** com **TT-12 e TT-13** — a regressão que mantém as chaves de protótipo fechadas.
4. **T-05** com **TT-08 e TT-09** — cache normalizada e com tecto.
5. **T-08** com **TT-07** e **T-04** com **TT-10** — plural e cobertura de tradução.

## Lacunas Pendentes (🔴)

| # | Lacuna | Pergunta ao dono |
|---|---|---|
| 🔴 1 | **F142 — `setLocale` sem validação** (medido: `"pt_AO"` passa, e `n()`/`d()` lançam `RangeError` dentro de uma renderização) | Validar com `Intl.getCanonicalLocales`? Lançar, ou recusar e manter o anterior? |
| 🔴 2 | **F143 — texto no fallback, números no locale do motor** (medido: `"1,234.5"` em vez de `"1 234,5"`; `"AOA"` em vez de `"Kz"`) | Passar `[locale, fallbackLocale]` ao `Intl`? |
| 🟡 3 | **F144, F145, F146** — sem pluralização, caches sem tecto, chaves em falta invisíveis | Quais entram? O plural é o que mais se nota num kit com omissão pt-AO |
