// U-03 / F1: the dataTable's debounced search left its timer pending after the
// table was torn down: it fired applyQuery into a disposed scope, and kept the
// rows reachable (and a Node process alive) for the debounce window. Observed
// through Node's own list of live timers, so no timer is mocked or spied on.
import { body, fire } from "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { html, render } from "@dxjs/dom";
import { signal } from "@dxjs/core";
import { dataTable } from "../src/index.ts";

const rows = [{ id: "a", name: "Acme" }];
const cols = [{ key: "name", label: "Company" }];
const timers = (): number => process.getActiveResourcesInfo().filter((r) => r === "Timeout").length;
const type = (host: Element, value: string): void => {
  const input = host.querySelector(".dx-tbl-search input") as HTMLInputElement;
  input.value = value;
  fire(input, "input");
};

test("unmounting the table clears its pending search timer", () => {
  const host = body();
  const dispose = render(dataTable({ columns: cols, rows, rowKey: (r) => r.id, debounce: 60_000 }), host);
  const before = timers();
  type(host, "Ac");
  assert.equal(timers(), before + 1, "typing armed the debounce timer");
  dispose();
  assert.equal(timers(), before, "the table is gone: so is its timer");
});

test("a table inside a conditional branch clears its timer when the branch goes", () => {
  const host = body();
  const shown = signal(true);
  const dispose = render(
    html`<div>${() => (shown() ? dataTable({ columns: cols, rows, rowKey: (r) => r.id, debounce: 60_000 }) : "")}</div>`,
    host,
  );
  const before = timers();
  type(host, "Ac");
  assert.equal(timers(), before + 1);
  shown.set(false);
  assert.equal(timers(), before, "the branch that held the table was torn down");
  dispose();
});
