// Regression (Gate zero, N1), at the view level: a component built AFTER the
// initial render — a row the list gains later, a branch shown later — injects the
// value provided around the tree, not the default. This is the documented pattern
// (`provide(Ctx, v, () => mount(App, host))`) that used to hand late rows the
// default tenant without any error.
import { body } from "./setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal, createContext, provide, inject } from "@dxjs/core";
import { html, list, render } from "../src/index.ts";

const Tenant = createContext("DEFAULT");

test("a list row added after the first render injects the provided value", () => {
  const host = body();
  const items = signal([1]);
  const Row = (n: number) => {
    const t = inject(Tenant); // read at the top, as the docs say
    return html`<li data-n=${n}>${n}:${t}</li>`;
  };
  const dispose = provide(Tenant, "luanda", () => render(html`<ul>${list(() => items(), (n) => n, Row)}</ul>`, host));
  items.set([1, 2, 3]);
  const rows = [...host.querySelectorAll("li")].map((li) => li.textContent);
  assert.deepEqual(rows, ["1:luanda", "2:luanda", "3:luanda"]);
  dispose();
});

test("a branch shown after the first render injects the provided value", () => {
  const host = body();
  const show = signal(false);
  const Badge = () => html`<b>${inject(Tenant)}</b>`;
  const dispose = provide(Tenant, "windhoek", () =>
    render(html`<p>${() => (show() ? Badge() : "-")}</p>`, host),
  );
  assert.equal(host.textContent, "-");
  show.set(true);
  assert.equal(host.querySelector("b")?.textContent, "windhoek");
  dispose();
});

test("two trees side by side keep their own value through later updates", () => {
  const a = body();
  const b = body();
  const items = signal(["x"]);
  const Row = (k: string) => html`<i>${k}:${inject(Tenant)}</i>`;
  const view = () => html`${list(() => items(), (k) => k, Row)}`;
  const da = provide(Tenant, "luanda", () => render(view(), a));
  const db = provide(Tenant, "windhoek", () => render(view(), b));
  items.set(["x", "y"]);
  assert.deepEqual([...a.querySelectorAll("i")].map((i) => i.textContent), ["x:luanda", "y:luanda"]);
  assert.deepEqual([...b.querySelectorAll("i")].map((i) => i.textContent), ["x:windhoek", "y:windhoek"]);
  da();
  db();
});
