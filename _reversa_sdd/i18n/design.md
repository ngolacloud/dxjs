# `i18n` — Design Técnico

> **Unit:** módulo `i18n` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createI18n(options)` | `{locale, setLocale, t, n, d, currency}` |
| `t(key, params?)` | Tradução por caminho, com interpolação |
| `n` / `d` / `currency` | `Intl.NumberFormat` / `Intl.DateTimeFormat`, com cache |

```mermaid
flowchart TD
  A["createI18n({locale, fallbackLocale, defaultCurrency, messages})"] --> B["locale = signal(options.locale ?? 'pt-AO')"]
  A --> C["defaultCurrency = options.defaultCurrency ?? 'AOA'"]
  A --> D["numCache e dateCache: Map(locale + '|' + JSON.stringify(opts))"]
  E["t(key, params?)"] --> F["locale() — dependência reactiva"]
  F --> G["resolve(messages[loc], key) por caminho com pontos"]
  G --> H{"encontrou string?"}
  H -- não --> I["resolve(messages[fallbackLocale], key)"]
  I --> J{encontrou?}
  J -- não --> K["devolve a PRÓPRIA chave"]
  H -- sim --> L["interpolate: {nome} → params[nome], ou fica como está"]
  I --> L
  K --> L
  M["n / d / currency"] --> N["locale() + formatador em cache"]
  N --> O["Intl.NumberFormat / Intl.DateTimeFormat"]
  P["setLocale(next)"] --> Q["locale.set(next) — SEM validação"]
```

## Fluxo Principal

### A107 · Resolução por caminho com pontos (`index.ts:47-54`) 🟢

`key.split(".")` e descida passo a passo, com **duas guardas**: só desce enquanto
`cur && typeof cur === "object"`, e só devolve quando a folha é `typeof === "string"`.

> **Refutação — aqui a família do F113 está fechada.** Testei as chaves do protótipo contra
> este resolvedor, como no `@dxjs/proto` e no `@dxjs/openapi`. **Medido:** `t("constructor")`,
> `t("constructor.name")`, `t("toString.name")`, `t("valueOf.name")` e
> `t("__proto__.constructor.name")` devolvem **a própria chave**, todas. A razão é a guarda do
> meio: `typeof cur === "object"` é **falso** para uma função, por isso a descida pára em
> `constructor` e nunca chega ao `.name`, que é uma string e teria passado. **É o mesmo padrão
> escrito com o cuidado que falta aos outros dois.** 🟢 `index.ts:50`, `:53`

### A108 · Interpolação por substituição (`index.ts:56-63`) 🟢

`str.replace(/\{(\w+)\}/g, …)` com `hasOwnProperty` sobre os parâmetros: um marcador sem valor
**fica literal** em vez de virar `undefined`. **Nunca há compilação nem execução de dados** — é
o que mantém a CSP estrita.

### A109 · Cache de formadores `Intl` (`index.ts:72-93`) 🟢

Chave `locale + "|" + JSON.stringify(opts)`, dois mapas (número e data), construção preguiçosa.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Chave só no `fallbackLocale` | Usa o fallback (R279) |
| Chave inexistente | Devolve a própria chave (R279) |
| Folha não-string (nó intermédio) | Não resolve; passa ao degrau seguinte (R280) |
| Marcador sem parâmetro | Fica literal (R281) |
| Locale mal escrito | 🔴 **passa no `setLocale` e rebenta no formatador** (F142) |
| Locale válido mas desconhecido | 🔴 **texto em pt, números em en** (F143) |

## Dependências

**`@dxjs/core`** (signal) e o `Intl` do runtime. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| `pt-AO` e `AOA` como omissão, sem caso especial para `en-US` | `index.ts:2-3`, `:44-45` | 🟢 |
| Três degraus, com a chave como último recurso | `index.ts:102` | 🟢 |
| Interpolação por substituição, nunca por compilação | `index.ts:58-60` | 🟢 |
| Guardas que também fecham as chaves de protótipo | `index.ts:50`, `:53` | 🟢 |
| Formatadores em cache por locale + opções | `index.ts:72-93` | 🟢 |
| O `fallbackLocale` só vale para o texto | `index.ts:102` | 🟡 **é a causa do F143** |

## Estado Interno

| Campo | Evolução |
|---|---|
| `locale` | Sinal; `setLocale` escreve **sem validar** (F142) |
| `numCache` / `dateCache` | Crescem por locale + opções — 🟡 sem tecto e sensíveis à ordem (F145) |
| `defaultCurrency` | Fixo na criação |

## Observabilidade

Nenhuma: uma chave em falta devolve a própria chave e **não há gancho nem contagem** (F146). 🟡

## Riscos e Lacunas

- 🔴 **F142 — `setLocale` aceita qualquer texto e a falha aparece mais tarde, dentro de um
  formatador.** **Medido:** `setLocale("pt_AO")` — com sublinhado, o erro de escrita mais comum
  em BCP-47 — deixa o `t()` a funcionar normalmente (devolve `"Olá, Ana!"`) e faz o `n()` e o
  `d()` lançarem `RangeError: Incorrect locale information provided`. O `n` e o `d` são lidos
  **dentro de ligações reactivas** — é essa a razão de ser do pacote (R282). Um locale mal
  escrito não dá um aviso na troca: dá **uma excepção a meio de uma renderização**, num sítio
  que não tem nada a ver com a causa. `Intl.getCanonicalLocales(next)` dentro de um `try` valida
  no `setLocale`, **onde o erro ainda é accionável**.
- 🔴 **F143 — Um locale válido mas desconhecido parte a aplicação em duas línguas.** O `t` cai
  no `fallbackLocale`; o `Intl` **não conhece o `fallbackLocale`** e cai no locale do motor.
  **Medido** com `locale: "xx-YY"` e `fallbackLocale: "pt-AO"`: o texto sai `"Olá!"`
  (português), mas `n(1234.5)` dá `"1,234.5"` em vez de `"1 234,5"`, e `currency(1234.5)` dá
  `"AOA 1,234.50"` em vez de `"1 234,50 Kz"`. É o pior tipo de inconsistência: o ecrã parece
  traduzido e os números estão noutra convenção — vírgula decimal trocada por ponto e o Kwanza
  a aparecer como código em vez de símbolo. **Em facturação, um `1,234.5` lido como `1234,5` ou
  como `1,2345` é um erro de três ordens de grandeza.** Passar o `fallbackLocale` ao `Intl`
  como segunda escolha (`[loc, fallback]`, que o `Intl` aceita) resolve numa linha.
- 🟡 **F144 — Não há pluralização.** O pacote embrulha o `Intl` e **não usa o
  `Intl.PluralRules`**; o único mecanismo é `{param}`. O próprio teste mostra o sintoma:
  `t("items", {count: 3})` ⇒ `"3 itens"`, com o plural escrito à mão na mensagem. Em português
  a regra é simples, mas não é «acrescentar s»: `1 item` / `2 itens`, `0 itens`, e há
  dicionários com línguas de três ou mais formas. Um kit que já tem o `Intl` na mão e que
  escolheu o pt-AO como omissão não tem desculpa para deixar isto à mensagem.
- 🟡 **F145 — As caches de formatadores não têm tecto e a chave é sensível à ordem das
  propriedades.** `JSON.stringify({a:1,b:2})` e `JSON.stringify({b:2,a:1})` dão chaves
  diferentes para o **mesmo** formatador. Um componente que passe opções calculadas (casas
  decimais variáveis, moedas por linha) enche a cache indefinidamente — **por instância**, não
  globalmente, o que limita o estrago. A duplicação por ordem de chaves é só desperdício, mas
  anula metade do ganho que a cache existe para dar.
- 🟡 **F146 — Uma chave em falta é indistinguível de uma tradução feita** — `t` devolve a chave
  e não há gancho de ausência nem contagem. É o comportamento certo para não partir o ecrã, e o
  errado para saber o que falta traduzir: não há forma de medir cobertura nem de falhar num
  portão de CI. O ecrã mostra `nav.users` e ninguém fica a saber.
