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

/** The one connection state every live primitive reports — liveSignal,
 *  createLiveSource, streamFeed and liveInvalidation (ADR 0025):
 *  `connecting` until the source is heard from, `connected` once it is,
 *  `reconnecting` while it retries, then `failed` (it gave up or was refused)
 *  or `closed` (it ended, or was stopped). Type-only: no runtime cost. */
export type LiveStatus = "connecting" | "connected" | "reconnecting" | "failed" | "closed";
export type { Context } from "./context.ts";
