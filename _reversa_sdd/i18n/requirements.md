# `i18n` — `@dxjs/i18n`

> **Unit:** módulo `i18n` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «Defaults to **Angolan Portuguese (pt-AO)** with the **Kwanza (AOA)** as the default
> currency.» 🟢 `index.ts:2-3`

Vale a pena registar a escolha: o pacote **não tem `en-US` como omissão nem o trata como caso
especial** — a omissão é `pt-AO` e `AOA`, e o teste exige o símbolo `Kz` no resultado. Num kit
publicado em inglês, é uma decisão deliberada. 🟢

`packages/i18n` · **1 ficheiro**, 115 linhas · 1 ficheiro de teste (4 testes) · depende de
`@dxjs/core` · nenhum pacote o importa; as docs usam-no (`docs/src/i18n.ts`). 🟢

## Responsabilidades

- Traduzir por chave em caminho, com três degraus de recurso. 🟢
- Interpolar parâmetros sem compilar nem executar dados. 🟢
- Formatar números, datas e moeda pelo `Intl`, com cache. 🟢
- Re-derivar tudo quando o locale muda. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R278 | **A omissão é `pt-AO`** e a moeda por omissão é **`AOA`** | 🟢 |
| R279 | **Três degraus na tradução:** locale activo → `fallbackLocale` → **a própria chave** | 🟢 |
| R280 | **A chave é um caminho com pontos** e só resolve se a folha for uma string | 🟢 |
| R281 | **Um marcador sem valor fica literal** (`{name}` continua `{name}`) | 🟢 |
| R282 | **`t`, `n`, `d` e `currency` leem o sinal do locale**, logo qualquer ligação que os use volta a derivar na mudança | 🟢 |
| R283 | **Só `{\w+}` é substituído** — nada de expressões, nada de compilação | 🟢 |
| R284 | **Os formatadores são cacheados** por locale e opções serializadas | 🟢 |
| R285 | **O `fallbackLocale` só vale para o `t`** — a formatação **não o conhece** | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createI18n({locale?, fallbackLocale?, defaultCurrency?, messages})` | Must | Omissões `pt-AO` e `AOA` (R278) |
| RF-02 | `t(key, params?)` com os três degraus | Must | R279 |
| RF-03 | Resolução por caminho com pontos | Must | Só folha `string` (R280) |
| RF-04 | Interpolação `{\w+}` | Must | Sem valor ⇒ literal (R281); sem compilação (R283) |
| RF-05 | `n`, `d`, `currency` pelo `Intl` | Must | Cache por locale + opções (R284) |
| RF-06 | `setLocale(next)` | Must | 🔴 **hoje aceita qualquer texto** (F142) |
| RF-07 | Reactividade do locale | Must | Um efeito re-deriva `t` **e** a formatação |
| RF-08 | Coerência texto↔formatação | Must | 🔴 **hoje partem-se em duas línguas** (F143) |
| RF-09 | Pluralização | Should | 🟡 **não existe** (F144) |
| RF-10 | Detecção de chaves em falta | Could | 🟡 **sem gancho nem contagem** (F146) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Segurança | Nenhuma compilação nem execução de dados (CSP) | `index.ts:56-63` | 🟢 |
| Segurança | Chaves de protótipo **fechadas** — ao contrário do `proto` e do `openapi` | `index.ts:50`, `:53` (medido) | 🟢 |
| Robustez | 🔴 **`setLocale("pt_AO")` passa e faz `n`/`d` lançarem `RangeError` dentro de uma renderização** | `index.ts:97-99` (F142, medido) | 🟢 |
| Correcção | 🔴 **Locale válido mas desconhecido: texto em pt, números em en** | `index.ts:102` vs `:106-112` (F143, medido) | 🟢 |
| Funcionalidade | 🟡 **Sem `Intl.PluralRules`:** o plural é escrito à mão na mensagem | `index.ts:56-63` (F144) | 🟢 |
| Memória | 🟡 **Caches sem tecto e sensíveis à ordem das propriedades** | `index.ts:74-86` (F145) | 🟢 |
| Observabilidade | 🟡 **Chave em falta é indistinguível de tradução feita** | `index.ts:102` (F146) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado messages do locale activo e a chave "nav.users"
Quando se traduz
Então resolve pelo caminho com pontos

Dado uma chave só no fallbackLocale
Quando se traduz
Então usa o fallback

Dado uma chave que não existe em lado nenhum
Quando se traduz
Então devolve a própria chave

Dado "Olá, {nome}!" sem o parâmetro nome
Quando se interpola
Então o marcador fica literal

Dado pt-AO
Quando se formata moeda
Então o resultado traz o símbolo Kz

Dado um efeito que lê t() e n()
Quando o locale muda
Então ambos voltam a derivar

Dado t("constructor.name")
Quando se resolve
Então devolve a própria chave (a descida pára numa função)

Dado setLocale("pt_AO")
Quando se formata
Então 🔴 hoje lança RangeError a meio da renderização (F142)

Dado locale "xx-YY" com fallback "pt-AO"
Quando se formata
Então 🔴 hoje o texto sai em português e os números em convenção inglesa (F143)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Tradução com os três degraus (RF-02, RF-03) | **Must** | É o pacote |
| Validação do locale (RF-06) | **Must** | 🔴 a falha aparece longe da causa |
| Coerência texto↔formatação (RF-08) | **Must** | 🔴 em facturação é um erro de três ordens de grandeza |
| Formatação com cache (RF-05) | **Must** | R284 |
| Pluralização (RF-09) | Should | 🟡 o `Intl` já está na mão |
| Relatório de chaves em falta (RF-10) | Could | 🟡 permite um portão de CI |
| Carregamento assíncrono de catálogos | **Won't** | Não existe |
| `en-US` como omissão | **Won't** | A omissão é `pt-AO`, por decisão |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:44-45`, `:67-69` | omissões `pt-AO`/`AOA` | 🟢 teste |
| `index.ts:47-54` | `resolve` por caminho | 🟢 — **e fecha a família do F113** |
| `index.ts:56-63` | `interpolate` | 🟢 teste |
| `index.ts:72-93` | caches do `Intl` | 🟡 **sem teste** |
| `index.ts:97-99` | `setLocale` | 🔴 **sem validação e sem teste** |
| `index.ts:101-112` | `t`, `n`, `d`, `currency` | 🟢 teste |

**Não coberto:** locale inválido (F142) · locale desconhecido pelo `Intl` (F143) ·
pluralização (F144) · as caches (F145) · detecção de chaves em falta (F146) · `messages` vazio
ou sem o locale activo · e uma chave cuja folha não seja string (um nó intermédio). 🟢

## Referências

`code-analysis.md` cap. 24 (R278–R285, F142–F146, A107–A109) ·
[ADR 0003](../adrs/0003-templates-sem-eval.md) ·
`_reversa_sdd/proto/` e `_reversa_sdd/openapi/` (onde a mesma família do F113 **está aberta**) ·
`i18n/legacy-mapping.md`
