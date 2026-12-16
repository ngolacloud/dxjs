# ADR 0023 — Forms: whole-path error keys and a form-level error

> **Status:** ACCEPTED — the owner's decision on question E8, 2026-12-16
> **Date:** 2026-12-16
> **Upstream context:** Reversa findings F130 and F131, questions A1 and E8.

---

## 1. Context

`zodValidate` turned each zod issue into an error keyed by `issue.path[0]`. Two
failures came out of that one line:

- **F130.** A schema-level `refine` gives an issue with an empty path. The adapter
  skipped it, so `errors` stayed `{}` and `isValid` was `true`. Measured: with
  `{ path: [], message: "as palavras-passe não coincidem" }`, `handleSubmit` called
  `onValid` with `{ p1: "a", p2: "b" }`. The data the schema rejected was submitted.
- **F131.** An issue whose path starts at an index gave the key `"0"`. No field
  reads that key, so the form stayed invalid and showed nothing. A nested path
  (`["linhas", 0, "nome"]`) collapsed onto `"linhas"`, so every line of a list
  fought over one message.

The question was whether to join the path (`linhas.0.nome`) or to keep the
top-level key.

## 2. What the documentation of comparable libraries says

Read on 2026-12-16:

- **Zod.** `flattenError` groups each issue under its **top-level** key in
  `fieldErrors`. It puts the issues with an **empty path** in `formErrors`, so they
  are not lost. `treeifyError` keeps the whole nested tree. The documented way to
  attach a cross-field `refine` to a field is `path: ["confirm"]`.
- **React Hook Form.** An error that belongs to no field goes under `root` or
  `root.<name>` (`setError("root.serverError", …)`). It does not persist across
  submits.
- **Formik.** Field names are whole paths: `friends[0].name` or `friends.0.name`.
  A field reads its error with `getIn(errors, name)`.

So the libraries agree on two points. Nested errors keep their whole path, and an
error with no field has a place of its own that blocks the submit.

## 3. Decision

1. **The key is the whole path, joined by dots:** `["linhas", 0, "nome"]` gives
   `"linhas.0.nome"`, as in Formik. Each line keeps its own message. The first
   issue per path wins, as before.
2. **`error(name)` reads by prefix.** It returns the field's own error if there is
   one. Otherwise it returns the first error under `name.`, in issue order. So
   `error("linhas")` shows `linhas.0.nome`, which is the grouping of zod's
   `flattenError`. A whole path, such as `error("linhas.0.nome")`, reads just that
   one error. The prefix stops at a dot, so `linhas` does not read `linhasExtra`.
3. **An issue that names no field is the form's error.** It goes under the key
   `FORM_ERROR` (`""`) and is read with `formError()`. Like zod's `formErrors` and
   React Hook Form's `root`, it keeps `isValid` false, so `handleSubmit` does not
   call `onValid`. That fixes F130.
   - An empty path is such an issue.
   - So is a path that starts at an index. Zod gives object keys as strings, so a
     leading number cannot name a field of a form. That fixes F131: the form is
     still blocked, but now it says why.
4. **A plain validator can set the form's error too:** `{ [FORM_ERROR]: "…" }`.

### Rejected options

- **Keeping the top-level key only.** This is the current behaviour, minus the
  swallowing. Lines of a list would still overwrite each other, and a field could
  never tell *which* line failed.
- **A nested `errors` tree, as zod's `treeifyError` gives.** The tree would make
  `errors()` a different shape from what a plain validator returns, and
  `isValid` would need a deep walk. Flat path keys keep both simple.

## 4. Consequences

- **Behaviour change of `errors()` for nested zod paths.** `errors().linhas` used
  to hold the first nested message. Now it is `undefined`, and the message sits
  under `errors()["linhas.0.nome"]`. To migrate, read `error("linhas")()`, the
  documented accessor, which still returns it. Under VERSIONING.md this is a
  change to a public export's output, so the owner decides how the release is
  versioned.
- **Forms that were "valid" with a failing schema-level `refine` are now
  invalid.** That is the fix, but an app that relied on the swallowed issue will
  stop submitting.
- **The types are wider, not narrower.** `FieldErrors<V>` gains a string index for
  paths. `Form` gains `formError`. `error()` accepts `` `${field}.${string}` ``.
- `@dxjs/forms` stays within its size budget.
- **Not in scope:**
  - Persisting a server error across submits (React Hook Form's `root.server`).
    That error is not the schema's, and the app owns it.
  - F132 (a field outside `initial`).
