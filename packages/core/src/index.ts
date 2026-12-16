// @dxjs/core — public surface.
//
// Fine-grained reactivity for dxjs: signals, computeds, effects, batching,
// untracking, and a disposable owner tree. No eval, no globals, deterministic
// teardown. See ../README.md and ../../../DESIGN.md (§4).

export {
  signal,
  computed,
  effect,
  batch,
  untrack,
  onCleanup,
  onError,
  createRoot,
  setInspector,
  withoutInspector,
  captureContext,
} from "./graph.ts";

export type { Signal, Accessor, EqualsFn, SignalOptions, InspectNode, DxInspector } from "./graph.ts";

export { createContext, provide, inject } from "./context.ts";
export type { Context } from "./context.ts";
