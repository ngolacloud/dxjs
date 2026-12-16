// @dxjs/core/context — dependency injection bound to the owner tree.
//
// `provide(ctx, value, fn)` makes `value` visible to `inject(ctx)` while `fn`
// runs, and to every computation (effect, computed, root) created during that run
// — on its first run AND on every re-run a signal triggers later. A list row added
// after mount, a branch shown later, a component a lazy route mounts: each reads
// what was provided around the code that created it.
//
// What is NOT covered: plain callbacks. An event handler or a timer runs outside
// the graph, so read `inject(ctx)` at the top of the component and close over the
// value (as before), or resume the work under `captureContext()`.
// No eval, no globals on window. The chain itself lives in graph.ts, because the
// graph is what reinstates it when a computation runs.

import { provideContext, readContext } from "./graph.ts";

/** An injectable value with a default (used when nothing is provided). */
export interface Context<T> {
  readonly id: symbol;
  readonly defaultValue: T;
}

/** Create a context with a default value. */
export function createContext<T>(defaultValue: T): Context<T> {
  return { id: Symbol("dx-context"), defaultValue };
}

/**
 * Make `value` the current value of `ctx` while `fn` runs, for `fn` itself and
 * for every computation created during it, then restore the previous value.
 */
export function provide<T, R>(ctx: Context<T>, value: T, fn: () => R): R {
  return provideContext(ctx.id, value, fn);
}

const MISSING: unique symbol = Symbol("dx-context-missing");

/** Read the current value of `ctx` (the innermost `provide`, else its default). */
export function inject<T>(ctx: Context<T>): T {
  const v = readContext(ctx.id, MISSING);
  return v === MISSING ? ctx.defaultValue : (v as T);
}
