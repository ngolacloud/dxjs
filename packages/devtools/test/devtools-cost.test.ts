// DV-01 / Reversa F106: every graph event copied the whole node map, so the
// inspector was quadratic (8000 nodes: 273x slower than without it). The cost is
// proven by counting the copies, not by the clock: `Map.prototype.values` is
// spied while the graph churns.
import { test } from "node:test";
import assert from "node:assert/strict";
import { signal, computed, effect, withoutInspector } from "@dxjs/core";
import { createDevtools } from "../src/index.ts";

function countCopies<T>(fn: () => T): { result: T; copies: number } {
  const original = Map.prototype.values;
  let copies = 0;
  Map.prototype.values = function (this: Map<unknown, unknown>) {
    copies++;
    return original.call(this);
  } as typeof original;
  try {
    return { result: fn(), copies };
  } finally {
    Map.prototype.values = original;
  }
}

test("F106: graph events copy nothing while nobody reads the snapshot", () => {
  const dev = createDevtools();
  try {
    const { copies } = countCopies(() => {
      for (let i = 0; i < 1000; i++) signal(i, { name: `s${i}` }).set(i + 1);
    });
    assert.ok(copies <= 1, `1000 signals and 1000 writes made ${copies} copies of the node map`);
    assert.equal(dev.nodes().length, 1000);
  } finally {
    dev.stop();
  }
});

test("a read right after an event sees it; two reads with no event between share one copy", () => {
  const dev = createDevtools();
  try {
    const n = signal(1, { name: "n" });
    const first = dev.nodes();
    assert.equal(first.find((x) => x.name === "n")!.value, 1);
    n.set(2);
    const after = dev.nodes();
    assert.equal(after.find((x) => x.name === "n")!.value, 2, "the read is current");
    const { result: again, copies } = countCopies(() => dev.nodes());
    assert.equal(again, after, "no event, no new copy");
    assert.equal(copies, 0);
    signal(0, { name: "m" });
    assert.notEqual(dev.nodes(), after, "a new node makes a new snapshot");
    assert.equal(dev.nodes().length, 2);
  } finally {
    dev.stop();
  }
});

test("a subscriber still re-runs on each event, and sees it", () => {
  const dev = createDevtools();
  try {
    const seen: number[] = [];
    const stop = withoutInspector(() => effect(() => void seen.push(dev.nodes().length)));
    signal(0, { name: "a" });
    computed(() => 1, { name: "b" });
    // A new signal reports its creation and its first value: two events.
    assert.deepEqual([...new Set(seen)], [0, 1, 2], "each event re-runs it, synchronously, with the current count");
    stop();
  } finally {
    dev.stop();
  }
});

test("clear empties the snapshot at once", () => {
  const dev = createDevtools();
  try {
    signal(0, { name: "a" });
    dev.nodes();
    dev.clear();
    assert.deepEqual(dev.nodes(), []);
    assert.deepEqual(dev.live(), []);
  } finally {
    dev.stop();
  }
});
