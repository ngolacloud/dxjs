// FM-01: nested values by path, and dynamic arrays whose rows keep their key.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createForm, type FieldErrors } from "../src/index.ts";

interface Linha {
  nome: string;
  qtd: number;
}
interface Order extends Record<string, unknown> {
  cliente: { nome: string; nif: string };
  linhas: Linha[];
}
const initial = (): Order => ({
  cliente: { nome: "Kianda", nif: "500" },
  linhas: [
    { nome: "disco", qtd: 1 },
    { nome: "rede", qtd: 2 },
  ],
});
const qtdPositive = (v: Order): FieldErrors<Order> => {
  const e: Record<string, string> = {};
  v.linhas.forEach((l, i) => {
    if (l.qtd <= 0) e[`linhas.${i}.qtd`] = "tem de ser positiva";
  });
  return e;
};

test("setValue by path replaces only the branch it walks", () => {
  createRoot(() => {
    const start = initial();
    const f = createForm<Order>({ initial: start });
    f.setValue("linhas.1.qtd", 5);
    const v = f.values();
    assert.equal(v.linhas[1]!.qtd, 5);
    assert.equal(f.value("linhas.1.qtd")(), 5);
    assert.equal(v.cliente, start.cliente, "the untouched branch keeps its identity");
    assert.equal(v.linhas[0], start.linhas[0], "so does the untouched row");
    assert.notEqual(v.linhas, start.linhas, "the walked array is new");
    assert.equal(start.linhas[1]!.qtd, 2, "the initial values are never mutated");
    assert.equal(f.dirty(), true);
  });
});

test("a path through something missing creates it: an array for a numeric key", () => {
  createRoot(() => {
    const f = createForm<{ extra?: { tags?: string[] } } & Record<string, unknown>>({ initial: {} });
    f.setValue("extra.tags.0", "urgente");
    assert.deepEqual(f.values(), { extra: { tags: ["urgente"] } });
    assert.ok(Array.isArray(f.values().extra!.tags));
  });
});

test("field(path) binds a nested input", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial: initial() });
    const nif = f.field("cliente.nif");
    nif.onInput({ target: { value: "5417" } });
    assert.equal(nif.value(), "5417");
    assert.equal(f.values().cliente.nome, "Kianda");
  });
});

test("array(): append, insert, remove and move change the rows; each row keeps its key", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial: initial() });
    const linhas = f.array("linhas");
    const [kDisco, kRede] = linhas.keys();
    assert.notEqual(kDisco, kRede);

    linhas.append({ nome: "rack", qtd: 1 });
    linhas.insert(0, { nome: "cabo", qtd: 4 });
    assert.deepEqual(linhas.items().map((l) => l.nome), ["cabo", "disco", "rede", "rack"]);
    const [kCabo, , , kRack] = linhas.keys();
    assert.deepEqual(linhas.keys().slice(1, 3), [kDisco, kRede], "existing rows keep their keys");
    assert.equal(new Set(linhas.keys()).size, 4, "new rows get new keys");

    linhas.move(3, 1);
    assert.deepEqual(linhas.items().map((l) => l.nome), ["cabo", "rack", "disco", "rede"]);
    assert.deepEqual(linhas.keys(), [kCabo, kRack, kDisco, kRede], "a moved row takes its key along");

    linhas.remove(2);
    assert.deepEqual(linhas.items().map((l) => l.nome), ["cabo", "rack", "rede"]);
    assert.deepEqual(linhas.keys(), [kCabo, kRack, kRede]);
    assert.deepEqual(f.values().linhas.map((l) => l.nome), ["cabo", "rack", "rede"], "the form's values follow");
    linhas.append({ nome: "a", qtd: 1 });
    linhas.append({ nome: "b", qtd: 1 });
    assert.equal(new Set(linhas.keys()).size, 5, "every appended row has its own key");
  });
});

test("errors follow the rows: a removed row takes its error away, the next one moves up", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial: initial(), validate: qtdPositive });
    const linhas = f.array("linhas");
    f.setValue("linhas.0.qtd", 0);
    linhas.append({ nome: "rack", qtd: -1 });
    assert.equal(f.error("linhas.0.qtd")(), "tem de ser positiva");
    assert.equal(f.error("linhas.2.qtd")(), "tem de ser positiva");
    linhas.remove(0);
    assert.equal(f.error("linhas.0.qtd")(), undefined);
    assert.equal(f.error("linhas.1.qtd")(), "tem de ser positiva", "the rack row is now at 1");
  });
});

test("a server error under the array goes when its rows change", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial: initial() });
    f.setErrors({ "linhas.1.qtd": "sem stock", "cliente.nif": "inválido" });
    f.array("linhas").remove(0);
    assert.equal(f.error("linhas")(), undefined, "an index-keyed server error would now point at the wrong row");
    assert.equal(f.error("cliente.nif")(), "inválido");
    f.setValue("cliente.nif", "5417");
    assert.equal(f.error("cliente")(), undefined, "editing a nested field clears its server error");
    f.setErrors({ linhas: "pelo menos duas linhas", cliente: "bloqueado" });
    f.setValue("linhas.0.qtd", 3);
    assert.equal(f.error("linhas")(), undefined, "editing a row answers an error on the whole array");
    assert.equal(f.error("cliente")(), "bloqueado");
  });
});

test("rows replaced from outside get fresh keys; reset brings the initial rows back", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial: initial() });
    const linhas = f.array("linhas");
    const before = linhas.keys();
    f.setValue("linhas", [{ nome: "só", qtd: 1 }]);
    assert.equal(linhas.keys().length, 1);
    assert.ok(!before.includes(linhas.keys()[0]!), "a replaced array is new rows");
    linhas.append({ nome: "mais", qtd: 1 });
    f.reset();
    assert.deepEqual(linhas.items().map((l) => l.nome), ["disco", "rede"]);
    assert.equal(linhas.keys().length, 2);
  });
});

test("move and remove out of range change nothing", () => {
  createRoot(() => {
    const f = createForm<Order>({ initial: initial() });
    const linhas = f.array("linhas");
    const keys = linhas.keys();
    const values = f.values();
    linhas.remove(5);
    linhas.move(0, 9);
    linhas.move(-1, 0);
    assert.equal(f.values(), values);
    assert.deepEqual(linhas.keys(), keys);
  });
});

test("a top-level key with a dot in its name stays a top-level key, as before", () => {
  createRoot(() => {
    const f = createForm<{ "a.b": string } & Record<string, unknown>>({ initial: { "a.b": "x" } });
    f.setValue("a.b" as never, "y" as never);
    assert.deepEqual(f.values(), { "a.b": "y" });
    assert.equal((f.value as (n: string) => () => unknown)("a.b")(), "y");
  });
});
