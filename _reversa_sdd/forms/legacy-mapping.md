# Mapeamento do legado — módulo `forms`

**Pacote:** `@dxjs/forms@1.5.0` · `packages/forms` · **1 ficheiro**, 119 linhas · 1 ficheiro de teste (6 testes).
**Depende de:** `@dxjs/core`. **É usado por:** nenhum pacote; o `examples/delonix-dx-console` e o `e2e/consumer` usam-no, e o `@dxjs/openapi` produz validadores compatíveis **por forma**.

## Superfície pública

| Símbolo | Ficheiro:linha | Natureza |
|---|---|---|
| `createForm` | `index.ts:49` | a forma inteira |
| `zodValidate` | `index.ts:108` | adaptador *duck-typed* de zod |

## Internos relevantes

| Símbolo | Ficheiro:linha | Papel |
|---|---|---|
| `errors` (computed) | `index.ts:54` | a validação a cada alteração (F135) |
| `dirty` (computed) | `index.ts:56` | comparação por identidade, só sobre o `initial` (F132) |
| `setValue` | `index.ts:61` | substitui o objecto de valores |
| `touch` | `index.ts:64` | marcação idempotente |

## Cobertura de teste

| Ficheiro | O que fixa |
|---|---|
| `test/forms.test.ts` | valores, `setValue`, `dirty` · `validate` → `errors` e `isValid` · `field()` com `onInput` e `onBlur` · `handleSubmit` a bloquear o inválido, marcar tocados e correr no válido · `zodValidate` com esquema *duck-typed* · `reset` |

**Fora de teste:** F130 a F135, `safeParse` a lançar, `success: true` com `error` presente, e valores com chaves desconhecidas do validador. 🟢 medido

## Onde mexer, se for preciso mexer

| Mudança pretendida | Âncora | Cuidado |
|---|---|---|
| Não perder o `refine` de esquema | `index.ts:113-116`, `:55` | F130; é o achado mais grave do pacote. Precisa de um sítio para erros **sem campo** — `FieldErrors<V>` só tem chaves de `V`. As saídas honestas são uma chave reservada (`_form`) ou um segundo acessor (`formError`), e o `isValid` tem de contar as duas coisas |
| Tratar caminhos não-string | `index.ts:114` | F131; `typeof issue.path[0] === "string"` separa o caso; o que fazer com o resto é a mesma decisão do F130 |
| Contar os campos todos | `index.ts:58`, `:85` | F132; usar a união das chaves de `initial` e de `values()` resolve o `dirty` e o `touched` de uma vez. Atenção: um campo acrescentado e depois apagado continuaria a contar |
| Copiar o `initial` | `index.ts:50` | F133; `const initial = {...options.initial}` fecha as duas metades, mas continua raso — um `initial` com objectos aninhados fica partilhado na mesma |
| Estado de submissão | `index.ts:82-87` | F134; aceitar um `onValid` assíncrono muda a assinatura pública (`(values) => void` → `void \| Promise<void>`) e obriga a tratar a rejeição |
| Modos de validação | `index.ts:54` | F135; com `validateOn` o `errors` deixa de ser um computado puro e passa a ter estado — é a mudança mais estrutural da lista |

## Dependentes

**Nenhum pacote** — é uma das 16 folhas. 🟢 medido. O acoplamento interessante é o que **não** existe: o `@dxjs/openapi` gera `(values) => Record<string, string>` e entra aqui sem que nenhum dos dois conheça o outro — a mesma inversão que o zod usa, pelo mesmo tipo `Validator`.
