# `forms` — Design Técnico

> **Unit:** módulo `forms` · **Gerado:** 2026-12-14 · 🟢 · 🟡 · 🔴

## Interface

| Símbolo | Papel |
|---|---|
| `createForm({initial, validate?})` | `{values, value, errors, error, isValid, dirty, touched, setValue, touch, field, handleSubmit, reset}` |
| `zodValidate(schema)` | Adaptador *duck-typed*: só exige `safeParse` |
| `ZodLike<V>` | Tipo com o campo fantasma `_output`, para ligar o esquema a `V` sem importar o zod |

```mermaid
flowchart TD
  A["createForm({initial, validate?})"] --> B["values = signal({...initial}) — cópia RASA"]
  A --> C["touchedMap = signal({})"]
  B --> D["errors = computed(validate(values()))"]
  D --> E["isValid = computed(Object.keys(errors()).length === 0)"]
  B --> F["dirty = computed: alguma chave DE initial difere?"]
  B --> G["value(name) · values"]
  C --> H["touched(name)"]
  D --> I["error(name)"]
  J["field(name)"] --> K["{value, onInput: setValue(name, e.target.value), onBlur: touch(name)}"]
  L["handleSubmit(onValid)"] --> M["event?.preventDefault?.()"]
  M --> N["marca TODAS as chaves DE initial como tocadas"]
  N --> O{"untrack(isValid())?"}
  O -- sim --> P["onValid(untrack(values()))"]
  O -- não --> Q["não submete"]
  R["reset()"] --> S["values.set({...initial}) · touchedMap.set({})"]
```

## Fluxo Principal

### A100 · Validação derivada (`index.ts:54-55`) 🟢

`errors` é um computado sobre `values()`: corre a cada alteração, **sem modos nem atrasos**.
`isValid` é a contagem das chaves de `errors`. É o que dá actualização cirúrgica — e também o
que faz a validação correr a cada tecla.

### A101 · `dirty` por comparação com o inicial (`index.ts:56-59`) 🟢

`Object.keys(initial).some(k => !Object.is(v[k], initial[k]))` — **identidade**, não igualdade
profunda, e **só** sobre as chaves que o `initial` tinha.

### A102 · O adaptador de zod por *duck typing* (`index.ts:97-119`) 🟢

`safeParse` é a única coisa exigida. Cada *issue* contribui com `issue.path[0]` como campo e
`issue.message` como mensagem, ficando a **primeira** de cada campo. O tipo `ZodLike<V>` usa um
campo fantasma `_output` para ligar o esquema a `V` sem importar o zod.

## Fluxos Alternativos

| Caso | Comportamento |
|---|---|
| Sem `validate` | `errors = {}`, sempre válida (R261) |
| Submissão inválida | Marca tudo tocado e **não** chama o `onValid` (R265) |
| `reset()` | Valores e tocados repostos; os erros recalculam-se sozinhos (R267) |
| Duas *issues* no mesmo campo | Fica a primeira (R268) |
| *Issue* sem caminho | 🔴 **engolida; a forma submete** (F130) |
| Caminho numérico | 🔴 **erro sob a chave `"0"`, que nenhum campo mostra** (F131) |

## Dependências

**`@dxjs/core`** (signal, computed, `untrack`). Nada mais: nem zod, nem `@dxjs/openapi`. 🟢

## Decisões de Design Identificadas

| Decisão | Evidência | Conf. |
|---|---|---|
| Validação como **função**, não esquema | `index.ts:11-12` | 🟢 |
| Tudo derivado de um sinal de valores | `index.ts:51-59` | 🟢 |
| `dirty` por identidade, não por igualdade profunda | `index.ts:58` | 🟢 |
| Tocado só cresce | `index.ts:64-66` | 🟢 |
| Marcar tudo tocado **antes** de decidir | `index.ts:84-85` | 🟢 |
| Decisão `untrack`ada | `index.ts:86` | 🟢 |
| Zod por *duck typing*, com campo fantasma | `index.ts:97-119` | 🟢 |

## Estado Interno

| Campo | Evolução |
|---|---|
| `values` | Cópia rasa do `initial`; `setValue` substitui o objecto |
| `touchedMap` | Só cresce; escrita idempotente |
| `initial` | 🟡 **guardado por referência**, e é a base do `dirty` e do `reset` (F133) |

## Observabilidade

Nenhuma própria. 🟢

## Riscos e Lacunas

- 🔴 **F130 — Um erro de nível de esquema (um `refine` sem caminho) é engolido e a forma
  declara-se válida — e submete.** O adaptador salta a *issue* quando `issue.path[0]` é
  `undefined`, e o `isValid` conta as chaves de `errors`. **Medido:** com uma *issue*
  `{path: [], message: "as palavras-passe não coincidem"}`, `errors` fica `{}`, `isValid` é
  `true` e o `handleSubmit` **chamou** o `onValid` com `{p1:"a", p2:"b"}`. A validação entre
  campos — palavras-passe iguais, data fim depois da data início, «pelo menos um contacto» — é
  o **motivo principal** para usar um `refine` de zod, e é exactamente a que desaparece. Pior
  do que não validar: a aplicação recebe o `onValid` e **acredita que o esquema aprovou**.
- 🔴 **F131 — Um caminho numérico produz um erro que bloqueia a submissão e que nenhum campo
  mostra.** `issue.path[0]` pode ser um índice de array. **Medido:** com
  `{path: [0, "nome"], …}`, `errors` fica `{"0": "linha 0 inválida"}`, `isValid` é `false` e
  `error("linhas")()` é `undefined`. A forma fica **permanentemente inválida sem mostrar
  nada**: o utilizador carrega em submeter e não acontece coisa nenhuma, sem uma única mensagem
  no ecrã. É o pior desfecho de UX possível, e vem de uma linha que trata `path[0]` como se
  fosse sempre o nome de um campo de topo.
- 🟡 **F132 — Um campo ausente do `initial` nunca fica sujo nem tocado.** As duas rotas
  percorrem `Object.keys(initial)`. **Medido:** `createForm({initial: {a: ""}})` seguido de
  `setValue("b", "qualquer coisa")` ⇒ `values` tem o `b`, mas `dirty` continua `false`; e
  depois de um `handleSubmit`, `touched("a")` é `true` e `touched("b")` é `false`, logo um erro
  no `b` **nunca é mostrado** por uma UI que respeite o `touched`. Não é preciso nenhum *cast*
  para lá chegar: basta um campo **opcional** no tipo que não venha nos valores iniciais —
  `{a: string; b?: string}` com `initial: {a: ""}`.
- 🟡 **F133 — O objecto `initial` é guardado por referência, não copiado.** A cópia rasa é
  feita para o sinal (`{...initial}`), mas a **base de comparação** e a base do `reset` são o
  objecto do chamador. **Medido:** mutar `inicial.nome` depois de criar a forma põe `dirty` a
  `true` **sem qualquer edição**, e o `reset()` restaura o valor **mutado**. Um `defaults` de
  módulo ou um `props.initial` que o pai actualiza faz a forma mentir sobre o seu próprio
  estado. Uma cópia no construtor fecha as duas metades.
- 🟡 **F134 — Não há estado de submissão.** O `handleSubmit` é síncrono, não espera pelo
  `onValid`, não tem `isSubmitting` nem bloqueia uma segunda submissão. O botão não tem como
  ficar desactivado enquanto o pedido corre, e dois cliques rápidos enviam dois pedidos. É a
  diferença mais visível face ao `react-hook-form` a que o cabeçalho se compara.
- 🟡 **F135 — A validação corre a cada tecla, sem modos.** Não há `validateOn: "blur"` /
  `"submit"`, nem atraso. Com um validador barato é um não-problema e dá a actualização
  cirúrgica que o pacote vende; com um `safeParse` de um esquema grande, é **um `safeParse` por
  carácter escrito** — e o `touched` existe só para a UI **esconder** o resultado, não para
  evitar o trabalho.
