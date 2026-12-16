// The initial LIST and the watch get the same guard (Gate zero S-06; findings
// F124, F125, F126). They come from the same API server: a truncated LIST or a
// half-deserialised object must not crash the screen on one path when the other
// path tolerates it. Red before the fix: F124 threw from inside `list()` — during
// rendering, far from the event — and F125 threw from `reset()`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createResourceStore, type K8sObject, type WatchEvent } from "../src/index.ts";

const pod = (name: string, uid: string, rv?: string): K8sObject => ({
  kind: "Pod",
  metadata: { name, uid, resourceVersion: rv },
});

test("F124: an event with a uid but no name is skipped, and list() still reads", () => {
  const store = createResourceStore();
  store.apply([
    { type: "ADDED", object: pod("ok", "u1", "1") },
    { type: "ADDED", object: { metadata: { uid: "u2" } } },
    { type: "ADDED", object: { metadata: { uid: "u3" } } },
    { type: "MODIFIED", object: { metadata: { uid: "u4", name: 42 } } },
  ] as unknown as WatchEvent[]);
  assert.deepEqual(
    store.list().map((o) => o.metadata.name),
    ["ok"],
  );
  assert.equal(store.invalid(), 3, "the skipped objects are counted, not hidden");
});

test("F125: reset() skips what it cannot hold instead of throwing", () => {
  const store = createResourceStore();
  const items = [{}, null, { metadata: { uid: "x" } }, { metadata: { name: "y" } }, pod("b", "u2"), pod("a", "u1")];
  assert.doesNotThrow(() => store.reset(items as unknown as K8sObject[], "7"));
  assert.deepEqual(
    store.list().map((o) => o.metadata.name),
    ["a", "b"],
  );
  assert.equal(store.invalid(), 4);
  assert.equal(store.resourceVersion(), "7");
});

test("F125: reset() of something that is not a list keeps the store usable", () => {
  const store = createResourceStore();
  assert.doesNotThrow(() => store.reset(undefined as unknown as K8sObject[], "3"));
  assert.deepEqual(store.list(), []);
  assert.equal(store.resourceVersion(), "3");
});

test("F126: reset() without a resourceVersion keeps the resume cursor", () => {
  const store = createResourceStore();
  store.apply({ type: "ADDED", object: pod("a", "u1", "1") });
  assert.equal(store.resourceVersion(), "1");
  store.reset([pod("a", "u1")]);
  assert.equal(store.resourceVersion(), "1", "an omitted cursor does not erase the one we had");
  store.reset([pod("a", "u1")], "9");
  assert.equal(store.resourceVersion(), "9");
});

test("a DELETED event needs only the uid", () => {
  const store = createResourceStore();
  store.reset([pod("a", "u1"), pod("b", "u2")], "1");
  store.apply({ type: "DELETED", object: { metadata: { uid: "u1" } } } as unknown as WatchEvent);
  assert.deepEqual(
    store.list().map((o) => o.metadata.name),
    ["b"],
  );
  assert.equal(store.invalid(), 0);
});

test("clear() resets the invalid count with everything else", () => {
  const store = createResourceStore();
  store.reset([{}] as unknown as K8sObject[]);
  assert.equal(store.invalid(), 1);
  store.clear();
  assert.equal(store.invalid(), 0);
});
