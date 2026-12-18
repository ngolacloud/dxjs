// @dxjs/logs — a virtualized, multi-source log viewer for the Cloud Shell.
//
// Lines arrive from many sources (append()), are merged in time order, and are
// filtered reactively by minimum level, active sources and a text query. Only the
// visible window is rendered — it reuses @dxjs/ui's virtualList — so a viewer with
// tens of thousands of lines keeps a handful of DOM nodes. Text goes through the
// safe textContent sink (escaped); layout is classes only → strict-CSP safe.

import { signal, computed, type Accessor } from "@dxjs/core";
import { html, type TemplateResult } from "@dxjs/dom";
import { virtualList } from "@dxjs/ui";

export type LogLevel = "debug" | "info" | "warn" | "error";
const RANK: Record<string, number> = {
  trace: 0, verbose: 0, debug: 0,
  info: 1, notice: 1,
  warn: 2, warning: 2,
  error: 3, err: 3,
};
/** A level from the wire, ranked: the usual aliases join their level; `fatal`,
 *  `critical` and any level we do not know rank above `error`, so no filter ever
 *  hides them (F137: they used to vanish). */
const rankOf = (level: string): number => RANK[level] ?? 4;

export interface LogLine {
  ts: number;
  source: string;
  level: LogLevel;
  text: string;
}

export interface LogViewerOptions {
  /** Ring-buffer cap; oldest lines drop off. Default 10000. */
  maxLines?: number;
  /** Fixed row height in px (for virtualization). Default 22. */
  rowHeight?: number;
  /** Viewport height in px. Default 480. */
  height?: number;
  /** "time" sorts by ts across sources; "arrival" keeps append order. Default "time". */
  order?: "time" | "arrival";
}

export interface LogViewer {
  /** Ingest one or more lines from any source. */
  append(line: LogLine | LogLine[]): void;
  /** Reactive, filtered + ordered lines (the model the view renders). */
  lines: Accessor<LogLine[]>;
  /** Distinct source names seen so far (reactive). */
  sources: Accessor<string[]>;
  /** Keep only lines at or above `level`. */
  setMinLevel(level: LogLevel): void;
  /** Restrict to these sources (null/empty = all). */
  setSources(active: string[] | null): void;
  /** Case-insensitive substring filter over the text. */
  setQuery(q: string): void;
  /** Drop every line. */
  clear(): void;
  /** The virtualized view (use in component context). */
  view(): TemplateResult;
}

export function createLogViewer(options: LogViewerOptions = {}): LogViewer {
  const maxLines = options.maxLines ?? 10000;
  const rowHeight = options.rowHeight ?? 22;
  const height = options.height ?? 480;
  const order = options.order ?? "time";

  const rev = signal(0);
  const sourceNames = signal<string[]>([]);
  const minLevel = signal<LogLevel>("debug");
  const activeSources = signal<Set<string> | null>(null);
  const query = signal("");

  // F136: an append used to concat, sort and copy the whole buffer, and every read
  // filtered it all again: 8000 lines one at a time took 1.8 s. Now the live lines
  // are buffer[start..]; lines that fall off stay before `start` until the buffer
  // is compacted, at most once per `maxLines` appends, so the filtered view
  // follows appends and drops without starting over.
  let buffer: LogLine[] = [];
  let start = 0;
  let rebuild = false; // out-of-order insert, compaction or clear: indices moved
  const counts = new Map<string, number>();
  const count = (source: string, by: number): void => {
    const n = (counts.get(source) ?? 0) + by;
    if (n) counts.set(source, n);
    else counts.delete(source);
  };

  const append = (line: LogLine | LogLine[]): void => {
    const incoming = Array.isArray(line) ? line : [line];
    if (incoming.length === 0) return;
    const known = counts.size;
    for (const l of incoming) {
      count(l.source, 1);
      const last = buffer.length > start ? buffer[buffer.length - 1]! : undefined;
      if (order === "arrival" || !last || l.ts >= last.ts) {
        buffer.push(l);
        continue;
      }
      // After the last line with ts <= l.ts: equal stamps keep arrival order.
      let lo = start;
      let hi = buffer.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (buffer[mid]!.ts <= l.ts) lo = mid + 1;
        else hi = mid;
      }
      buffer.splice(lo, 0, l);
      rebuild = true;
    }
    for (; buffer.length - start > maxLines; start++) count(buffer[start]!.source, -1);
    if (start > maxLines) {
      buffer = buffer.slice(start);
      start = 0;
      rebuild = true;
    }
    if (counts.size !== known) sourceNames.set([...counts.keys()].sort());
    rev.update((n) => n + 1);
  };

  let shown: LogLine[] = []; // the filtered live lines, in buffer order
  let upTo = 0; // buffer[upTo..] has not been filtered yet
  let dropped = 0; // buffer[dropped..start] fell off but may still be in `shown`
  let filterKey: unknown[] = [];
  const lines = computed<LogLine[]>(() => {
    rev();
    const min = rankOf(minLevel());
    const active = activeSources();
    const q = query().trim().toLowerCase();
    const key = [min, active, q];
    if (rebuild || key.some((k, i) => k !== filterKey[i])) {
      rebuild = false;
      filterKey = key;
      shown = [];
      upTo = dropped = start;
    }
    // `shown` is in buffer order, so what fell off is at its front.
    let gone = 0;
    for (; dropped < start; dropped++) if (shown[gone] === buffer[dropped]) gone++;
    shown.splice(0, gone);
    for (; upTo < buffer.length; upTo++) {
      const l = buffer[upTo]!;
      if (
        rankOf(l.level) >= min &&
        (!active || active.size === 0 || active.has(l.source)) &&
        (!q || l.text.toLowerCase().includes(q))
      )
        shown.push(l);
    }
    return shown.slice();
  });

  const view = (): TemplateResult =>
    virtualList<LogLine>({
      rows: () => lines(),
      rowHeight,
      height,
      key: (_row, index) => index,
      render: (l) => html`<div class=${"dx-log-row is-" + l.level}>
        <span class="dx-log-src">${l.source}</span>
        <span class="dx-log-lvl">${l.level}</span>
        <span class="dx-log-txt">${l.text}</span>
      </div>`,
    });

  return {
    append,
    lines: () => lines(),
    sources: () => sourceNames(),
    setMinLevel: (level) => minLevel.set(level),
    setSources: (active) => activeSources.set(active && active.length ? new Set(active) : null),
    setQuery: (q) => query.set(q),
    clear: () => {
      buffer = [];
      start = 0;
      rebuild = true;
      counts.clear();
      sourceNames.set([]);
      rev.update((n) => n + 1);
    },
    view,
  };
}
