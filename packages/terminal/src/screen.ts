// @dxjs/terminal/screen — a terminal for a console or a shell: a grid of cells, colours,
// the alternate screen, and every key sent as it is pressed. `createTerminal`, in the
// package's main entry, stays the one for a log. See ADR 0035.
//
// Strict CSP: text goes through `textContent`, colours through the CSSOM
// (`element.style`), which `style-src` does not restrict. No markup is ever parsed.

import { signal, onCleanup, type Accessor } from "@dxjs/core";
import { html, type TemplateResult } from "@dxjs/dom";
import { createVt, lineText, BOLD, DIM, ITALIC, UNDERLINE, INVERSE, HIDDEN, STRIKE, type Cell, type Line, type Style } from "./vt.ts";
import { keyToData, pasteToData } from "./keys.ts";

export interface ScreenLabels {
  /** Name of the keyboard field. */
  input: string;
  /** Name of the readable copy of the screen. */
  screen: string;
  /** How to leave with the keyboard. It is on screen too, under the grid. */
  leave: string;
}

export interface ScreenOptions {
  /** What the keyboard and a paste send, as they happen: `(b) => channel.send(b)`. */
  onData?: (data: Uint8Array) => void;
  /** The size changed: tell the other side, so its programs draw to fit. */
  onResize?: (cols: number, rows: number) => void;
  /** Size until the view measures its own. Default 80 × 24. */
  cols?: number;
  rows?: number;
  /** Follow the size of the element. Default true. */
  fit?: boolean;
  /** Lines kept above the screen. Default 1000. */
  scrollback?: number;
  /** Texts for a screen reader, in the language of the page. */
  labels?: Partial<ScreenLabels>;
}

export interface ScreenTerminal {
  /** Bytes, or text, from the other side. A character or a sequence may be split
   *  between two calls. */
  write(data: Uint8Array | string): void;
  /** The text on screen, one string for each row. Reactive. */
  lines: Accessor<string[]>;
  cols: Accessor<number>;
  rows: Accessor<number>;
  resize(cols: number, rows: number): void;
  view(): TemplateResult;
  /** Put the keyboard in the terminal. */
  focus(): void;
}

const LABELS: ScreenLabels = {
  input: "Terminal input",
  screen: "Terminal screen",
  leave: "Every key goes to the terminal. To leave: Ctrl+Shift+Enter, then Tab.",
};

/** The first 16 colours. A page re-points them: `--dx-ansi-1` is red. */
const ANSI = [
  "#1f2937", "#f87171", "#4ade80", "#facc15", "#60a5fa", "#e879f9", "#22d3ee", "#e5e7eb",
  "#6b7280", "#fca5a5", "#86efac", "#fde047", "#93c5fd", "#f0abfc", "#67e8f9", "#ffffff",
];

function cssColour(c: number): string {
  if (c >= 0x1000000) return `#${(c - 0x1000000).toString(16).padStart(6, "0")}`;
  if (c < 16) return `var(--dx-ansi-${c}, ${ANSI[c]})`;
  if (c > 231) return `rgb(${Array(3).fill((c - 232) * 10 + 8).join()})`;
  const part = (n: number): number => (n % 6 ? (n % 6) * 40 + 55 : 0);
  return `rgb(${part(Math.floor((c - 16) / 36))},${part(Math.floor((c - 16) / 6))},${part(c - 16)})`;
}

const FLAGS: Array<[number, string]> = [
  [BOLD, "is-bold"], [DIM, "is-dim"], [ITALIC, "is-italic"], [UNDERLINE, "is-underline"], [STRIKE, "is-strike"], [HIDDEN, "is-hidden"],
];

function paint(el: HTMLElement, s: Style): void {
  const swap = s.on & INVERSE;
  const [fg, bg] = swap ? [s.bg, s.fg] : [s.fg, s.bg];
  // The default colours, swapped, are the two tokens of the terminal itself.
  if (fg !== -1 || swap) el.style.color = fg === -1 ? "var(--dx-screen-bg, #0b1120)" : cssColour(fg);
  if (bg !== -1 || swap) el.style.backgroundColor = bg === -1 ? "var(--dx-screen-ink, #e5e7eb)" : cssColour(bg);
  for (const [flag, name] of FLAGS) if (s.on & flag) el.classList.add(name);
}

const PLAIN_KEY = "-1,-1,0";
const keyOf = (c: Cell): string => `${c.style.fg},${c.style.bg},${c.style.on}`;

/** Draw a line: one text for each run of cells that look the same. */
function drawLine(el: HTMLElement, line: Line, cursorAt: number): void {
  const nodes: Array<Node | string> = [];
  const { cells } = line;
  // The blanks at the end are not drawn, so a selection does not copy them.
  let end = cells.length;
  while (end && end - 1 !== cursorAt && cells[end - 1]!.text === " " && keyOf(cells[end - 1]!) === PLAIN_KEY) end--;
  for (let i = 0; i < end; ) {
    const first = cells[i]!;
    const key = keyOf(first);
    const alone = (at: number): boolean => at === cursorAt || cells[at]!.width === 2;
    let text = first.text;
    let next = i + first.width || i + 1;
    if (!alone(i)) while (next < end && !alone(next) && keyOf(cells[next]!) === key) text += cells[next++]!.text;
    if (key === PLAIN_KEY && !alone(i)) nodes.push(text);
    else {
      const span = document.createElement("span");
      span.textContent = text;
      paint(span, first.style);
      if (first.width === 2) span.classList.add("is-wide");
      if (i === cursorAt) span.classList.add("is-cursor");
      nodes.push(span);
    }
    i = next;
  }
  el.replaceChildren(...nodes);
}

let hints = 0;
/** A live region that is given a screenful at a time says nothing useful: at most this. */
const MAX_SPOKEN = 10;

export function createScreenTerminal(options: ScreenOptions = {}): ScreenTerminal {
  const vt = createVt(options);
  const labels = { ...LABELS, ...options.labels };
  const encoder = new TextEncoder();
  const send = (data: string): void => {
    if (data) options.onData?.(encoder.encode(data));
  };
  // Bumped on every change; the accessors read the emulator, which is not reactive.
  const version = signal(0);
  const read = <T>(f: () => T): Accessor<T> => () => (version(), f());
  const views = new Set<{ draw(): void; focus(): void }>();
  const changed = (): void => {
    version.set(version.peek() + 1);
    for (const v of views) v.draw();
  };

  const resize = (cols: number, rows: number): void => {
    const before = `${vt.cols},${vt.rows}`;
    vt.resize(cols, rows);
    if (`${vt.cols},${vt.rows}` === before) return;
    changed();
    options.onResize?.(vt.cols, vt.rows);
  };

  const mountView = (root: HTMLElement): void => {
    const part = <T extends HTMLElement>(name: string): T => root.querySelector<T>(`.dx-screen-${name}`)!;
    const grid = part("grid");
    const field = part<HTMLTextAreaElement>("in");
    const copy = part("copy");
    const spoken = part("live");
    const drawn = new WeakMap<Line, HTMLElement>();
    let cursorLine: Line | undefined;
    let frame = 0;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    // The first line not yet spoken, counted from the start of the session.
    let unspoken = 0;

    const draw = (): void => {
      frame = 0;
      const atEnd = grid.scrollTop + grid.clientHeight >= grid.scrollHeight - 4;
      const { x, y, visible } = vt.cursor;
      const under = vt.lines[y]!;
      if (cursorLine) cursorLine.dirty = true;
      under.dirty = true;
      cursorLine = under;
      // The elements follow the lines: one that scrolls keeps its element.
      const want = [...vt.history, ...vt.lines].map((line) => {
        let el = drawn.get(line);
        if (!el) {
          el = document.createElement("div");
          el.className = "dx-screen-line";
          drawn.set(line, el);
          line.dirty = true;
        }
        if (line.dirty) drawLine(el, line, line === under && visible ? x : -1);
        line.dirty = false;
        return el;
      });
      const kept = new Set<Node>(want);
      for (const el of [...grid.childNodes]) if (!kept.has(el)) el.remove();
      let at = grid.firstChild;
      for (const el of want) {
        if (at === el) at = at.nextSibling;
        else grid.insertBefore(el, at);
      }
      if (atEnd) grid.scrollTop = grid.scrollHeight;
      clearTimeout(quiet);
      quiet = setTimeout(speak, 150);
    };

    // For a screen reader: a copy to read at will, and the lines that were completed,
    // said once. A full-screen program redraws all the time, so there only the copy.
    const speak = (): void => {
      copy.textContent = vt.lines.map(lineText).join("\n").replace(/\n+$/, "");
      const first = vt.dropped;
      const all = [...vt.history, ...vt.lines];
      const end = first + vt.history.length + vt.cursor.y;
      if (!vt.modes.alternate) {
        if (end > unspoken) {
          const from = Math.max(unspoken, end - MAX_SPOKEN, first);
          spoken.textContent = all.slice(from - first, end - first).map(lineText).filter(Boolean).join("\n");
        }
        unspoken = end;
      }
    };

    const schedule = (): void => {
      frame ||= requestAnimationFrame(draw);
    };
    const handle = { draw: schedule, focus: () => field.focus() };
    views.add(handle);

    const listen = <E extends Event>(el: HTMLElement, type: string, f: (e: E) => void): void => {
      el.addEventListener(type, f as EventListener);
      onCleanup(() => el.removeEventListener(type, f as EventListener));
    };
    const mac = /Mac|iP(hone|ad)/.test(globalThis.navigator?.platform ?? "");
    listen<KeyboardEvent>(field, "keydown", (e) => {
      if (e.key === "Enter" && e.ctrlKey && e.shiftKey) {
        // The documented way out: the readable copy takes the focus, and Tab goes on.
        e.preventDefault();
        copy.focus();
        return;
      }
      if (e.shiftKey && !e.ctrlKey && !e.altKey && (e.key === "PageUp" || e.key === "PageDown") && !vt.modes.alternate) {
        e.preventDefault();
        grid.scrollTop += (e.key === "PageUp" ? -1 : 1) * grid.clientHeight;
        return;
      }
      // Ctrl+Shift+letter and Ctrl+Insert, Shift+Insert are the browser's copy and paste.
      if ((e.ctrlKey && e.shiftKey && e.key.length === 1) || (e.key === "Insert" && (e.ctrlKey || e.shiftKey))) return;
      const data = keyToData(e, { appCursor: vt.modes.appCursor, altWrites: mac });
      if (data === undefined) return;
      e.preventDefault();
      grid.scrollTop = grid.scrollHeight;
      send(data);
    });
    // What a key event does not say comes as text: a composition, a dead key, a phone.
    const typed = (): void => {
      const text = field.value;
      field.value = "";
      send(text.replace(/\n/g, "\r"));
    };
    listen<InputEvent>(field, "input", (e) => e.isComposing || typed());
    listen(field, "compositionend", typed);
    listen<ClipboardEvent>(field, "paste", (e) => {
      e.preventDefault();
      send(pasteToData(e.clipboardData?.getData("text/plain") ?? "", vt.modes.bracketedPaste));
    });
    // A click puts the keyboard in the terminal, but a selection is being made to copy.
    listen(grid, "mouseup", () => {
      if (document.getSelection()?.isCollapsed !== false) field.focus();
    });

    if (options.fit !== false && typeof ResizeObserver === "function") {
      const ruler = document.createElement("span");
      ruler.className = "dx-screen-ruler";
      ruler.textContent = "0".repeat(100);
      grid.after(ruler);
      const observer = new ResizeObserver(() => {
        const cell = ruler.getBoundingClientRect();
        const css = getComputedStyle(grid);
        const width = grid.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
        const height = grid.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
        // Nothing to measure: hidden, or without a stylesheet.
        if (cell.width > 0 && cell.height > 0 && width > 0 && height > 0) resize((width * 100) / cell.width, height / cell.height);
      });
      observer.observe(grid);
      onCleanup(() => observer.disconnect());
    }
    onCleanup(() => {
      views.delete(handle);
      cancelAnimationFrame(frame);
      clearTimeout(quiet);
    });
    draw();
  };

  return {
    write(data) {
      vt.write(data);
      changed();
    },
    lines: read(() => vt.lines.map(lineText)),
    cols: read(() => vt.cols),
    rows: read(() => vt.rows),
    resize,
    focus: () => views.forEach((v) => v.focus()),
    view: () => {
      const hint = `dx-screen-hint-${++hints}`;
      return html`<div class="dx-screen" ref=${mountView}>
      <div class="dx-screen-grid" aria-hidden="true" dir="ltr"></div>
      <textarea
        class="dx-screen-in"
        aria-label=${labels.input}
        aria-describedby=${hint}
        autocapitalize="off"
        autocomplete="off"
        autocorrect="off"
        spellcheck="false"
      ></textarea>
      <pre class="dx-screen-copy" role="region" tabindex="-1" aria-label=${labels.screen}></pre>
      <div class="dx-screen-live" role="log" aria-live="polite"></div>
      <div class="dx-screen-hint" id=${hint}>${labels.leave}</div>
    </div>`;
    },
  };
}

export { keyToData, pasteToData, type KeyLike, type KeyModes } from "./keys.ts";
export { createVt, lineText, type Vt, type VtOptions, type Cell, type Line, type Style } from "./vt.ts";
