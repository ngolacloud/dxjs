// E8 (ADR 0023): a zod issue keeps its whole path as the error key, a field reads
// the first error under its name, and an issue that names no field becomes the
// form's own error, which blocks the submit (F130, F131).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createForm, zodValidate, FORM_ERROR, type ZodLike } from "../src/index.ts";

type Issue = { path: Array<string | number>; message: string };

/** A zod-like schema that reports `issues(values)` (no zod dependency). */
function schemaOf<V>(issues: (v: V) => Issue[]): ZodLike<V> {
  return {
    safeParse(v: unknown) {
      const list = issues(v as V);
      return list.length ? { success: false, error: { issues: list } } : { success: true };
    },
  };
}

interface Encomenda extends Record<string, unknown> {
  cliente: string;
  linhas: Array<{ nome: string; qtd: number }>;
}

test("a nested issue keeps its whole path as the key, and the field reads it by prefix", () => {
  const schema = schemaOf<Encomenda>((v) =>
    v.linhas.flatMap((l, i): Issue[] => (l.nome ? [] : [{ path: ["linhas", i, "nome"], message: `linha ${i}: falta o nome` }])),
  );
  createRoot(() => {
    const f = createForm<Encomenda>({
      initial: { cliente: "Ana", linhas: [{ nome: "a", qtd: 1 }, { nome: "", qtd: 2 }, { nome: "", qtd: 3 }] },
      validate: zodValidate(schema),
    });
    // Every line keeps its own message: nothing collapses onto "linhas".
    assert.deepEqual(f.errors(), { "linhas.1.nome": "linha 1: falta o nome", "linhas.2.nome": "linha 2: falta o nome" });
    assert.equal(f.error("linhas")(), "linha 1: falta o nome", "the field shows the first error under it");
    assert.equal(f.error("linhas.2.nome")(), "linha 2: falta o nome", "and each path can be read on its own");
    assert.equal(f.error("cliente")(), undefined, "a sibling field is untouched");
    assert.equal(f.isValid(), false);
  });
});

test("the prefix stops at a path segment: `linhas` does not read `linhasExtra`", () => {
  interface V extends Record<string, unknown> { linhas: string; linhasExtra: string }
  const schema = schemaOf<V>(() => [{ path: ["linhasExtra"], message: "extra" }]);
  createRoot(() => {
    const f = createForm<V>({ initial: { linhas: "", linhasExtra: "" }, validate: zodValidate(schema) });
    assert.equal(f.error("linhas")(), undefined);
    assert.equal(f.error("linhasExtra")(), "extra");
  });
});

test("a field's own error wins over a nested one", () => {
  const schema = schemaOf<Encomenda>(() => [
    { path: ["linhas", 0, "nome"], message: "nome" },
    { path: ["linhas"], message: "pelo menos duas linhas" },
  ]);
  createRoot(() => {
    const f = createForm<Encomenda>({ initial: { cliente: "", linhas: [] }, validate: zodValidate(schema) });
    assert.equal(f.error("linhas")(), "pelo menos duas linhas");
  });
});

test("the first issue per path wins", () => {
  const schema = schemaOf<Encomenda>(() => [
    { path: ["cliente"], message: "primeira" },
    { path: ["cliente"], message: "segunda" },
  ]);
  createRoot(() => {
    const f = createForm<Encomenda>({ initial: { cliente: "", linhas: [] }, validate: zodValidate(schema) });
    assert.equal(f.error("cliente")(), "primeira");
  });
});

interface Senha extends Record<string, unknown> {
  p1: string;
  p2: string;
}

test("F130: an issue with an empty path is the form's error, and it blocks the submit", () => {
  const schema = schemaOf<Senha>((v) => (v.p1 === v.p2 ? [] : [{ path: [], message: "as palavras-passe não coincidem" }]));
  createRoot(() => {
    const f = createForm<Senha>({ initial: { p1: "a", p2: "b" }, validate: zodValidate(schema) });
    assert.equal(f.formError(), "as palavras-passe não coincidem");
    assert.equal(f.errors()[FORM_ERROR], "as palavras-passe não coincidem");
    assert.equal(f.isValid(), false);
    let sent: Senha | undefined;
    f.handleSubmit((v) => (sent = v))();
    assert.equal(sent, undefined, "data the schema rejected must not reach onValid");
    assert.equal(f.error("p1")(), undefined, "the form's error belongs to no field");

    f.setValue("p2", "a");
    assert.equal(f.formError(), undefined);
    assert.equal(f.isValid(), true);
    f.handleSubmit((v) => (sent = v))();
    assert.deepEqual(sent, { p1: "a", p2: "a" });
  });
});

test("F131: a path that starts at an index names no field, so the form shows it", () => {
  const schema = schemaOf<Encomenda>(() => [{ path: [0, "nome"], message: "linha 0 inválida" }]);
  createRoot(() => {
    const f = createForm<Encomenda>({ initial: { cliente: "", linhas: [] }, validate: zodValidate(schema) });
    assert.equal(f.formError(), "linha 0 inválida", "blocked AND visible: never a silent dead form");
    assert.equal(f.isValid(), false);
    assert.equal(f.errors()["0"], undefined, "no key that no field reads");
  });
});

test("a plain validator can set the form's error with FORM_ERROR", () => {
  createRoot(() => {
    const f = createForm<Senha>({
      initial: { p1: "", p2: "" },
      validate: (v) => (v.p1 || v.p2 ? {} : { [FORM_ERROR]: "preencha um dos campos" }),
    });
    assert.equal(f.formError(), "preencha um dos campos");
    assert.equal(f.isValid(), false);
    f.setValue("p1", "x");
    assert.equal(f.formError(), undefined);
  });
});

test("the prefix lookup skips a path a plain validator left undefined", () => {
  createRoot(() => {
    const f = createForm<Encomenda>({
      initial: { cliente: "", linhas: [] },
      validate: () => ({ "linhas.0.nome": undefined, "linhas.1.nome": "linha 1: falta o nome" }),
    });
    assert.equal(f.error("linhas")(), "linha 1: falta o nome");
  });
});
