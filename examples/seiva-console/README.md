# Seiva Console Admin — on dxjs

A faithful reproduction of the Delonix **Seiva "Console Admin"**
(`seiva/crates/seiva/src/console_admin`) built entirely with dxjs. It is the
worked proof that dxjs is **CSP-clean enough to live inside Seiva's strict admin
Content-Security-Policy** — the setting that disqualified StillJS (which needs
`eval`/remote `@latest` and is DOM-XSS-prone).

## What it does

On load it reads two **same-origin** endpoints and renders an admin UI from them
— exactly like the real console's inlined `ADMIN_JS`:

- `GET /admin/registry.json` — the auth-filtered list of resources the caller
  may administer. Shape: `{ resources: [{ namespace, resource, label, facade,
  version, path, list_fields, search_fields, filters, ordering, page_size,
  can: { view, create, change, delete } }] }`. The **bearer token rides on this
  fetch** (the server filters by the caller's `Principal`; anonymous ⇒ nothing).
- `GET /admin/openapi.json` — the OpenAPI 3.1 contract. The **bearer token rides on
  this fetch too**: a caller who may view a registered resource gets the full
  document, anyone else one with empty `paths`. (The public `/openapi.json` answers
  404 in production, so the console does not use it.) The operations of a resource are
  those of its `facade` in its `version`, wherever they live, or else those with its
  path shape `/{version}/{resource}`.

For each resource it classifies the operations into CRUD roles, from their verbs and
paths, and renders:

- an **admin table** when the resource has a `list` op and `can.view`: create, edit and
  delete, with the search, order and pages that the server gives; or
- **operation forms** otherwise, with the path, the query and the body of each.

A facade under a parent, such as `/v1/projects/{project}/disks` (Seiva ADR 0065), asks
for the parent first. Each value goes with its JSON type. A field that the contract lets
be `null` has a box to clear it, and an edit leaves it out when it did not change.

The `can.*` flags only hide affordances the caller lacks — they are **not** a
security boundary. Seiva's backend enforces every operation server-side via the
module's `#[seiva::controller]`; this UI mirrors that stance and does no client
authorization.

## Files

| File | Role |
|------|------|
| `src/contract.ts` | Pure, DOM-free port of the inline console's script: which operations a resource has, their roles, the paths, and the body of a write. The unit-test core. |
| `src/api.ts` | Thin wrapper over the `@dxjs/transport` port: `loadRegistry`, `loadSpec`, `callOp`. |
| `src/fields.ts` | The fields of a form, and how they are read back. |
| `src/resource.ts` | The page of one resource: the admin table, or the operation forms. |
| `src/console.ts` | The `SeivaConsole` dxjs component (`@dxjs/component` + `@dxjs/dom`). |
| `src/index.ts` | Public exports + `mountConsole(host, { baseUrl })`. |

## Pointing it at a real Seiva

```ts
import { mountConsole } from "./src/index.ts";

// Same-origin (served under /admin by Seiva): baseUrl "".
// Cross-origin dev: baseUrl "https://your-seiva-host".
mountConsole(document.getElementById("app")!, { baseUrl: "" });
```

Then **paste a bearer token** into the token field at the top: its `change`
reloads the console so the resources you are authorized to see appear. The token
is sent **only** in the `Authorization` header, never in a URL.

## Why it fits Seiva's strict admin CSP

The real console serves itself under (`admin_csp()` in `lib.rs`):

```
default-src 'none'; script-src 'sha256-…'; style-src 'sha256-…';
connect-src 'self'; img-src 'self' data:; base-uri 'none';
form-action 'none'; frame-ancestors 'none'
```

No `unsafe-inline`. dxjs fits because it uses **safe sinks only**:

- values go to the DOM through `textContent` / `setAttribute` (auto-escaped) —
  **never** `.innerHTML = data`;
- events are bound with `addEventListener` — **never** inline `on*=` attributes;
- there is **no** `eval`, no `new Function`, no `document.write`, no remote
  script.

The XSS test (`test/console.test.ts`) proves it: a row whose value is
`<img onerror=… src=x>` renders as inert **text** — no `<img>` element is ever
created and the handler never runs. (StillJS, by contrast, renders via `eval`
and would execute it.)

## Tests

```sh
node --test examples/seiva-console/test/*.test.ts
```

- `contract.test.ts` — no DOM: the operations of a resource and their roles, the paths,
  the types of the values, and the body of a write.
- `console.test.ts` — happy-dom, with a mock `fetch`: the table and the forms; list,
  create, edit, clear and delete under a parent; the server's search, order and pages;
  that a hostile value is text; and that the bearer rides only in the `Authorization`
  header.

## Against a real Seiva

`e2e/live-seiva` drives the console in a browser against Seiva's `admin-e2e` app, under a
strict CSP. It runs on demand and not in CI, because it needs that app compiled:

```sh
npm run build && node e2e/live-seiva/build.mjs
SEIVA_ADMIN_E2E=path/to/admin-e2e node --test e2e/live-seiva/live-seiva.test.mjs
```

`scripts/vendor-seiva-console.mjs` copies the built console into Seiva, which serves it at
`/admin/dx`.
