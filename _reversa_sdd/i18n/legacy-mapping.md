# Mapeamento do legado — módulo `i18n`

**Pacote:** `@dxjs/i18n@1.5.0` · `packages/i18n` · **1 ficheiro**, 115 linhas · 1 ficheiro de teste (4 testes).
**Depende de:** `@dxjs/core` e do `Intl` da plataforma. **É usado por:** nenhum pacote; as docs (`docs/src/i18n.ts`) usam-no.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createI18n` | `index.ts:66` | a instância reactiva inteira |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `resolve` | `index.ts:47` | caminho com pontos, com as duas guardas que fecham as chaves do protótipo |
| `interpolate` | `index.ts:56` | `{nome}` por `replace`, com `hasOwnProperty` |
| `numFmt` / `dateFmt` | `index.ts:76` / `:85` | as caches de formatadores (F145) |
| `DEFAULT_LOCALE` / `DEFAULT_CURRENCY` | `index.ts:44-45` | `pt-AO` e `AOA` |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/i18n.test.ts` | `t` com interpolação, caminho com pontos e parâmetros numéricos · os três degraus e o marcador literal · `n`/`d`/`currency` iguais ao `Intl` para `pt-AO`, **com o símbolo `Kz` exigido** · troca de locale a re-derivar `t` e `n` dentro de um efeito |

**Fora de teste:** F142 a F146, `messages` sem o locale activo, e uma chave cuja folha seja um nó intermédio. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Validar o locale onde dói menos | `index.ts:97-99` | F142; `Intl.getCanonicalLocales(next)` dentro de um `try` no `setLocale`. A decisão a tomar é o que fazer quando falha: lançar (acciona quem chamou) ou cair no `fallbackLocale` com aviso |
| Dar o `fallbackLocale` ao `Intl` | `index.ts:106-112` | F143; o `Intl` aceita um **array** de locales, por isso `[loc, fallback]` resolve. Muda a chave da cache, que passa a ter de incluir os dois |
| Pluralização | `index.ts:56-63` | F144; `Intl.PluralRules` dá a categoria (`one`/`other`/…) e as mensagens passam a poder ser objectos por categoria — o que muda o tipo `Messages`, hoje «folhas são strings» |
| Tecto nas caches | `index.ts:74-77`, `:86` | F145; e ordenar as chaves das opções antes de serializar, para a mesma configuração dar a mesma chave |
| Saber o que falta | `index.ts:102` | F146; um `onMissing(key, locale)` opcional permite um portão de cobertura sem mudar o comportamento por omissão |

## Dependentes

**Nenhum pacote** — é uma das 16 folhas. 🟢 medido. O consumidor real é a própria documentação (`docs/src/i18n.ts`), que é também a prova mais útil que o pacote tem: o sítio do projecto é bilingue com esta camada.
