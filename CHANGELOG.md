# Changelog

All notable changes to dxjs are recorded here. The project follows
[Semantic Versioning](https://semver.org) and the policy in [VERSIONING.md](./VERSIONING.md);
all `@dxjs/*` packages share one version line.

## Unreleased

### Behaviour that changes

Each of these corrects something, and can still change what an application does today.

- **A stream with `reconnect` now ends when the server refuses it** (#90, ADR 0029). A
  401, 403, 404 or 410 used to be repeated for ever, in silence. Now
  `sseAdapter({ reconnect: true })` throws, with `status`, `body` and `problem`. The
  network, a 5xx, a 408 and a 429 still reconnect.
  *To migrate:* catch around the loop. After a 401, renew the session and open again;
  after a 410, read everything again and open without `lastEventId`.
  [`packages/transport/README.md`](packages/transport/README.md) has the loop.
- **The error of an `sseAdapter` stream says `retryable: true` for an outage.** It said
  `false`.
- **`resource().error()` stays until an attempt succeeds** (#85). It was cleared at the
  start of each attempt, so an outage flickered.
  *To migrate:* read `loading()` to tell an attempt in course from a failure.
- **`@dxjs/openapi` sends each parameter once, where the document says** (#95, ADR 0031).
  A path parameter is no longer repeated in the body or the query, and an `in: query`
  parameter of a POST, PUT or PATCH goes in the query. An operation with no
  `requestBody` sends no body when nothing is left for it.
  *To migrate:* a server that read a path parameter in the body has to read it in the
  path. A transport adapter of your own over `wire.http` has to accept a function in
  `query` and call `body` when it is there. Run `dxcontract sync` again.
- **A body field with the name of a parameter is listed in `api.problems`**, and throws
  with `strict: true`. It is still sent in both places.
- **A required field that may be `null` accepts `null`** (#89). It was "is required".
- **`setLocale` in `@dxjs/i18n` returns a promise** (#87, ADR 0032). It still switches at
  once for a locale with no loader. Messages added by writing into the object given to
  `createI18n` are no longer seen: use `addMessages`.

### Added

- **Refusals and answers in full** (#90, #94, ADR 0029). Every HTTP failure, on a call or
  a stream, has `status`, `body` and `problem` (RFC 9457). `onResponse` in the call
  context gives the status and headers of a success, such as the `Location` of a 202.
  `onEventId` and `lastEventId` give a stream's cursor to the caller.
- **`@dxjs/transport/live-source`: `createFetchLiveSource`** (#93, ADR 0029), a live source
  that says why it stopped and can renew the session.
- **`@dxjs/transport/channel`: `openChannel`** (#97, ADR 0030), raw frames both ways over a
  WebSocket, with a single-use ticket in the first frame instead of the URL. `wsAdapter`
  takes `ticketIn: "message"` for the same.
- **`@dxjs/terminal/screen`: a terminal for a console or a shell** (#91, ADR 0035). A grid
  with 16, 256 and true colours, the alternate screen, history, every key as bytes, a
  readable copy for a screen reader, and Ctrl+Shift+Enter to leave with the keyboard.
  The line mode does not change.
- **`dxcontract` accepts `anyOf` of a schema and `null`, and maps** (#89, ADR 0031).
- **`@dxjs/openapi/deep`: validation inside objects**, with a stable `code` for each failure
  and your own texts (#96, ADR 0031). Off unless you turn it on.
- **Plurals and dictionaries on demand in `@dxjs/i18n`** (#87, ADR 0032): `classes_one`,
  `classes_other`, `loaders`, `addMessages`.
- **The router sets the title and moves the focus** (#98, ADR 0033): `title` on a route,
  and `createRouter(routes, { focus: true })`.
- **`@dxjs/ui/ui.scoped.css`** (#86, ADR 0034): the kit inside `.dxjs-root`, on a page that
  has `dx-` classes of its own.

- **`iconButton` in `@dxjs/ui`: a button with only an icon, and its name as a
  tooltip** (#74).

  ```ts
  iconButton({ label: "Refresh", icon: refreshIcon, onClick: reload })
  ```

  - `label` is required. It is both the accessible name and the tooltip, and the
    call throws without it: a button nobody can name is a defect.
  - The button is the only focusable element. The tooltip shows on hover and on
    keyboard focus, after a short delay, and is hidden from screen readers, which
    already hear the name. There is no `title`, so the browser's own tooltip does
    not repeat it.
  - Escape hides the tooltip without moving the pointer or the focus (WCAG 1.4.13).
  - The tooltip is placed against the window, not the container, so an
    `overflow: hidden` parent does not cut it. At an edge it turns to the other
    side. `placement` picks the side (default `bottom`), and `tipPosition()` is
    exported for the same calculation elsewhere.
  - `pressed` makes it a toggle and says its state aloud. `variant` defaults to
    `subtle`.

- **`portal(target, view)` in `@dxjs/dom` (C-03, #75).** Renders a view into another
  element, for example a modal or a toast into `document.body`, from where it is
  written:

  ```ts
  html`${() => open() ? portal(document.body, html`<div class="modal">…</div>`) : null}`
  ```

  The view still belongs to the place where it is written. It is rendered with that
  place, sees that place's context (`provide`/`inject`), and is removed with it, so
  a portal in a branch comes and goes with the branch. Other content of `target` is
  left alone. A component that reads a signal at its top does not remount the view.
  - A function child that returns another function is now called until it gives a
    value. It used to show the inner function's source as text.

- **`@dxjs/forms`: nested values by path, and field arrays** (FM-01).
  `value`, `setValue` and `field` also take a dotted path (`"linhas.0.qtd"`),
  typed by the new `Path<V>` and `PathValue<V, P>`. A wrong path or a value of
  the wrong type is a compile error. `setValue` copies only the branch it walks,
  and creates a missing step (an array for a numeric key). A top-level key with
  a dot in its name stays a key. `array(path)` gives `items`, `keys`, `append`,
  `insert`, `remove` and `move`. The keys follow each row, for `list()`, and an
  index out of range changes nothing. Editing a path now also clears the server
  errors of its parents.

- **`@dxjs/forms`: the server's errors on the fields, and the first error to
  focus** (FM-03). `setErrors(errors)` shows a 422 or a 409 on the form, under
  the same dotted paths as the client's errors (ADR 0023). An edit clears that
  field's errors, nested ones included, and the form's own error; `reset` clears
  all; on the same path the client's own rules win. `problemErrors(problem)`
  reads an RFC 9457 body: `errors[].pointer` (a JSON Pointer, as in RFC 9457
  §3) and `invalid-params[].name` (RFC 7807 §3); with no field error, `detail`
  or `title` becomes the form's error. `firstError()` gives the path to focus,
  in the order of the fields, and `handleSubmit(onValid, onInvalid)` passes it
  when the submit is blocked.

- **`@dxjs/forms`: async validation, and no double submit** (FM-02, FM-03).
  `createForm({ asyncValidate, asyncDebounce })` runs a check that needs the
  server ("is this name taken?") once the sync rules pass, `asyncDebounce` ms
  (default 300) after the last edit. It gets an `AbortSignal`; an edit aborts the
  call in flight and drops its answer, so an older answer never lands on newer
  values. `validating()` is true from the edit until the answer, and `isValid()`
  is false meanwhile. A rejection becomes the form's error (`formError()`).

  `handleSubmit` runs a pending check at once, waits for it, and follows edits
  made while it waits. `isSubmitting()` is true until `onValid`'s promise
  settles; a submit started meanwhile is ignored. The handler now returns that
  promise (it rejects when `onValid` does). With no `asyncValidate` and a
  synchronous `onValid`, the submit still runs in the same tick.

### Fixed

- **A light accent stays readable** (#99). Rules of `ui.css` that wrote white on the accent
  now read `--dx-accent-ink`, and the danger fill has `--dx-neg-ink`. The tooltip is
  readable when dark comes from the system.
- **An empty class in a `pattern` no longer hides the rest of it.** `[]|^(a+)+$|[x]` passed
  the check of ADR 0020 and could freeze the page. It is now refused and reported.
- **`import "@dxjs/ui/ui.css"` resolves** (#86). The package did not export it.
- **One package installs on its own, without the public registry** (#84, ADR 0036). Each
  release tarball names its siblings by their URL in the same release. By version, npm
  looked for them in the registry, where the `@dxjs` scope is not ours.
- **The README says what npm 12 needs to install from a URL** (#84): `allow-remote`, which is
  `none` by default there and also refuses the tarballs of 1.5.0.

- **A bearer that comes through an adapter stays on the trusted origin (F15).**
  The H4 guard kept `options.auth` off a cross-origin URL, but `restAdapter` put
  `ctx.auth` in the request headers, after the check, and `sseAdapter` had no check.
  A descriptor whose `wire.http.path` was absolute and pointed to another origin
  sent the user's token there.
  - `restAdapter` passes `ctx.auth` as the new `RequestOptions.auth`, which is
    attached only on the trusted origin, like `options.auth`.
  - `sseAdapter` checks the URL it fetches (`baseUrl` + path) the same way.
  - An `authorization` you set yourself in `headers` is still sent as is: that is
    an explicit choice, not the session's credential.

- **`@dxjs/devtools` no longer makes the app quadratic** (DV-01, F106, #76). Every
  graph event (a node created, a value, a run, a disposal) copied the whole
  node map. With 8000 signals, each created and written once, the app ran 316×
  slower with the inspector on: 465 ms against 1.5 ms. An event now only bumps
  a version, and the snapshot is copied when it is read, once per change: the
  same run takes 10.6 ms. Reads stay synchronous and current, and a mounted
  panel still updates on each event.

- **A navigation that lands nowhere says why (F14, RT-06).** A guard that blocked
  with no `fallback`, a path no route matched, or a fallback blocked in turn used
  to leave an empty screen and report nothing. What mounts is unchanged: still
  nothing. But `router.error()` now holds "a guard blocked /admin" or "no route
  matches /nowhere", so the app can render a 403 or 404 state. A redirect loop
  keeps its own message. A fallback that lands reports no error, as before.

- **A lazy route whose chunk fails to load no longer leaves an empty screen with
  no reason** (RT-05). After a deploy the old chunk is gone, or the network
  drops. The failure used to escape as an unhandled rejection, with
  `router.error()` undefined. It is now `router.error()`, at any depth, so the
  app can say "a new version is out, reload". A chunk that fails after the user
  has moved on shows nothing. The router's outlet and a layout's `Outlet()` now
  share one mounting function (`mountAt`): the two copies had drifted into the
  same defect.

- **Streaming SSR keeps the context it was started in (SR-04).** All five
  streaming entry points lost the context: `renderToStringAsync`,
  `renderToChunks`, `renderToStream`, `renderToChunksOOO` and
  `renderToStreamOOO`. A stream runs after the caller's `provide()` has
  returned, so every `inject()` inside the render read the context's default.
  Measured with two renders, tenant A and tenant B, interleaved on one server:
  both printed `none`, even in a `<h1>` thunk evaluated before any `await`. A
  per-request value lost this way — the tenant, its API client, the locale —
  silently became the shared default.

  Each streaming render now captures the context at the call. It runs under that
  snapshot every piece of user code it evaluates: child and attribute thunks,
  `load()` up to its first `await`, the content `load()` resolves to, list rows
  and error fallbacks. Two interleaved renders keep their own values, and nothing
  is left behind after the render. As with any async code in dxjs, read
  `inject()` before the first `await` inside a `load()`.

- **OpenAPI int64 values keep every digit (T-07, ADR 0026).**
  `compileValidator` refused the one JSON form that keeps an int64 exact: a
  decimal string, as protobuf's JSON mapping writes it. It accepted instead a
  number past 2^53 whose digits were already gone (`9007199254740993` arrives as
  `…992`).

  With `format: int64` or `uint64`, a decimal integer string is now valid, and
  `minimum`/`maximum` compare it exactly as a BigInt. A number that is not a safe
  integer is refused: "exceeds 2^53: send it as a string". A plain `integer` is
  unchanged.

- **`nodeListener` streams the response in Node** (SR-02, F42). It awaited
  `response.arrayBuffer()`, so an SSR stream left only when its last boundary
  resolved: the shell could not paint early, and `@dxjs/dev` served through the
  same path. The body now goes out chunk by chunk, with backpressure from a slow
  client. A client that leaves cancels the body, which stops the render. A body
  that fails after the head went out cuts the connection, so a truncated page
  does not look complete. A `HEAD` request cancels the body without rendering it.

- **`@dxjs/logs` ingests in linear time, and never hides `fatal`** (R-06, F136,
  F137). Each `append` concatenated, sorted and copied the whole buffer, and each
  read filtered it all again. 8000 lines, one at a time with a read after each,
  took 1.8 s, and 4.5 s with a text filter. They now take about 45 ms. A line in
  time order goes to the end, and a late one is placed by binary search. The
  filtered view follows appends and drops, so each line is filtered once. A
  level outside the four used to vanish, `fatal` included. Now `fatal`,
  `critical` and unknown levels rank above `error`, and the usual aliases
  (`trace`, `verbose`, `notice`, `warning`, `err`) join their level.

- **`@dxjs/terminal`: a progress bar stays one line** (R-06, F118). A lone `\r`
  was stripped, so `\rA descarregar N%` grew into one line without bound. Each
  write also re-read the whole pending line. 16 000 such chunks made a line of
  308 890 characters and took 5.5 s. A lone `\r` now moves the cursor to column
  0, and what follows writes over the line, as a terminal does. The same chunks
  leave a 20-character line, in 17 ms. **Behaviour change:** `"abc\rX"` now
  shows `Xbc`, where it showed `abcX`. `\r\n` still ends a line, also when a
  chunk ends between the two.

- **A shared layout is loaded once, not on every child navigation.** The outlet
  keeps a level mounted while its key is unchanged, for example a team layout
  across `members` and `settings`. The router, however, rebuilt that level on
  every navigation. The layout's loader fetched again into a context no one
  displayed, while the mounted layout kept the first one. The router now keeps
  the held levels whose keys match from the root down: one context, one load.
  Only the levels that change run their loaders. What the screen shows is
  unchanged; the wasted fetch is gone.

- **`dataTable` clears its pending search timer when it leaves the screen**
  (U-03, F1). A search typed just before the table was unmounted, or before its
  branch was hidden, fired into a disposed scope after the debounce. The timer
  also kept the rows reachable, and a Node process alive, for that window.

- **`zodValidate` no longer swallows a schema-level `refine`, and a nested
  error reaches its field** (ADR 0023, F130, F131). An issue with an empty path
  was dropped: the form said it was valid and `handleSubmit` sent the data the
  schema had rejected. It is now the form's own error, read with `formError()`
  (key `FORM_ERROR`). It keeps `isValid` false, so the submit is blocked. A path
  that starts at an index is treated the same way, because it cannot name a
  field. It used to block the submit under a key no field read, so nothing was
  shown.

  Nested issues keep their whole path (`linhas.0.nome`), so each line of a list
  keeps its own message. `error("linhas")` returns the field's own error, else
  the first one under `linhas.`. A whole path can be read on its own.

  **Behaviour change:** `errors().linhas` no longer holds a nested message.
  Read `error("linhas")()`, which still returns it.

- **`@dxjs/dev` works when installed as a dependency (F28).** The `/@fs` root was
  three directories above the server's own file. That is the repository when
  running from `packages/dev/src`, but `<project>/node_modules` when running from
  `<project>/node_modules/@dxjs/dev/dist`. The server refused the app it was
  started for (403) and served the dependencies, so the published `dxdev` bin
  could not work. Installed, the root is now the project: the path before the
  first `node_modules`.

- **`@dxjs/dev`: `/@app/` no longer serves files through symlinks that leave the
  app root (F26).** The L4 hardening re-checked the real path on `/@fs` only. On
  its sibling route, a link inside the app root (`link.css` → any file) was
  served, and so was a link to a dotfile inside the root (`alias.css` → `.env`).
  Both now answer 403. A root that is itself reached through a symlink still
  works.

- **`@dxjs/dev`: editing a module without `accept()` no longer reloads the page
  forever (F27).** The reloaded page polled the HMR log from the start, was
  handed the very update that had reloaded it, and reloaded again. Measured in
  Chromium: 199 loads in 3 s after one save, until the dev server restarted. The
  page now carries the epoch it was served at (`<meta name="dx-hmr-epoch">`,
  allowed by the strict CSP) and polls from there: one save, one reload.

- **`@dxjs/dev`: a hot update that fails is reported (F29).** A syntax error made
  the module request answer 500, the re-import rejected, and the client swallowed
  it; the page kept the old code without a word from dxjs. It now logs
  `[dxjs] hot update failed for <module>`, and the next save is applied as usual.

- **`@dxjs/edge`: several `Set-Cookie` headers all reach the browser (F44).**
  `nodeListener` copied the response headers with `setHeader`, which replaces, so
  a session cookie and a CSRF cookie in one response arrived as the last one only.
  They are now written as one list, which Node sends as separate header lines.

- **`@dxjs/k8s`: the initial LIST gets the guard the watch has (F124, F125, F126).**
  The watch path skipped malformed events, but `reset()` threw on the first one
  (`reset([{}])`). An event with a uid and no name was accepted, and then
  `list()` threw while sorting — inside a computed, during rendering, far from the
  event. Both paths now keep only objects with a uid and a string name (a
  `DELETED` still needs only the uid), and a new reactive `invalid()` counts what
  was skipped. `reset(items)` without a `resourceVersion` keeps the resume cursor
  instead of erasing it.

- **An `openapi.json` pattern can no longer freeze the tab (F67, ADR 0020).** The
  guard against catastrophic backtracking let three known exponential shapes
  through. `((a+))+$` and `(a|a)*$` took about 1.5 s at 24 characters of input,
  doubling every two, and the OWASP example `^(([a-z])+.)+[A-Z]([a-z])+$` grew the
  same way. The client now runs only a subset it can bound: no repeated groups
  (only `?` may follow a group), no backreferences or lookarounds, and at most two
  unbounded repetitions. A pattern outside it is checked by the server only.

- **A pattern the client will not run is no longer dropped silently (N5).**
  `openapi()` returns `problems` (operation, field, pattern, reason) and logs one
  warning. `{ strict: true }` throws a `ContractError` instead, and
  `unsupportedPattern()` says why a given pattern is refused. The compiled-pattern
  cache is bounded.

- **Router: guards run before loaders (F12, ADR 0021).** Every loader of the
  matched chain ran while the route was being matched, before any guard was asked.
  A route the guard blocked or redirected had already fired its data request. Now
  the guards run root to leaf first, and the loaders start, all together, only when
  every guard has let the navigation through. This is the order of TanStack
  Router, React Router and Vue Router. A guard can therefore no longer read
  `ctx.data()`.

- **Router: guards that redirect to each other no longer crash the app (S-03).**
  A redirect resolved the route again synchronously, so two guards sending the
  user to each other, or one sending to its own path, recursed until
  `RangeError: Maximum call stack size exceeded`. Each navigation now stops after
  10 redirects, lands on the `fallback` (or shows nothing), and says why on the new
  `router.error()`.

- **Router: a failing loader is visible (S-03).** A loader that rejected, a 403
  for instance, was turned into `data() === undefined`, so the screen could not
  tell "forbidden" from "loading" or "empty". A loader that threw synchronously
  broke the navigation. Both now land on the new `ctx.error()`.

- **`clear()` no longer leaves the previous user on screen (F98, ADR 0019).** It
  emptied the cache but left mounted queries holding the old entries: they kept the
  old data for good, and neither `invalidate` nor `setData` reached them. A request
  in flight across `clear()` could also write the previous user's answer into the
  new session. Now `clear()` aborts every request in flight; fetchers receive
  `{ signal }` (a fetcher that takes no argument still works). Answers and failures
  that arrive after `clear()` are dropped. Queries still mounted show no data and
  refetch at once, and entries nobody observes are removed.

- **A dead event stream is no longer silence (F91, ADR 0018).** `liveInvalidation`
  swallowed every failure and every end, so the UI kept data no event would correct.
  Its handle now has reactive `status` (`connecting`, `connected`, `reconnecting`,
  `failed`, `closed`) and `error`, plus an `onError` option. A stream that fails or
  ends is reopened with exponential backoff and jitter (`reconnect` option); a
  failure no retry can fix (401, 403, 404, a malformed request) stops at `failed`
  instead of looping; and each reopening revalidates every key the stream has
  governed, because the events sent while it was down are lost. A subscription
  created outside an owner now keeps reconnecting until `stop()` — it used to die
  with its first error.

- **`wsAdapter` stops claiming bidirectional streaming (N3, ADR 0018).** It reported
  `caps.bidi: true`; the port has no bidirectional operation to call. It also buffers
  at most `maxQueue` messages (default 1000) and fails the stream with an `overflow`
  error past that, instead of growing without limit; and a close with any code but
  1000/1005 now fails the stream with a kind (1008 → `forbidden`, 1011 → `server`,
  1001/1012/1013 → `unavailable`, otherwise `network`) instead of ending it as if the
  server had finished.

- **Every transport error carries the same failure fields (ADR 0017).** `HttpError`,
  `ConnectError`, `GrpcError` and `TransportError` keep their fields and their `name`,
  and now also carry `kind` (protocol-neutral: `forbidden`, `rate-limit`,
  `unavailable`…), `retryable`, `requestId`, `traceId` and `retryAfterMs`; an
  `HttpError` with an RFC 9457 body also carries `problem`. `retryable` means the
  failure is transient **and** replaying the call is known to be safe, so a POST
  that may have taken effect is never marked retryable. The request id and the trace
  id are separate fields, read from headers first and then from the body.

- **`@dxjs/seiva` recognises the `GrpcError` `@dxjs/edge` produces (F89).** Its codes
  are numbers; `toSeivaError` matched them as strings, so every gRPC failure from
  the monorepo's own channel became `unknown`.

- **A programming `TypeError` is no longer a retryable network failure (F90).**
  `toSeivaError` called every `TypeError` the network. Now the REST and Connect
  clients tag a rejected `fetch()` where it happens, and an untagged `TypeError`
  counts as the network only with the message an engine gives a failed `fetch`.

- **A malformed `grpc-message` no longer ends the process (F43).** A stray `%`
  escape threw `URIError` inside an HTTP/2 stream event handler of `@dxjs/edge`, an
  uncaught exception. The raw text is kept instead.

- **Retries honour `Retry-After`.** The REST client waits at least what the server
  asked; a `Retry-After` longer than `maxRetryAfter` (default 30 s) stops retrying
  and the error carries `retryAfterMs`. `jitter: true` adds full jitter (off by
  default). `@dxjs/transport`'s size budget moves from 5 120 to 6 144 B by ADR 0017
  (measured 4 409 → 5 475 B).

- **Context follows the owner tree, so a component built later gets the provider,
  not the default.** `provide`/`inject` read a global stack that only existed while
  `provide`'s function was running. Anything built after that — a row a `list()`
  gains, a branch a condition shows, a route a lazy `import()` mounts — ran with
  the stack empty and silently received the context's **default**, even in the
  documented pattern `provide(Api, client, () => mount(App, host, {}))`. In a
  console that provides the tenant or the API client this way, a late row talked to
  the default client. Measured before the fix: a list that grows from `[1]` to
  `[1, 2, 3]` under `provide(Tenant, "luanda", …)` rendered
  `1:luanda 2:DEFAULT 3:DEFAULT`.

  Every effect, computed and root now records the provided values active when it
  is created and reinstates them each time it runs; the router resumes a lazy
  route under the outlet's context. The public API is unchanged, and so is
  everything that already worked: code that read `inject` during the first render
  reads the same value. What changes is that later builds stop seeing the default.
  A plain callback (an event handler, a timer) is still outside the tree — read
  `inject` at the top of the component, as the docs say, or use `captureContext`.

- **A keyed `list()` moves only the rows whose place changed (Gate zero N2).** Every
  update re-inserted every row: swapping two rows of 10 000 meant 10 000
  insertions and 10 000 removals in the DOM, removing one row meant 9 999. Now the
  rows whose old positions already form the longest increasing run stay where they
  are, and only the rest move. Measured in Chromium on 10 000 rows
  (`npm run bench:list`): a swap makes 2 insertions and 2 removals; removing one
  row moves nothing; appending 1 000 inserts those 1 000 and nothing else. The
  dom budget goes from 3200 to 3456 B (measured 3353).

- **A duplicate key in `list()` no longer moves its row around silently.** Two
  items with one key shared one row, which ended up at the position of the last
  of them. Now the first item is shown, the others are left out, and
  `console.warn` names the key.

- **`appShell` renders `search` and `topbar` together.** They were alternatives:
  whichever came second was silently dropped, because `search` won and `topbar`
  only ever appeared in its absence. A console that has to keep something on
  screen — an environment selector, a connection indicator, a tenant name — *and*
  offer search had no option but to abandon `appShell` and rebuild the bar by
  hand, which is what the Delonix UI console did on 2026-12-13.

  Both now render, `topbar` first, then the search field. Either one alone
  behaves exactly as before, and so does neither, so no existing caller changes:
  passing both did nothing useful until now.

### Added

- **`dxcontract sync|check`: TypeScript types generated from the OpenAPI
  document** (T-06, ADR 0028). `@dxjs/openapi/codegen` turns a document into one
  type per component schema, an `Operations` map (the `request` and `response`
  of each operationId) and `Api`, which types an `openapiClient` with no cast:
  `const api: Api = openapiClient(doc, t)`. The output is deterministic: the
  same document gives the same bytes whatever its key order. `sync` writes only
  when something changed. `check` exits 1 with the first differing line, so a
  document change nobody synced fails CI.

  The generator types exactly the subset the runtime client validates, and
  refuses anything else (`oneOf`, `allOf`, a schema-valued
  `additionalProperties`, an external `$ref`, …), listing every place. An
  `int64` is a `string` (ADR 0026). The runtime client did not grow. A new gate,
  `npm run gate:contract`, is part of `check`.

- **`infiniteQuery()`: a list read page by page, by cursor or offset** (Q-02).
  `initialPageParam` loads the first page. `getNextPageParam` says what comes
  next, or that nothing does. `fetchNextPage()` appends a page; it never
  rejects, because a failure is `nextPageError()`. The handle also has
  `pages()`, `hasNextPage()` and `isFetchingNextPage()`.

  The pages live in the cache under one key, so `invalidate`, `clear()` and
  `gcTime` apply to them like any query. A refetch reloads every page held, in
  order, from the oldest one held. `maxPages` drops the oldest pages so a long
  scroll stays bounded. A next page that arrives after the cached list changed
  (a refetch, an optimistic `setData`, `clear()`) is dropped instead of glued
  onto a stale list. Two calls share one request, and no next page is fetched
  while a refetch of the key is in flight. After `clear()`, the old session's
  request is aborted and its failure shows nowhere (ADR 0019).

- **Typed route paths: `href()`, `PathParams<P>` and `RouteContext<P>`**
  (RT-04). `href("/users/:id", { id })` builds a URL from a route pattern. Each
  value is encoded, so a user-supplied id cannot add a path segment, a query or
  a fragment, and the router reads back exactly the value that went in. `*`
  takes `rest`, which keeps its slashes. The types reject a missing param, a
  param the pattern does not have, a non-string value, and params on a pattern
  that has none. In plain JS, a missing param throws instead of writing
  "undefined" into the URL. `PathParams<"/orgs/:org/files/*">` is
  `{ org: string; rest: string }`, and `component<RouteContext<P>>` declares the
  params a page reads. A new gate, `npm run gate:router-types` (part of
  `check`), compiles a positive fixture and a negative one whose every line
  must stay a type error.

- **Async router guards** (RT-02, ADR 0027). A guard may return a promise of
  `true`, `false` or a path. The screen that was there stays until the guard
  answers, and `router.pending()` is true meanwhile. Guards are still asked root
  to leaf, and the loaders still wait for the last yes (ADR 0021).

  A newer navigation, or `dispose()`, wins: a verdict that arrives later changes
  nothing, and the `ctx.signal` of the levels that never landed is aborted. A
  guard that rejects blocks the navigation, and its rejection is
  `router.error()`. Synchronous guards still land synchronously.

  **Type change:** `Guard` returns `boolean | string | Promise<boolean | string>`.
  Code that calls a guard itself must handle the promise.

- **`onUnauthorized(handler)`: a 401 sends the user to sign in once (S-03,
  ADR 0024).** This is a transport interceptor, so it works on every adapter. It
  calls `handler` on the first `unauthorized` failure, typically to navigate to
  the sign-in route, and then holds. While it holds, neither the other calls that
  failed with the same expired session nor the sign-in page's own failed attempts
  redirect again. It re-arms only when a call started after that 401 succeeds,
  which proves a new session. A slow call from before the 401 that succeeds late
  does not count. Every caller still receives its own failure, and 403 or network
  errors never redirect.

- **Every live primitive reports the same connection state (R-01, ADR 0025).**
  `liveSignal`, `createLiveSource` and `streamFeed` gain a `status` accessor with
  the `LiveStatus` that `liveInvalidation` already had: `connecting`,
  `connected`, `reconnecting`, `failed` and `closed`. The type now lives in
  `@dxjs/core` (type-only) and is re-exported by transport, stream and seiva.

  A stream source can report its own state through the new optional
  `StreamController.status`. `fromWebSocket` and `fromEventSource` say when they
  open and when the browser retries. A feed can now show "reconnecting…" and
  tell a source that finished (`closed`) from one that died (`failed`).

- **A route loader can cancel its fetch: `ctx.signal` (RT-03).** It aborts when the
  level leaves the screen: the user navigated elsewhere before a slow loader came
  back, a guard blocked the next navigation, or the router was disposed. A level
  the outlet keeps mounted, such as a shared layout, keeps its signal live. Pass
  it on (`fetch(url, { signal: ctx.signal })`). A rejection caused by that abort
  is a cancel, so it is not written to `ctx.error()`.

- **The query cache forgets what nobody uses: `gcTime`** (Q-02). An entry with
  no observer was kept forever, so a long-lived app grew its cache with every
  key it had visited. Now, as in TanStack Query, it is removed `gcTime` after its
  last observer left. The default is 5 minutes in a browser and `Infinity` on
  the server; `Infinity` never removes. A delay past `setTimeout`'s limit (about
  24 days) counts as `Infinity`, because the timer would otherwise fire at once
  and empty the cache. When two users of a key ask different values, the
  longest is kept. An entry warmed by `prefetch` with no observer is collected
  the same way. In Node, the timer never keeps the process alive.


- **`mutation()` in `@dxjs/query`: writes with pending, success and error, an
  optimistic update and its rollback** (Gate zero Q-01). The lifecycle is
  TanStack Query's: `onMutate` (apply the optimistic change, return what the
  rollback needs) → `mutationFn` → `onSuccess` or `onError` → `onSettled`. The
  handle gives `isPending()`, `data()`, `error()`, `reset()`, `mutateAsync()`
  (rejects on failure) and `mutate()` (for event handlers: the failure goes to
  `error()`, not to an unhandled rejection). A mutation is never retried. With
  two calls in flight, `data()` is the latest call's result: an older call that
  settles later does not overwrite it.

  `client.cancel(key)` aborts the fetches of matching keys that are already on
  the wire and drops their answers, so a refetch cannot overwrite the optimistic
  value. Call it in `onMutate` before writing.

  The session boundary of ADR 0019 holds for writes. After `client.clear()`, the
  `signal` the mutation received is aborted. A call of the old session runs no
  callback, so its rollback cannot write the previous user's snapshot onto the
  new user's screen. The handle shows nothing pending, no data and no error. A
  call whose `onMutate` was still running never sends the request.

- **`wsAdapter({ ticket })`: a WebSocket authenticated by a short-lived ticket (R-05).**
  Browsers cannot set `Authorization` on a WebSocket handshake. Until now the only
  option sent the long-lived token as the first frame, which leaves an
  unauthenticated socket open until the server reads it. With `ticket`, the adapter
  asks for a single-use ticket over a channel that is already authenticated (for
  example `POST /ws-ticket` through the REST client). It does so on every
  connection, reconnections included, and puts the ticket in the handshake URL
  (`?ticket=…`, renamed with `ticketParam`), so the server can refuse at the
  upgrade. The long-lived token never travels on the socket nor in a URL.
  - A refused ticket fails the stream with that channel's own error, so a 401
    stays `unauthorized` and `liveInvalidation` stops instead of looping.
  - An empty ticket is a failure.
  - An abort during the ticket request opens no socket.
  - `ticket` and `auth` together are refused when the adapter is configured.

- **`queryOptions(key, fetcher, options)` in `@dxjs/query`, and the fetcher receives
  its `key` (F97, ADR 0022).** One key names one resource. TanStack Query and SWR
  both document that every variable a fetcher uses belongs in its key. Two places
  that wrote the same key with different fetchers made the last one to mount load
  the data for everyone. Define the query once and spread it everywhere:
  `query(client, ...user(7))`, `client.prefetch(...user(8))`. The fetcher now gets
  `{ signal, key }`, so its variables come from the key. Fetchers that take no
  argument still work.

- **`captureContext()`** (`@dxjs/core`, re-exported by `@dxjs/component`) snapshots
  the provided context and returns a function that runs code under it. Computations
  need nothing of the kind — they keep their context — but work that resumes outside
  the graph and builds UI there (a promise callback, a timer, a socket message) does;
  the router uses it for lazy routes.

- **`appShell` has a second shape: a full-width header.** `header: "full-width"`
  lifts the top bar out of `.dx-main` and makes it a child of the grid, so it
  spans every column and carries the brand, with the navigation pane beneath it.
  This is the shape a console wants when the bar holds product-wide state — a
  liveness indicator, an environment selector — because that state is not about
  the navigation and should not look as if it were.

  `"sidebar"` stays the default and renders exactly as before, so no existing
  caller changes. Two new slots come with it, and both work in either shape:
  `headerActions` puts content at the right end of the bar, between `search` and
  `user`; `aside` adds a details pane down the right-hand side, which becomes a
  third grid column when given and moves under the content below ~860px.

  The shell's measurements are now variables — `--dx-side-w` (232px),
  `--dx-aside-w` (320px) and `--dx-top-h` (52px) — so a product can hold its own
  numbers without a second stylesheet.

  This closes the last of the three reasons the Delonix UI console built its own
  shell by hand; the other two were the `search`/`topbar` fix and grouped
  navigation, both below.

- **`appShell` navigation can be grouped.** `nav` took a flat `NavItem[]`, so a
  console with more than a handful of screens had one undifferentiated column of
  buttons and no way to say which belonged together. `ui.css` had styled
  `.dx-nav-group` since the kit shipped — a heading no component could emit, and
  nothing in the repo used it.

  `nav` now takes `NavEntry[]`: an item as before, or a group
  `{ label, items, collapsible?, open? }`. The two are told apart by `items`
  being an array, not by a tag field a caller could forget, and they mix freely,
  so "Overview" can stay loose at the top with the rest gathered beneath it.
  One level deep on purpose: a group holds items, never other groups — a sidebar
  that needs a tree needs a tree component.

  A group is a static heading by default. `collapsible: true` makes the label a
  `<summary>` inside a `<details>`, so folding costs no script, no inline
  handler and no state of ours; it starts open unless `open: false`, and a
  folded group still renders its items, so find-in-page still reaches them.
  A flat `nav` renders exactly the markup it did before, which a test now pins.

- **@dxjs/ui is translatable.** Every user-facing string the kit renders — visible
  text, `aria-label`, `title`, `placeholder` — now comes from one dictionary with
  English defaults — **86 keys**, of which **85 strings across 23 components** had
  no way to be replaced at all before: `dataTable`'s `"Search…"`, `"Showing 1 – 3 of 3"`, `"Prev"`/`"Next"`,
  `"No records match your filter."`, `pagination`'s `"Rows"`/`"Rows per page"`,
  the `exportMenu`, `fileUpload`'s dropzone and byte units, `searchFilter`'s
  `"Filters"`/`"Group By"`, the pickers' `"Previous month"`/`"No matches"`, the
  command palette, carousel, kanban, gantt, planner, task panel, time picker,
  pull-to-refresh, action sheet, popconfirm, alert, modal, drawer, toaster,
  breadcrumb and stepper. In a Portuguese console the table — the most used
  component — came out half in English, with no fix short of poking the DOM
  after mount.

  Two levers, no DOM poking:

  - `setUiLabels(dict)` — one call per application, at start-up. Partial: the keys
    you leave out stay English. The registry is a `@dxjs/core` signal and
    components read labels inside binding thunks, so calling it **after** mount
    retranslates in place — a live language switcher needs no remount.
  - `labels?: Partial<UiLabels>` on a component call — wins over the registry, for
    the one table that needs different wording.

  Resolution order is per-call `labels` → registry → English default.
  `DEFAULT_UI_LABELS` is the frozen English fallback; `UiLabels` / `UiLabelKey`
  type the keys. Interpolation is `{name}` by plain string replace — no `eval`,
  no compiled templates, so it stays CSP-safe.

  **No new dependency.** `@dxjs/ui` does **not** import `@dxjs/i18n` — zero cost
  when you do not use it. Bridge the two in one line by passing `setUiLabels` a
  resolver instead of a dictionary; return `undefined` for an untranslated key and
  the English default applies.

  **It is not a one-shot start-up call.** The components read the registry inside
  their binding thunks, so a label is resolved again every time its text is
  drawn, and a second `setUiLabels` retranslates what is already on screen in
  place. An application with a language picker calls it from wherever it already
  switches the locale; call it only at boot and a picker leaves every mounted
  table and calendar in the old language until the page reloads.

  **Backwards compatible.** `dataTable({ columns, rows, rowKey })` still compiles
  and still shows English, and so does every other existing call. The `@dxjs/ui`
  bundle grows 30834 → 32264 B gzip (+1.4 KB), inside the unchanged 34816 B budget.

  Still per-call only, and deliberately so: `datePicker`'s `monthNames` /
  `weekdayNames`, `planner`'s `dayLabels` and `gantt`'s month ruler are locale
  **data**, not chrome — the right fix there is to derive them from `Intl` as
  `calendar` already does, which is a behaviour change rather than a wording one.

- **`setUiLabels({ weekdayNames })`** — the calendar header, application-wide.
  Unlike a label it has no universal English default, so it lives in the same
  dictionary under its own key and the kit uses it only when set; **Sunday
  first**, whatever `weekStart` is, matching `datePicker`'s existing per-call
  option. `calendar`, `datePicker` and `dateRangePicker` all read it, each still
  takes its own `weekdayNames` per call (which wins), and both doors re-derive a
  mounted header in place. `UiDictionary` is what `setUiLabels` now accepts:
  `Partial<UiLabels> & UiLocaleNames`, plus an optional `resolve`.

  A resolver answers a label key with one string, and these are seven, so no
  resolver can carry them — and the two are not alternatives anyway: `resolve`
  says *how to look a label up*, `weekdayNames` says *what the locale's names
  are*. One object carries both, and `setUiLabels(fn)` is shorthand for
  `{ resolve: fn }`:

  ```ts
  setUiLabels({
    resolve: (key, params) => myI18n.lookup(`ui.${key}`, params),
    weekdayNames: ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  });
  ```

  A key spelled out in the object wins over its own `resolve`; a per-call
  `labels` still wins over both. Without this, an application in European
  Portuguese — the locale that needs `weekdayNames` at all — had to choose
  between driving the kit from its i18n layer and having a readable calendar.

- **@dxjs/ui ships a README.** The package listed one in `files` but never had one.

### Fixed

- **@dxjs/ui `calendar`** — the month header came out `"Novembro De 2026"` in
  Portuguese. `Intl` gives `"novembro de 2026"`, and `.dx-cal-title` carried
  `text-transform: capitalize`, which raises **every** word — so the preposition
  `de` was capitalised too. English hid it (`"November 2026"` has no
  preposition); Portuguese, French and Spanish did not. The three `capitalize`
  rules in `ui.css` (`.dx-cal-title`, `.dx-cal-wd`, `.dx-tp-pri`) become
  `::first-letter { text-transform: uppercase }`, which is sentence case: only
  the first letter of the whole string. Those spans are flex/grid items, so they
  are blockified and `::first-letter` applies. CSS only — no bundle change.
- **@dxjs/ui `calendar` / `datePicker`** — the weekday header no longer pushes
  itself off its columns and out of the card in Portuguese. CLDR's *abbreviated*
  weekday for EUROPEAN Portuguese (`pt-PT`, `pt-AO`) is the whole word —
  `"domingo"`, `"segunda"` … — where `pt-BR` gives `"dom."`; `fr-FR` `"dim."`;
  `zh-CN` `"周日"`. `calendar` asks `Intl` for `weekday: "short"` and the grid is
  `repeat(7, 1fr)`, so seven whole words overflowed. `.dx-cal-wd` / `.dx-dp-wd`
  now carry `min-width: 0` (without it a grid item refuses to shrink below its
  content and the ellipsis never engages) and clip, with the full name on
  `title`. The kit does not invent an abbreviation for a language it does not
  know — pass `weekdayNames` for the convention you want.

- **@dxjs/ui — `descriptionList({ columns })` has the columns asked for.** `is-cols-2` and
  `is-cols-3` were `repeat(auto-fit, minmax(…, 1fr))`: four or more columns on a wide card
  (each value squeezed beside its term — an email broke into four lines, a badge inside
  itself) and one on a narrow one. Now exactly 2 or 3, fewer on narrow screens (3 → 2 under
  1100px; 2 or 3 → 1 under 760px).
- **@dxjs/ui — the light theme meets WCAG AA for its small text.** The state colours move to
  the 700 shades (`--dx-pos` `#15803d`, `--dx-neg` `#b91c1c`, `--dx-warn` `#b45309`,
  `--dx-info` `#0e7490`): a badge's text on its own tint goes from 3.1–4.4:1 to 4.8–5.9:1,
  and white on a filled button stays above 5:1. `--dx-mut` becomes `#5b6b7f` (4.97:1 on the
  page, where gray-500 gave 4.34:1). The input placeholder uses `--dx-gray-500` (4.76:1 on a
  light panel and 6.9:1 on a dark one; gray-400 gave 2.56 and 2.34). The danger button's
  hover is a token, `--dx-neg-hover`, instead of a hard-coded `#b91c1c`.
- The **dark theme keeps its state colours** as they were, pinned in its own blocks: one shade
  cannot be both text on the dark tints and a fill under white text. Splitting text and fill
  colours there is a later change (today `--dx-neg` reads 3.57:1 and `--dx-info` 4.23:1 on
  their dark tints).

### Tooling

- **Release tarballs are proven the way a consumer gets them.** `npm run test:tarball`
  packs every package as `release.yml` does, installs the tarballs into a fresh
  directory outside the repository with the `@dxjs` scope pointed at a registry that
  refuses, and checks that each package came from its own tarball (same integrity),
  that every path in its `exports` map exists, that a bare import in Node lands on
  `dist/`, that a strict TypeScript consumer typechecks, and that an app bundled from
  those packages runs in Chromium under a strict CSP. `e2e/consumer` only ever saw the
  workspace symlinks. It runs in the `browser` CI job.

  It also records why the scope matters: installing **one** tarball on its own makes
  npm look up the `@dxjs` packages it pins in the registry, and on npmjs.com that
  scope belongs to someone else (`@dxjs/core` 1.0.1–2.0.9 exist there; `@dxjs/dom`
  and `@dxjs/ui` are unclaimed). Install the release's tarballs together.

- **Every package has a size budget, or a written reason not to.** `gate:size` covered
  15 of the 24 packages; `stream`, `devtools`, `i18n`, `k8s`, `logs`, `terminal` and
  `shell` now have budgets (measured size + ~30%), `charts` and `dev` are exempt with
  the reason printed, and a package that is neither fails the gate. The gate also
  measures an app with its whole `@dxjs` closure, tree-shaken — the counter app is
  3.5 KB gzip against a 4 KB budget — because per-package sizes leave out what an
  app actually pays for its dependencies.

- **`npm run bench:list`** times a 10 000-row keyed `list()` in Chromium (create,
  update every tenth row, swap two rows, remove one, append 1 000, clear) and counts
  the DOM nodes each operation adds and removes. The counts are independent of the
  machine: today swapping two rows re-inserts all 10 000, which is the baseline the
  coming `list()` change is measured against. Not run in CI.

### Docs

- The `@dxjs/ui` page gains a **Translating the kit** section with a live language
  switcher (English · Português · Français · 中文) driving one `dataTable` through
  `setUiLabels`, and `dataTable`'s props table documents `labels`.

## 1.5.0 — 2026-11-27

Fixes and documentation on top of 1.4.0; every 1.4.0 program keeps compiling and
behaving. Distribution is unchanged: the packages are **not on npm** (the `@dxjs`
name there belongs to an unrelated project) — each one is attached to the GitHub
Release as an `npm pack` tarball, and the docs now say so everywhere.

### Fixes

- **@dxjs/dom** — a template interpolated inside an `<svg>` (e.g.
  ``html`<svg>${html`<path d="…"/>`}</svg>` ``, a reactive child or a keyed
  `list()` row there) now creates SVG elements. It used to be parsed out of
  context into HTML elements that draw nothing, so every `@dxjs/ui` `icon()` —
  `pagination`'s chevrons included — rendered empty in 1.4.0. Children of
  `<foreignObject>` stay HTML. The `@dxjs/dom` size budget goes from 3072 to
  3200 B gzip for it.
- **@dxjs/ui** — type errors in `fab`, `popover`, `popconfirm`, `pagination`,
  `pickerWheel` and the touch helpers that only `tsc` caught (the `.d.ts`
  build); no behaviour change.

### Docs

- **The site opens on the guide.** [ngolacloud.github.io/dxjs](https://ngolacloud.github.io/dxjs/)
  is now the transport guide (also kept at `/transport.html`); the docs app —
  packages, learn path, gallery, per-component pages — moves to `/docs.html`,
  linked as "Reference". The README links both and explains how to install.
- **Install from the GitHub Release everywhere.** The site, the components
  guide and the `@dxjs/soap` README no longer say `npm install @dxjs/…` (that
  would install the unrelated npm package) nor import from esm.sh (which
  resolves through the npm registry). The no-build browser examples use an
  import map over the installed packages; the build injects the version being
  released into every install line.
- **Transport guide** (`docs/transport.html`, also a single self-contained
  file): the 81 `@dxjs/ui` components with live Desktop/Mobile previews and
  Usage / Populate / Props tabs; a full project, backend to frontend
  (`examples/tarefas`: a Node server with REST + SSE serving a dxjs + `@dxjs/ui`
  app on one origin under a strict CSP); a no-build quickstart.
- **Previews** are no longer cut in half on the docs site: the live result
  sits under the code at full width and scrolls instead of clipping; in the
  guide, a preview grows while a modal, sheet, palette or menu is open.

### Examples

- **`examples/tarefas`** — a shared task list, two tabs kept in sync over SSE;
  installs `@dxjs/*` from the release tarballs.

## 1.4.0 — 2026-11-27

Additive release — a large `@dxjs/ui` component fleet and documentation, on top
of 1.3.0; every 1.3.0 program keeps compiling and behaving.

- **`@dxjs/ui` — ~80 components.** Controls, feedback, navigation & layout,
  overlays, pickers & data, media, planning boards and touch surfaces
  (bottomSheet, actionSheet, tabBar, fab, swipeActions, pullToRefresh,
  pickerWheel). Classes only — CSP-safe, no inline styles. An adaptive
  touch/responsive layer engages below ~560px with no per-view tuning.
- **Docs.** The official docs site gains a per-component page for every piece
  (live demo + usage + props) and an `@dxjs/ui` handbook reference (grouped
  `example()` cards), plus a live component gallery (`examples/ui-gallery`).
  The `@dxjs/transport` guide adds the gRPC/RPC/SOAP protocols and a bilingual
  pt-AO/EN toggle.

Distribution is unchanged: the packages are **not on npm**; each is attached to
the GitHub Release as an `npm pack` tarball.

## 1.3.0 — 2026-11-27

Additive release — one new package and new `@dxjs/dom` exports; every 1.2.0
program keeps compiling and behaving. It also fixes the reactive bindings of
keyed `list()` rows, which went dead after the list first changed.

Distribution is unchanged from 1.2.0: the packages are **not on npm**. Each one
is attached to the GitHub Release as an `npm pack` tarball
(`npm install <tarball-url>`), now including `@dxjs/stream`.

### Streams and async rendering

- **@dxjs/stream** (new) — `streamFeed` consumes a `StreamSource`
  (`fromAsyncIterable`, `fromEventTarget`, `fromWebSocket`, `fromEventSource`, or
  a raw `AsyncIterable`) and exposes a reactive array. A burst of pushes is folded
  in ONE flush per cadence tick (`flush`: `"microtask"` by default, `"raf"`, or a
  trailing debounce in ms — `makeScheduler`), not one update per message.
  Optional `key` coalescing (upsert, last-write-wins) and `order`, a ring buffer
  of the newest `window` items, and `backpressure` on the pending buffer
  (`drop-oldest`, `drop-newest`, `bounded`); every drop and eviction is counted in
  `dropped()`. Also `size()`, `lastBatch()`, `pause()`/`resume()`, `clear()` and
  `stop()`; the source is unsubscribed when the owner is disposed, and a push
  after `stop()` is ignored. `kafkaSource`/`kafkaFeed` take one JSON
  `KafkaRecord` per message from a server-side gateway over SSE or WebSocket
  (browsers do not speak the Kafka protocol), coalesce by record key (or
  `partition:offset`) and keep the array ordered by offset, so records redelivered
  after a reconnect collapse to the latest value.
- **@dxjs/dom** — async control-flow helpers, built on `html` + `list` (no
  `innerHTML`, no `eval`) and accepting a `Resource`, a `Query` or a hand-rolled
  source structurally (`@dxjs/dom` does not depend on those packages):
  - `asyncView` (alias `suspense`) renders the pending / error / empty / data
    states of a source; `keepPrevious` (default `true`) keeps the last data on
    screen during a refetch.
  - `awaitBlock` awaits a promise, or a thunk that re-runs when a signal it reads
    changes; a superseded promise never wins, and teardown invalidates the
    in-flight run.
  - `asyncList` binds the rows of an array source once, by key, so a refetch only
    touches the keys that changed; the pending/error/empty placeholder is a
    separate child.
  - `streamList` binds a `streamFeed` (any `Accessor<T[]>`) by key: only new or
    changed keys call `render()` — no re-render per message.
- **`examples/live-feed`** — a `streamFeed` of Kafka-envelope order events,
  keyed and windowed, rendered with `streamList`, with `size()`/`dropped()`
  counters; its tests drive a deterministic high-cadence source.

### Fixes

- `@dxjs/dom`: in a keyed `list()`, the reactive bindings (text, attributes,
  `.prop`, `?attr`, nested slots) of the rows the list **keeps** no longer go dead
  after the list first changes. Each row was built inside the list's effect, so it
  was owned by it and disposed on every re-run of the list — even when the row
  stayed on screen (event handlers kept working, which hid it). Every row now has
  its own root that lives exactly as long as the row: disposed when its key leaves
  the list, or when the list itself is disposed. Rows are built untracked, so a
  signal read while rendering a row no longer re-runs the whole list. Nested lists
  and lists inside a reactive slot follow the same rule; the non-keyed path (an
  array returned from an accessor) re-renders every row and was not affected, and
  hydration (`@dxjs/server`) already gave each row its own root.
  Disposing a top-level `list()` also removes rows added after mount. A row's
  disposal now also tears down what its template owns (listeners, nested lists),
  so the rows of a nested list die with their outer row. `streamList`,
  `asyncList` and an `awaitBlock` inside a row ride on the same rule.

## 1.2.0 — 2026-11-26

Additive release — new packages, exports and options; every 1.1.0 program keeps
compiling and behaving. It also closes every finding of the 2026-11-25 security
audit.

Distribution: the `@dxjs` scope on npmjs.com belongs to an unrelated account, so
the packages are **not on npm**. Each one is attached to the GitHub Release as an
`npm pack` tarball (`npm install <tarball-url>`). 1.1.0 never reached npm either
(its release job failed before publishing).

### Protocol-neutral transport (ADR 0001)

- **@dxjs/transport** — a `Transport` port (method descriptors + call context)
  with adapters: REST, embedded, **SSE** (reconnect + `Last-Event-ID` resume,
  capped back-off with jitter), **WebSocket** server-streaming (`wsAdapter`,
  auth sent as an authorization frame), `composeTransport`, interceptors, and
  `liveSignal` for streams.
- **@dxjs/edge** — a native-gRPC adapter (`grpcNativeAdapter`).
- New packages over the port: **@dxjs/openapi** (OpenAPI document → runtime
  descriptors + validators), **@dxjs/seiva** (the Seiva profile, structured
  `SeivaError`), **@dxjs/soap** and **@dxjs/proto**.
- The `seiva-console` example runs on the port and shows a structured
  `SeivaError` to the user.

### Security (audit 2026-11-25 — H1–H5, M1–M11, L1–L13)

- XSS/injection: `javascript:`/`data:` URLs sanitised on `href`/`src`/`action`
  (client + SSR); CSV/formula injection neutralised in table export; SSR never
  emits inline `on*` handlers; hydration refuses raw-HTML `.prop`; SOAP tag and
  operation names escaped/validated.
- Resource bounds: bounded regex use (ReDoS); a throwing effect no longer wedges
  the graph; SSE buffer and reconnects bounded; `resource()` retries idempotent;
  `dataTable` search debounced (`debounce`, default 150 ms).
- SSR streaming: `renderToString`/`Chunks`/`Stream` take
  `StreamOptions { timeout, concurrency, signal }`; a Suspense boundary that times
  out, rejects or aborts degrades to its fallback instead of hanging the response.
- Router params decoded safely (a malformed `%`-escape no longer throws), plus the
  rest of the LOW tier.

### Fixes

- `@dxjs/server`: never calls `@event` handlers or refs while rendering;
  `render.ts` compiles under `noUncheckedIndexedAccess`.
- Build: `devtools` compiles after `dom`.

## 1.1.0 — 2026-11-25

Additive release — new exports and options only; every 1.0.0 program keeps
compiling and behaving. The hard invariants (no eval / no inline handlers,
strict-CSP safe, deterministic teardown, escaped data) are unchanged.

### `@dxjs/ui`

- **Component kit v2** — a Tailwind-grade refinement of the design tokens (a
  compact type/space scale, graduated radii/shadows, a full neutral ramp, focus
  rings) plus a **Bootstrap-style size scale** `xs·sm·md·lg·xl·xxl` (≡ `1–6`) on
  the controls.
- **New components**: `button` (variants + sizes + loading), `badge`, `input`,
  `textarea`, `field`, `select`, `switchToggle`, `checkbox`, `radioGroup`,
  `alert`, `modal`, `tooltip`, `skeleton`, `spinner`, `progress`, `meter`,
  `emptyState`, `tabs`, `segmented`, `breadcrumb`, `navPanel`, `avatar`,
  `divider`, `searchableSelect`, `datePicker`, `timer`, `sparkline`, `metric` /
  `metricGrid`, `calendar` (UTC + Intl + holiday engine), `gantt`, `planner`,
  `image`, `video`, `carousel`, `worldMap`, `starRating`, `tableList`,
  `searchFilter` (Odoo-style, Ctrl/⌘+K).
- **Table export** — `toCsv` / `toXls` / `toXlsx` (a real OOXML workbook written
  with a self-contained zip + CRC-32) and an export menu wired into `dataTable`
  and `tableList`.
- **Holiday engine** (`holidays.ts`) — Easter computus + fixed/nth-weekday rules,
  a built-in Angola (`pt-AO`) set, and a pluggable `registerHolidays`.
- **Richer tables** — `dataTable`/`tableList` gain selection, row click, loading
  skeletons, sticky header, column alignment, density and striping.
- **Responsive `appShell`** — a hamburger + slide-in drawer below ~860px.

### Docs

- The documentation site is rebuilt in the delonix style (sticky topbar,
  3-column layout, grouped side nav, right TOC), **bilingual pt-AO / EN** with a
  live language switch, CSP-safe **syntax highlighting**, CDN (esm.sh) vs Node
  (npm install) runnable examples, a **Desktop / Mobile preview** toggle, and a
  page per component (Usage + how to Populate).

## 1.0.0 — 2026-11-24

First stable release. The public API of each package is now under the semver
contract, and the hard invariants hold across every package: **no eval / no inline
handlers**, **strict-CSP safe** (`script-src 'self'; style-src 'self'`),
**deterministic teardown**, and **data escaped** through safe DOM sinks.

### Packages

Core & rendering
- **@dxjs/core** — fine-grained reactivity (signal/computed/effect/batch/untrack/
  createRoot/onCleanup/onError), context DI, and a zero-cost DevTools inspector hook.
- **@dxjs/dom** — the safe reactive renderer (`html`, `list`, JSX bridge, `ref`).
- **@dxjs/jsx** — type-safe automatic JSX runtime over the one renderer.
- **@dxjs/component** — components + lifecycle, and a router with **nested routes,
  shared layouts (`Outlet`) and per-route loaders**.

Platform
- **@dxjs/server** — SSR string + **streaming** rendering (`renderToStream`),
  `suspense()` and `errorBoundary()`, plus fine-grained hydration.
- **@dxjs/transport** — REST, reactive resources, multiplexed SSE (reconnect/
  backoff/resume), and a Connect/gRPC client.
- **@dxjs/edge** — runtime-agnostic Web-fetch handler + native HTTP/2 gRPC.
- **@dxjs/i18n** — reactive locale, message interpolation, Intl formatting;
  **pt-AO / Kwanza (AOA) by default**.

Kit & Cloud Shell
- **@dxjs/ui** — the component kit (appShell, cards, dataTable, virtualList),
  now with an **accessibility pass** (ARIA + keyboard), a **type/spacing token
  scale** and a **light/dark theme** (`createThemeController`).
- **@dxjs/charts** — Chart.js integration (exempt from the size budget).
- **@dxjs/query** / **@dxjs/forms** — React-parity data + forms.
- **@dxjs/canvas** — reactive node-graph for pipelines/architecture diagrams.
- **@dxjs/terminal** — resilient web terminal riding a transport LiveSource.
- **@dxjs/logs** — virtualized multi-source log viewer.
- **@dxjs/k8s** — Kubernetes resource explorer (watch store + resourceVersion cursor).
- **@dxjs/shell** — command palette, idempotent toasts, topology graph.

Tooling
- **@dxjs/dev** — a CSP-safe dev server with HMR that preserves signal state
  across an edit.
- **@dxjs/devtools** — a signals inspector over the core hook.

### Proofs
- `npm run check` — no-eval + jsx-types gates, 201 tests, size budgets — all green.
- `examples/cloud-shell` composes the stack and runs in a real browser under the
  strict CSP with zero violations (`npm run test:shell`).
