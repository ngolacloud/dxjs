# @dxjs/logs

A virtualized, multi-source log viewer. Lines arrive from many sources, are merged
in time order, and are filtered reactively by minimum level, active sources and a
text query. Only the visible window is rendered (via `@dxjs/ui` virtualList), so a
viewer with tens of thousands of lines keeps a handful of DOM nodes.

```ts
import { createLogViewer } from "@dxjs/logs";

const logs = createLogViewer({ height: 480, rowHeight: 22 });
logs.append({ ts: Date.now(), source: "api", level: "info", text: "started" });
logs.append({ ts: Date.now(), source: "db",  level: "warn", text: "slow query" });

logs.setMinLevel("warn");          // hide debug/info
logs.setSources(["api"]);          // only this source (null = all)
logs.setQuery("slow");             // text filter

render(() => logs.view(), host);   // virtualized <div> list
```

Text goes through the safe textContent sink (escaped) and layout is classes only
→ strict-CSP safe. Feed `append()` from any stream (e.g. a @dxjs/transport
LiveSource topic).

## Levels from the wire

`setMinLevel` takes `debug`, `info`, `warn` or `error`. Lines from other systems
use other names, and none of them is dropped:

- `trace` and `verbose` rank as `debug`; `notice` as `info`; `warning` as `warn`;
  `err` as `error`.
- `fatal`, `critical` and any level the viewer does not know rank **above**
  `error`, so no filter hides them. The line a failing system writes last is
  the one that must stay on screen.

## Cost of a line

An append is amortised O(1): a line that arrives in time order goes to the end,
and one that arrives late is placed by binary search. The filtered view follows
appends and the lines that fall off the ring, so each line is filtered once, not
on every read. Changing a filter reads the buffer again, once. Each read of
`lines()` still returns a new array, which is a copy of the visible lines.
