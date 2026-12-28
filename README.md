# dxjs

A lean, secure, **fine-grained reactive** UI engine for the NgolaCloud console —
born from the StillJS audit (`../seiva/audit/`) as a clean-room design that keeps
the good ideas and discards the `eval`-based rendering.

> **Not** a React clone. dxjs uses signals (no Virtual DOM) for small bundles and
> surgical DOM updates, and is built to run under the strict, hash-pinned CSP of
> the Seiva Console Admin — **no `eval`, no inline handlers, escape by default**.

## Documentation

**→ [ngolacloud.github.io/dxjs](https://ngolacloud.github.io/dxjs/)** — the guide: run
dxjs in the browser with no build, connect it to a backend in any language (REST,
gRPC, RPC, SOAP, SSE, WebSocket), a full project from backend to frontend
([`examples/tarefas`](examples/tarefas)), and the 81 `@dxjs/ui` components with
live previews. Bilingual (pt-AO / EN).

- [Reference](https://ngolacloud.github.io/dxjs/docs.html) — packages, the learn
  path, the component gallery and one page per component.
- [Components guide](https://ngolacloud.github.io/dxjs/components.html) — the kit's
  markup and classes, one page per component.

## Install

The `@dxjs/*` packages ship as tarballs on each
[GitHub Release](https://github.com/ngolacloud/dxjs/releases). **They are not on
the npm registry** — the `@dxjs` name there belongs to an unrelated project, so
`npm install @dxjs/…` would install someone else's code. Install from the release:

```sh
npm install https://github.com/ngolacloud/dxjs/releases/download/v1.5.0/dxjs-{core,dom,component}-1.5.0.tgz
```

**npm 12 refuses packages that come from a URL** unless the project allows them. Put this
in its `.npmrc`:

```ini
allow-remote=root
@dxjs:registry=http://127.0.0.1:9/
```

- `allow-remote=root` lets npm install the URLs that your own `package.json` lists, and no
  others. So list every `@dxjs/*` package you need, and the ones they need: they are in
  `dependencies` in [`packages/<name>/package.json`](packages).
- With `allow-remote=all`, one package is enough. From 1.6.0 on, each tarball names its
  siblings by their URL in the same release, and npm brings them. The cost is that npm
  then takes a URL from any package you install.
- The second line gives npm nowhere to look for the `@dxjs` name but these URLs. Up to
  1.5.0 a tarball names its siblings by version, and npm looks for one you left out in the
  public registry, where the name is not ours.

Take every `@dxjs/*` package from the same release: two versions bring two copies of
`@dxjs/core`, and their signals do not know each other.

See **[`DESIGN.md`](DESIGN.md)** for the full technical design (reactivity model,
rendering, component model, transport REST/gRPC/SSE, SSR/edge, security, build).

## Status

| Package | What | State |
|---|---|---|
| `@dxjs/core` | signals / computed / effect / batch / owner tree | **F0 — done & green** |
| `@dxjs/dom` | `html` + reactive bindings (escaped sinks) + teardown | **F1 — done & green** |
| `@dxjs/component` | function components, `mount`, `onMount`, `createRouter` | **F1 — done & green** |
| `@dxjs/server` | `renderToString` (DOM-free SSR) + fine-grained `hydrate` (text, nested templates & lists) | **F2 — done & green** |
| `@dxjs/transport` | REST (`createClient`), `resource`, multiplexed SSE (`createLiveSource`), Connect (gRPC) | **F3 — done & green** |
| `@dxjs/edge` | Web-fetch edge handlers, Node listener adapter, **native gRPC** over `node:http2` (reads trailers) | **F4 — done & green** |
| `@dxjs/canvas` | reactive node-graph: model + geometry + Canvas-2D renderer + drag/connect/pan/zoom (data pipelines, architecture diagrams) | **F5 — done & green** |
| `@dxjs/ui` | styled, CSP-safe component kit: appShell, statGrid, card, pill, sortable/searchable/paginated dataTable, **virtualList** | **done & green** |
| `@dxjs/charts` | CSP-safe charts (bar/line/pie/doughnut) — a signal-reactive wrapper over Chart.js, rendered to `<canvas>` | **done & green** |
| `@dxjs/query` | cached, deduped, stale-while-revalidate async queries with key invalidation (↔ react-query) | **done & green** |
| `@dxjs/forms` | signal-reactive forms: values, touched/dirty/error, submit + a zod-compatible validator (↔ react-hook-form) | **done & green** |

`@dxjs/core` also ships **`createContext`/`provide`/`inject`** (DI by construction scope) and **`onError`** (error boundaries over the owner tree) — see `docs/parity/react-parity.md`.

An example admin UI that reproduces the Seiva Console Admin on dxjs lives in [`examples/seiva-console`](examples/seiva-console) (CSP-clean; consumes `/admin/registry.json` + `/admin/openapi.json`).

**Real bundle sizes** (esbuild min+gzip): core 1.0 KB · dom 1.2 KB · component 1.1 KB · server 0.7 KB. A full reactive app (core+dom+component) is **~2.8 KB gzip** — vs ~45 KB for React+ReactDOM.

**Proven under a strict CSP in a real browser** (`e2e/csp`): the demo renders and reacts under `default-src 'none'; script-src 'self'` — **no `unsafe-eval`, no `unsafe-inline`** — with zero CSP violations and injected data escaped (no XSS). This is the premise the StillJS audit said `eval`-based engines cannot meet.

```ts
import { signal } from "@dxjs/core";
import { html } from "@dxjs/dom";
import { component, mount } from "@dxjs/component";

const Counter = component(() => {
  const n = signal(0);
  return html`<button @click=${() => n.update((x) => x + 1)}>n = ${() => n()}</button>`;
});
mount(Counter, document.querySelector("#app"), {}); // reactive, CSP-safe, no eval
```

## Vanilla (no build) & docs

dxjs runs **vanilla in the browser** (open an `.html`, no bundler) and in **Node**
(native TypeScript, no transpile):

```html
<div id="app"></div>
<script type="module">
  import { signal, html, component, mount } from "./dxjs.js"; // cdn/dxjs.js ~4.5 KB gzip
  const App = component(() => { const n = signal(0);
    return html`<button @click=${() => n.update(x => x + 1)}>n = ${() => n()}</button>`; });
  mount(App, document.getElementById("app"), {});
</script>
```

`node scripts/build.mjs` emits the single-file bundles `cdn/dxjs.js`
(core+dom+component+ui) and `cdn/dxjs-charts.js`. The **official docs site is itself
a dxjs app** (dogfooding) — every component shown with its code beside the live
result — in [`docs/`](docs) (`npm run docs:build`, proven under strict CSP by
`docs/test/docs.test.mjs`) and published at
[ngolacloud.github.io/dxjs](https://ngolacloud.github.io/dxjs/). A frank **dxjs-vs-React** assessment for the
delonix-console rewrite lives in [`docs/parity/react-parity.md`](docs/parity/react-parity.md).

## Develop

Requires Node ≥ 22 (dxjs runs TypeScript via native type-stripping — no build to test).

```sh
npm test            # node --test over native .ts
npm run gate:no-eval # CSP-safety gate (no eval/inline/innerHTML)
npm run gate:size    # bundle size budget
npm run check        # all gates
```

## Quality gates

- **no-eval gate** — fails the build on `eval(`, `new Function`, inline `on*=`, `document.write`, `.innerHTML =`.
- **tests** — `node:test`, native TS, 15 reactivity tests (glitch-free, diamond, batch, teardown…).
- **size budget** — `@dxjs/core` ≤ 2 KB gzip.

License: **MIT OR Apache-2.0**.
