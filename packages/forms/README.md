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

## Checks that need the server, and the submit

`asyncValidate` answers what a pure function cannot, such as "is this name
taken?". It runs only once `validate` passes, `asyncDebounce` ms after the last
edit (300 by default) and once for the initial values.

```ts
const f = createForm({
  initial: { name: "" },
  validate: (v) => (v.name ? {} : { name: "obrigatório" }),
  asyncValidate: async (v, { signal }) =>
    (await fetch(`/api/names/${encodeURIComponent(v.name)}`, { signal })).ok ? { name: "já existe" } : {},
});
html`<input @input=${f.field("name").onInput} />
     ${() => (f.validating() ? "a verificar…" : f.error("name")())}
     <button disabled=${() => f.isSubmitting()}>Criar</button>`;
```

- **The newest values win.** An edit aborts the call in flight, through its
  `signal`, and drops its answer. An answer about older values never shows on
  newer ones.
- **`validating()`** is true from the edit until the answer comes. `isValid()` is
  false meanwhile, because validity is not known yet.
- **A rejection is the form's error.** It is read with `formError()`, and it
  keeps the form invalid.
- **`handleSubmit` does not wait for the debounce.** It runs a pending check at
  once and waits for it. If the values change while it waits, it checks the new
  ones and submits those.
- **No double submit.** When `onValid` returns a promise, `isSubmitting()` stays
  true until it settles. A submit started in the meantime is ignored.
- **The handler returns that promise.** It rejects when `onValid` rejects, so a
  failed save is yours to catch.
- **Disposing the owner of the form** aborts the check in flight and drops the
  pending one.

## The server's answer, and the first error

The server has the last word: a name taken since the check, a stock that ran
out, an order changed by someone else. `setErrors` puts its answer on the form,
under the same dotted paths as the client's errors.

```ts
const save = f.handleSubmit(
  async (values) => {
    const res = await fetch("/api/encomendas", { method: "POST", body: JSON.stringify(values) });
    if (!res.ok) f.setErrors(problemErrors(await res.json()));
  },
  (first) => first && form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(),
);
```

- **An edit clears that field's server errors**, nested ones included
  (`linhas` clears `linhas.0.qtd`), and the form's own error. Other fields keep
  theirs until they change. `reset` clears all.
- **On the same path, the client's own rules win.** A server error only shows
  where the client has nothing to say.
- **`problemErrors(problem)`** reads an RFC 9457 problem document. Field errors
  are an extension, not part of the RFC, so it reads the shapes of the RFCs' own
  examples:
  - `errors: [{ detail, pointer }]`, from RFC 9457 §3. The `pointer` is a JSON
    Pointer, so `#/linhas/0/qtd` becomes `linhas.0.qtd`;
  - `"invalid-params": [{ name, reason }]`, from RFC 7807 §3.

  The first message per path wins. A pointer to the whole body (`#`) is the
  form's error. With no field error at all, `detail`, else `title`, becomes the
  form's error, so a failed save is never silent.
- **`firstError()`** gives the path to focus. Fields come in the order of
  `initial`, with a nested path under its field. Then come paths the form does
  not have, then `FORM_ERROR`. `handleSubmit(onValid, onInvalid)` passes it to
  `onInvalid` when the submit is blocked. `@dxjs/forms` does not touch the DOM,
  so focusing the field is yours.

## Nested values and lists of rows

`value`, `setValue` and `field` take a dotted path as well as a key. The path is
typed: a misspelt step, a row index that is not a number, or a value of the
wrong type is a compile error.

```ts
interface Encomenda {
  cliente: { nome: string; nif: string };
  linhas: Array<{ nome: string; qtd: number }>;
}
const f = createForm<Encomenda>({ initial: { cliente: { nome: "", nif: "" }, linhas: [] } });

f.setValue("cliente.nif", "5417");             // copies only cliente
html`<input @input=${f.field("cliente.nif").onInput} />`;

const linhas = f.array("linhas");
linhas.append({ nome: "disco", qtd: 1 });
// Keyed by the row's key: a row's DOM moves with it. Its index can change, so
// the row looks it up when it needs it, rather than keeping the one it had.
html`${list(() => linhas.keys(), (k) => k, (k) => {
  const at = () => linhas.keys().indexOf(k);
  return html`<input @input=${(e: Event) => f.setValue(`linhas.${at()}.qtd`, Number((e.target as HTMLInputElement).value))} />
              <button @click=${() => linhas.remove(at())}>×</button>`;
})}`;
```

- **`setValue` by path** copies the objects and arrays it walks, and keeps the
  identity of the rest. A missing step is created: an array for a numeric key,
  an object otherwise. A top-level key that has a dot in its name is still read
  as one key, as before.
- **`array(path)`** gives `items()`, `keys()`, `append`, `insert`, `remove` and
  `move`. Each row keeps its key through `insert`, `remove` and `move`, so a
  `list()` keyed by it moves the row's DOM instead of re-creating it. An array
  replaced from outside with another length is new rows, with new keys. An
  index out of range changes nothing.
- **Errors follow the rows.** A validator runs on the new values, so a removed
  row takes its error away, and the next row's error moves up with it. A server
  error is keyed by index, and would then point at the wrong row. So editing a
  path also clears the server errors under it and above it.

