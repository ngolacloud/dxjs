// FM-02 (async validation: debounced, cancellable, latest wins) and the
// double-submit half of FM-03. Timers are mocked, so the debounce is exact and
// no test waits on the clock; `settle()` lets the promises run.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { createRoot } from "@dxjs/core";
import { createForm, FORM_ERROR, type FieldErrors } from "../src/index.ts";

interface User extends Record<string, unknown> {
  name: string;
}

const settle = () => new Promise<void>((r) => setImmediate(r));
const needsName = (v: User): FieldErrors<User> => (v.name ? {} : { name: "obrigatório" });

/** An async validator whose calls the test answers by hand. */
function remote() {
  const calls: Array<{ values: User; signal: AbortSignal; answer: (e: FieldErrors<User>) => void; fail: (err: unknown) => void }> = [];
  const asyncValidate = (values: User, ctx: { signal: AbortSignal }) =>
    new Promise<FieldErrors<User>>((answer, fail) => calls.push({ values, signal: ctx.signal, answer, fail }));
  return { calls, asyncValidate };
}

function withTimers(fn: () => Promise<void>) {
  return async () => {
    mock.timers.enable({ apis: ["setTimeout"] });
    try {
      await fn();
    } finally {
      mock.timers.reset();
    }
  };
}

test(
  "debounced: a burst of edits makes one call, with the last values",
  withTimers(async () => {
    const r = remote();
    createRoot(() => {
      const f = createForm<User>({ initial: { name: "" }, validate: needsName, asyncValidate: r.asyncValidate, asyncDebounce: 100 });
      f.setValue("name", "a");
      mock.timers.tick(50);
      f.setValue("name", "an");
      mock.timers.tick(50);
      f.setValue("name", "ana");
      assert.equal(f.validating(), true, "pending from the first edit, not from the call");
      assert.equal(f.isValid(), false, "never valid while the check is pending");
      mock.timers.tick(99);
      assert.equal(r.calls.length, 0);
      mock.timers.tick(1);
    });
    await settle();
    assert.equal(r.calls.length, 1);
    assert.deepEqual(r.calls[0]!.values, { name: "ana" });
  }),
);

test(
  "the result lands: its errors show, validating ends, and a fix makes the form valid",
  withTimers(async () => {
    const r = remote();
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "" }, validate: needsName, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    f.setValue("name", "ana");
    mock.timers.tick(10);
    await settle();
    r.calls[0]!.answer({ name: "já existe" });
    await settle();
    assert.equal(f.validating(), false);
    assert.equal(f.error("name")(), "já existe");
    assert.equal(f.isValid(), false);

    f.setValue("name", "ana2");
    assert.equal(f.error("name")(), undefined, "an answer about the old value is not shown for the new one");
    mock.timers.tick(10);
    await settle();
    r.calls[1]!.answer({});
    await settle();
    assert.equal(f.isValid(), true);
  }),
);

test(
  "latest wins: an older answer that arrives last is dropped and its call aborted",
  withTimers(async () => {
    const r = remote();
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "" }, validate: needsName, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    f.setValue("name", "a");
    mock.timers.tick(10);
    await settle();
    f.setValue("name", "b");
    assert.equal(r.calls[0]!.signal.aborted, true, "the call about `a` is aborted by the edit");
    mock.timers.tick(10);
    await settle();
    r.calls[1]!.answer({});
    await settle();
    r.calls[0]!.answer({ name: "sobre o a" });
    await settle();
    assert.equal(f.error("name")(), undefined);
    assert.equal(f.isValid(), true);
  }),
);

test(
  "no async call while the sync rules fail; the old async errors go away",
  withTimers(async () => {
    const r = remote();
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "ana" }, validate: needsName, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    mock.timers.tick(10);
    await settle();
    assert.equal(r.calls.length, 1, "initial values that pass the sync rules are checked too");
    r.calls[0]!.answer({ name: "já existe" });
    await settle();
    f.setValue("name", "");
    assert.equal(f.validating(), false);
    mock.timers.tick(1000);
    await settle();
    assert.equal(r.calls.length, 1);
    assert.equal(f.error("name")(), "obrigatório");
  }),
);

test(
  "a failing check is the form's error, so the form stays invalid",
  withTimers(async () => {
    const r = remote();
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "ana" }, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    mock.timers.tick(10);
    await settle();
    r.calls[0]!.fail(new Error("serviço indisponível"));
    await settle();
    assert.equal(f.formError(), "serviço indisponível");
    assert.equal(f.errors()[FORM_ERROR], "serviço indisponível");
    assert.equal(f.validating(), false);
    assert.equal(f.isValid(), false);
  }),
);

test(
  "submit does not wait for the debounce and calls onValid only after a clean answer",
  withTimers(async () => {
    const r = remote();
    const sent: User[] = [];
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "" }, validate: needsName, asyncValidate: r.asyncValidate, asyncDebounce: 500 });
    });
    f.setValue("name", "ana");
    const submitted = f.handleSubmit((v) => void sent.push(v))();
    await settle();
    assert.equal(r.calls.length, 1, "the debounce is skipped on submit");
    assert.equal(sent.length, 0, "onValid waits for the answer");
    r.calls[0]!.answer({ name: "já existe" });
    await submitted;
    assert.equal(sent.length, 0, "an async error blocks the submit");

    f.setValue("name", "ana2");
    const again = f.handleSubmit((v) => void sent.push(v))();
    await settle();
    r.calls[1]!.answer({});
    await again;
    assert.deepEqual(sent, [{ name: "ana2" }]);
  }),
);

test(
  "an edit during the submit's check: the submit follows the latest values",
  withTimers(async () => {
    const r = remote();
    const sent: User[] = [];
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "ana" }, validate: needsName, asyncValidate: r.asyncValidate, asyncDebounce: 500 });
    });
    const submitted = f.handleSubmit((v) => void sent.push(v))();
    await settle();
    f.setValue("name", "bia");
    r.calls[0]!.answer({});
    await settle();
    assert.equal(r.calls.length, 2, "the new values are checked at once, no debounce");
    assert.equal(sent.length, 0, "the clean answer about `ana` does not submit `bia`");
    r.calls[1]!.answer({});
    await submitted;
    assert.deepEqual(sent, [{ name: "bia" }]);
  }),
);

test("no double submit while onValid's promise is pending", async () => {
  let release!: () => void;
  let runs = 0;
  let f!: ReturnType<typeof createForm<User>>;
  createRoot(() => {
    f = createForm<User>({ initial: { name: "ana" } });
  });
  const submit = f.handleSubmit(() => {
    runs++;
    return new Promise<void>((r) => (release = r));
  });
  const first = submit();
  assert.equal(f.isSubmitting(), true);
  const second = submit();
  assert.equal(runs, 1, "the second click is ignored");
  await second;
  release();
  await first;
  assert.equal(f.isSubmitting(), false);
  void submit();
  assert.equal(runs, 2, "a submit after the first one finished runs");
  release();
});

test("a synchronous onValid leaves isSubmitting false at once; a throw is not swallowed", () => {
  createRoot(() => {
    const f = createForm<User>({ initial: { name: "ana" } });
    let runs = 0;
    void f.handleSubmit(() => void runs++)();
    assert.equal(runs, 1, "no async validator: onValid runs in the same tick, as before");
    assert.equal(f.isSubmitting(), false);
    assert.throws(() => f.handleSubmit(() => {
      throw new Error("boom");
    })(), /boom/);
    assert.equal(f.isSubmitting(), false, "a throw does not leave the form stuck submitting");
  });
});

test("a rejecting onValid rejects the returned promise and frees the form", async () => {
  let f!: ReturnType<typeof createForm<User>>;
  createRoot(() => {
    f = createForm<User>({ initial: { name: "ana" } });
  });
  await assert.rejects(f.handleSubmit(() => Promise.reject(new Error("409")))(), /409/);
  assert.equal(f.isSubmitting(), false);
});

test(
  "disposing the owner aborts the check in flight and drops the pending one",
  withTimers(async () => {
    const r = remote();
    let disposeA!: () => void;
    createRoot((d) => {
      disposeA = d;
      createForm<User>({ initial: { name: "ana" }, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    mock.timers.tick(10);
    await settle();
    assert.equal(r.calls.length, 1);
    disposeA();
    assert.equal(r.calls[0]!.signal.aborted, true, "the call in flight is aborted");

    let disposeB!: () => void;
    createRoot((d) => {
      disposeB = d;
      createForm<User>({ initial: { name: "bia" }, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    disposeB();
    mock.timers.tick(1000);
    await settle();
    assert.equal(r.calls.length, 1, "the debounced check never runs");
  }),
);

test(
  "reset checks the initial values again; the answer about the edited ones is dropped",
  withTimers(async () => {
    const r = remote();
    let f!: ReturnType<typeof createForm<User>>;
    createRoot(() => {
      f = createForm<User>({ initial: { name: "ana" }, asyncValidate: r.asyncValidate, asyncDebounce: 10 });
    });
    mock.timers.tick(10);
    await settle();
    r.calls[0]!.answer({});
    f.setValue("name", "bia");
    mock.timers.tick(10);
    await settle();
    f.reset();
    assert.equal(r.calls[1]!.signal.aborted, true);
    assert.equal(f.validating(), true);
    r.calls[1]!.answer({ name: "sobre a bia" });
    mock.timers.tick(10);
    await settle();
    assert.deepEqual(r.calls[2]!.values, { name: "ana" });
    assert.equal(f.error("name")(), undefined);
  }),
);
