# `forms` — `@dxjs/forms`

> **Unit:** módulo `forms` · **Gerado:** 2026-12-14 · **Nível:** Detalhado
> **Escala:** 🟢 CONFIRMADO · 🟡 INFERIDO · 🔴 LACUNA

## Visão Geral

> «signal-reactive forms (**the dxjs answer to react-hook-form**) … Validation is a plain
> `(values) => { field: message }` function — bring your own, or adapt a zod schema with
> `zodValidate(schema)` (duck-typed; @dxjs/forms does **NOT** depend on zod).»
> 🟢 `index.ts:1-7`

O desenho é mínimo e coerente: um sinal com os valores, um sinal com os tocados, e **tudo** o
resto são computados. A validação é uma **função, não um esquema** — por isso o
`@dxjs/openapi` e o zod entram pela mesma porta sem que o pacote conheça nenhum dos dois. 🟢

`packages/forms` · **1 ficheiro**, 119 linhas · 1 ficheiro de teste (6 testes, 105 linhas) ·
depende de `@dxjs/core` · nenhum pacote o importa, mas o `examples/delonix-dx-console` e o
`e2e/consumer` usam-no; o `@dxjs/openapi` produz validadores **compatíveis por forma**, sem
dependência declarada. 🟢

## Responsabilidades

- Guardar valores e tocados; derivar erros, validade e «sujo». 🟢
- Ligar um campo ao DOM (`value`, `onInput`, `onBlur`). 🟢
- Decidir a submissão, marcando tudo tocado antes. 🟢
- Adaptar um esquema zod por *duck typing*, sem o importar. 🟢

## Regras de Negócio

| # | Regra | Conf. |
|---|---|---|
| R259 | **Os valores vivem num sinal só**, e `errors`, `isValid` e `dirty` são derivados | 🟢 |
| R260 | **A validação é uma função `(values) => {campo: mensagem}`** — sem esquema, sem dependência | 🟢 |
| R261 | **Sem `validate`, `errors` é `{}` e a forma é sempre válida** | 🟢 |
| R262 | **`dirty` compara por identidade (`Object.is`)**, não por valor | 🟢 |
| R263 | **`onInput` lê `event.target.value` sem conversão** — o valor chega como o DOM o dá (string) | 🟢 |
| R264 | **`onBlur` marca tocado** e nunca desmarca; a escrita é idempotente | 🟢 |
| R265 | **`handleSubmit` marca tudo tocado antes de decidir**, para os erros aparecerem todos depois de uma tentativa | 🟢 |
| R266 | **A decisão de submeter é `untrack`ada** nas duas leituras (`isValid` e `values`) | 🟢 |
| R267 | **`reset` repõe os valores iniciais e limpa os tocados**, mas não mexe nos erros (derivados) | 🟢 |
| R268 | **No adaptador de zod fica a primeira *issue* de cada campo**, pela ordem em que o esquema as devolve | 🟢 |

## Requisitos Funcionais

| ID | Requisito | Prioridade | Critério de Aceite |
|---|---|---|---|
| RF-01 | `createForm({initial, validate?})` | Must | 🟡 **o `initial` é guardado por referência** (F133) |
| RF-02 | `errors` / `isValid` derivados | Must | 🟡 **um `safeParse` por tecla** (F135) |
| RF-03 | `dirty` por `Object.is` sobre as chaves do `initial` | Must | 🟡 **campo fora do `initial` nunca fica sujo** (F132) |
| RF-04 | `field(name)` ⇒ `{value, onInput, onBlur}` | Must | R263, R264 |
| RF-05 | `handleSubmit(onValid)` | Must | `preventDefault`, tudo tocado, `untrack` (R265, R266) |
| RF-06 | `reset()` | Must | R267 |
| RF-07 | `zodValidate(schema)` por *duck typing* | Must | Só exige `safeParse`; `_output` como campo fantasma |
| RF-08 | Erro de nível de esquema (`refine` sem caminho) | Must | 🔴 **hoje é engolido e a forma submete** (F130) |
| RF-09 | Caminho numérico | Must | 🔴 **hoje bloqueia a submissão sem mostrar nada** (F131) |
| RF-10 | Estado de submissão | Should | 🟡 **não existe `isSubmitting`** (F134) |

## Requisitos Não Funcionais

| Tipo | Requisito inferido | Evidência | Conf. |
|---|---|---|---|
| Acoplamento | Sem dependência de zod nem do `@dxjs/openapi` | `index.ts:1-7` | 🟢 |
| Correcção | 🔴 **`refine` sem caminho ⇒ `errors` vazio, `isValid` true, `onValid` chamado** | `index.ts:114-115` (F130, medido) | 🟢 |
| UX | 🔴 **Caminho numérico ⇒ forma inválida para sempre, sem uma única mensagem no ecrã** | `index.ts:114-115` (F131, medido) | 🟢 |
| Correcção | 🟡 **Campo opcional fora do `initial`: nunca sujo, nunca tocado** | `index.ts:58`, `:85` (F132, medido) | 🟢 |
| Correcção | 🟡 **`initial` por referência: mutá-lo põe `dirty` a `true` e o `reset` restaura o valor mutado** | `index.ts:50-51` (F133, medido) | 🟢 |
| UX | 🟡 **Sem `isSubmitting`: dois cliques ⇒ dois pedidos** | `index.ts:82-87` (F134) | 🟢 |
| Performance | 🟡 **Validação a cada tecla, sem modos nem atraso** | `index.ts:54` (F135) | 🟢 |

## Critérios de Aceitação

```gherkin
Dado valores iniciais e um setValue
Quando se lê dirty
Então é verdadeiro para uma chave do initial que mudou

Dado um validate que devolve erros
Quando os valores mudam
Então errors e isValid acompanham

Dado field("nome")
Quando se escreve e se sai do campo
Então o valor é guardado e o campo fica tocado

Dado uma forma inválida
Quando se submete
Então não chama o onValid e marca tudo tocado

Dado uma forma válida
Quando se submete
Então chama o onValid com os valores

Dado um esquema zod com duas issues no mesmo campo
Quando se adapta
Então fica a primeira

Dado reset()
Quando corre
Então os valores voltam ao inicial e os tocados são limpos

Dado uma issue com path vazio
Quando se adapta
Então 🔴 hoje errors fica vazio e a forma submete (F130)

Dado uma issue com path [0, "nome"]
Quando se adapta
Então 🔴 hoje errors fica {"0": …}, a forma é inválida e nada é mostrado (F131)
```

## Prioridade (MoSCoW)

| Requisito | MoSCoW | Justificativa |
|---|---|---|
| Modelo derivado (RF-01…RF-06) | **Must** | É o pacote, e está coberto |
| Erro de esquema visível (RF-08) | **Must** | 🔴 é o motivo principal para usar `refine` |
| Caminho numérico tratado (RF-09) | **Must** | 🔴 bloqueia sem mostrar nada |
| Cópia do `initial` (F133) | Should | 🟡 uma linha fecha as duas metades |
| `isSubmitting` (RF-10) | Should | 🟡 é a diferença mais visível face ao react-hook-form |
| Modos de validação (F135) | Could | Com validador barato é um não-problema |
| Esquema próprio / dependência de zod | **Won't** | Função, por desenho |
| Arrays de campos (*field arrays*) | **Won't** | Não existem — e é daí que vem o F131 |

## Rastreabilidade de Código

| Ficheiro | Símbolos | Cobertura |
|---|---|---|
| `index.ts:50-59` | `values`, `touchedMap`, `errors`, `isValid`, `dirty` | 🟢 |
| `index.ts:64-80` | `touch`, `setValue`, `field` | 🟢 teste |
| `index.ts:82-91` | `handleSubmit`, `reset` | 🟢 teste |
| `index.ts:97-119` | `zodValidate`, `ZodLike` | 🔴 **só o caminho com `path[0]` string** |

**Não coberto:** *issue* sem caminho (F130) · caminho numérico (F131) · campo fora do
`initial` (F132) · mutação do `initial` (F133) · submissão concorrente (F134) · o custo da
validação (F135) · `safeParse` a lançar · `result.success` verdadeiro **com** `error`
presente · e `values()` com chaves que o validador não conhece. 🟢

## Referências

`code-analysis.md` cap. 22 (R259–R268, F130–F135, A100–A102) ·
`state-machines.md` M8 (campo de formulário) ·
`_reversa_sdd/openapi/` (validadores compatíveis por forma) · `forms/legacy-mapping.md`
