// FM-03: the server's answer reaches the fields (nested paths, ADR 0023), and the
// first error is known so the app can focus it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createForm, problemErrors, FORM_ERROR } from "../src/index.ts";

interface Order extends Record<string, unknown> {
  cliente: string;
  linhas: Array<{ nome: string; qtd: number }>;
  nota: string;
}
const initial: Order = { cliente: "Kianda", linhas: [{ nome: "disco", qtd: 1 }], nota: "" };

test("setErrors shows the server's errors on their fields and blocks the form", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial });
    assert.equal(f.isValid(), true);
    f.setErrors({ cliente: "já tem uma encomenda aberta", "linhas.0.qtd": "sem stock" });
    assert.equal(f.error("cliente")(), "já tem uma encomenda aberta");
    assert.equal(f.error("linhas")(), "sem stock", "a nested server error reaches its parent field");
    assert.equal(f.error("linhas.0.qtd")(), "sem stock");
    assert.equal(f.isValid(), false);
  });
});

test("editing a field clears its server errors, nested ones included, and only those", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial });
    f.setErrors({ cliente: "já existe", "linhas.0.qtd": "sem stock", linhasExtra: "outro campo" });
    f.setValue("linhas", [{ nome: "disco", qtd: 2 }]);
    assert.equal(f.error("linhas.0.qtd")(), undefined);
    assert.equal(f.error("cliente")(), "já existe", "the other field keeps its server error");
    assert.equal(f.errors()["linhasExtra"], "outro campo", "the prefix stops at a dot");
    f.setValue("cliente", "Welwitschia");
    assert.equal(f.error("cliente")(), undefined);
  });
});

test("the server's form error clears on any edit; reset clears everything", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial });
    f.setErrors({ [FORM_ERROR]: "a encomenda mudou entretanto", cliente: "x" });
    assert.equal(f.formError(), "a encomenda mudou entretanto");
    f.setValue("nota", "urgente");
    assert.equal(f.formError(), undefined, "an edit answers the form error");
    assert.equal(f.error("cliente")(), "x");
    f.reset();
    assert.equal(f.error("cliente")(), undefined);
    assert.equal(f.isValid(), true);
  });
});

test("the client's own rules win on the same path", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial, validate: (v) => (v.nota.length > 3 ? { nota: "demasiado longa" } : {}) });
    f.setValue("nota", "muito");
    f.setErrors({ nota: "palavra proibida" });
    assert.equal(f.error("nota")(), "demasiado longa");
  });
});

test("setErrors from inside onValid: the failed save shows on the form", async () => {
  let f!: ReturnType<typeof createForm<Order>>;
  createRoot(() => {
    f = createForm<Order>({ initial });
  });
  await f.handleSubmit(async () => {
    await Promise.resolve();
    f.setErrors({ "linhas.0.nome": "produto descontinuado" });
  })();
  assert.equal(f.error("linhas")(), "produto descontinuado");
  assert.equal(f.isSubmitting(), false);
  let runs = 0;
  await f.handleSubmit(() => void runs++)();
  assert.equal(runs, 0, "a submit with the server's errors still on it is blocked");
});

test("firstError follows the order of the fields, nested paths under their field, the form's error last", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial });
    assert.equal(f.firstError(), undefined);
    f.setErrors({ [FORM_ERROR]: "geral", nota: "n", "linhas.0.qtd": "q" });
    assert.equal(f.firstError(), "linhas.0.qtd", "linhas comes before nota in the form");
    f.setValue("linhas", [{ nome: "disco", qtd: 3 }]);
    assert.equal(f.firstError(), "nota");
    f.setValue("nota", "ok");
    f.setErrors({ [FORM_ERROR]: "geral", idade: "um caminho que o formulário não tem" });
    assert.equal(f.firstError(), "idade", "an unknown path comes after the fields, before the form's error");
    f.setErrors({ [FORM_ERROR]: "geral" });
    assert.equal(f.firstError(), FORM_ERROR);
  });
});

test("onInvalid gets the first error's path when the submit is blocked", async () => {
  let f!: ReturnType<typeof createForm<Order>>;
  createRoot(() => {
    f = createForm<Order>({ initial: { ...initial, cliente: "" }, validate: (v) => (v.cliente ? {} : { cliente: "obrigatório" }) });
  });
  const seen: Array<string | undefined> = [];
  let saved = 0;
  await f.handleSubmit(
    () => void saved++,
    (first) => void seen.push(first),
  )();
  assert.deepEqual([...seen], ["cliente"]); // a copy: deepEqual would narrow `seen`
  assert.equal(saved, 0);
  f.setValue("cliente", "Kianda");
  await f.handleSubmit(
    () => void saved++,
    (first) => void seen.push(first),
  )();
  assert.deepEqual(seen, ["cliente"], "not called when the submit goes through");
  assert.equal(saved, 1);
});

test("problemErrors reads RFC 9457 `errors[].pointer` (JSON Pointer) into dotted paths", () => {
  const errors = problemErrors<Order>({
    type: "https://example.net/validation-error",
    title: "Your request is not valid.",
    errors: [
      { detail: "must be a positive integer", pointer: "#/linhas/0/qtd" },
      { detail: "first wins", pointer: "#/linhas/0/qtd" },
      { detail: "escaped", pointer: "/a~1b/c~0d" },
      { detail: "~1 is decoded before ~0 (RFC 6901 §4)", pointer: "/x~01y" },
      { detail: "percent-encoded in the fragment form", pointer: "#/nome%20completo" },
      { detail: "about the whole body", pointer: "#" },
      { detail: "no pointer at all" },
    ],
  });
  assert.deepEqual(errors, {
    "linhas.0.qtd": "must be a positive integer",
    "a/b.c~d": "escaped",
    "x~1y": "~1 is decoded before ~0 (RFC 6901 §4)",
    "nome completo": "percent-encoded in the fragment form",
    [FORM_ERROR]: "about the whole body",
  });
});

test("problemErrors reads RFC 7807 `invalid-params[].name`, and falls back to detail or title", () => {
  assert.deepEqual(
    problemErrors({
      title: "Your request parameters didn't validate.",
      "invalid-params": [
        { name: "age", reason: "must be a positive integer" },
        { name: "color", reason: "must be 'green', 'red' or 'blue'" },
      ],
    }),
    { age: "must be a positive integer", color: "must be 'green', 'red' or 'blue'" },
  );
  assert.deepEqual(problemErrors({ title: "Conflito", detail: "a encomenda mudou" }), { [FORM_ERROR]: "a encomenda mudou" });
  assert.deepEqual(problemErrors({ title: "Conflito" }), { [FORM_ERROR]: "Conflito" });
  assert.deepEqual(problemErrors({ errors: "not a list", detail: "d" }), { [FORM_ERROR]: "d" });
  assert.deepEqual(problemErrors({ errors: [{ pointer: "#/x" }], title: "t" }), { [FORM_ERROR]: "t" }, "an entry with no message names nothing");
  assert.deepEqual(problemErrors(undefined), {});
});
