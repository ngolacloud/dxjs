# @dxjs/forms

Signal-reactive forms for dxjs — the dxjs answer to react-hook-form. Field values
live in a signal; `errors`, `isValid` and `dirty` are computeds derived from them.
Validate with a plain function, or adapt a **zod** schema via `zodValidate` (duck-
typed — no dependency on zod). Built on `@dxjs/core`.

```ts
import { createForm, zodValidate } from "@dxjs/forms";

const f = createForm({
  initial: { email: "", password: "" },
  validate: zodValidate(LoginSchema), // or (values) => ({ field: "message" })
});

const submit = f.handleSubmit((values) => save(values)); // runs only when valid

// bind a field:
html`<input @input=${f.field("email").onInput} @blur=${f.field("email").onBlur} />
     ${() => f.touched("email")() && f.error("email")()}`;
```

- `f.values()` · `f.value(name)` · `f.setValue(name, v)` · `f.dirty()` · `f.isValid()`
- `f.field(name)` → `{ value, onInput, onBlur }`
- `f.handleSubmit(onValid)` marks all fields touched, validates, then calls `onValid`.
- `f.reset()` restores the initial values and clears touched.

## Error paths and the form's own error

`zodValidate` keys every issue by its whole path, joined by dots, as Formik does.
`["linhas", 0, "nome"]` becomes `"linhas.0.nome"`, so each line of a list keeps
its own message. The first issue per path wins.

- `f.error("linhas")()` returns the field's own error. If there is none, it
  returns the first error nested under it, in issue order (zod's `flattenError`
  groups the same way).
- `f.error("linhas.0.nome")()` reads that one path. The prefix stops at a dot, so
  `linhas` never reads `linhasExtra`.
- An issue that names no field is **the form's error**, read with
  `f.formError()`. That covers a schema-level `refine`, whose path is empty, and a
  path that starts at an index. Like zod's `formErrors` and React Hook Form's
  `root`, it keeps `isValid` false, so `handleSubmit` does not run. A plain
  validator sets it with `{ [FORM_ERROR]: "…" }`.

```ts
const Senha = z.object({ p1: z.string(), p2: z.string() })
  .refine((v) => v.p1 === v.p2, { message: "as palavras-passe não coincidem" });
const f = createForm({ initial: { p1: "", p2: "" }, validate: zodValidate(Senha) });
html`<p role="alert">${() => f.formError()}</p>`;
```

See [ADR 0023](../../docs/adr/0023-forms-error-paths-and-form-error.md).
