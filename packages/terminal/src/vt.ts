// The screen of a VT terminal: bytes in, a grid of cells out. No DOM here.
//
// It implements the part of ECMA-48 and xterm that a Linux login, bash, less, vi and
// top use (ADR 0035 has the list). The bytes are hostile: a sequence it does not know
// is consumed and never shown, nothing is ever answered, and every count, parameter
// and buffer has a limit.

/** Bold, dim, italic… as bits of `Style.on`. */
export const BOLD = 1, DIM = 2, ITALIC = 4, UNDERLINE = 8, INVERSE = 16, HIDDEN = 32, STRIKE = 64;

/** How a cell looks. A colour is -1 (the default), 0–255 (the palette), or RGB + 2^24. */
export interface Style {
  fg: number;
  bg: number;
  on: number;
}

export interface Cell {
  /** One character with its combining marks; "" for the second half of a wide one. */
  text: string;
  /** Columns it takes. */
  width: 0 | 1 | 2;
  style: Style;
}

export interface Line {
  cells: Cell[];
  /** Set when the cells change, for a view to clear. */
  dirty: boolean;
}

export interface VtOptions {
  cols?: number;
  rows?: number;
  /** Lines kept above the normal screen. Default 1000. */
  scrollback?: number;
}

export interface Vt {
  readonly cols: number;
  readonly rows: number;
  /** The rows on screen, top first. */
  readonly lines: readonly Line[];
  /** What scrolled off the normal screen, oldest first. Empty on the alternate one. */
  readonly history: readonly Line[];
  /** How many lines `history` has dropped or cleared so far. */
  readonly dropped: number;
  readonly cursor: { x: number; y: number; visible: boolean };
  /** Modes that change what the keyboard sends, and which screen is shown. */
  readonly modes: { appCursor: boolean; bracketedPaste: boolean; alternate: boolean };
  write(data: Uint8Array | string): void;
  resize(cols: number, rows: number): void;
}

const PLAIN: Style = { fg: -1, bg: -1, on: 0 };
const MAX_COLS = 1000;
const MAX_ROWS = 500;
const MAX_PARAMS = 32;
const MAX_PARAM = 65535;
/** Combining marks kept on one cell. */
const MAX_MARKS = 8;

const clamp = (n: number, lo: number, hi: number): number => (n < lo ? lo : n > hi ? hi : n);
const size = (n: number, max: number): number => clamp(Math.floor(n) || 1, 1, max);
const blank = (style: Style): Cell => ({ text: " ", width: 1, style });

/** The text of a line, without the blanks at its end. */
export const lineText = (l: Line): string =>
  l.cells.map((c) => (c.style.on & HIDDEN ? " ".repeat(c.width) : c.text)).join("").replace(/ +$/, "");

// East Asian Wide and Fullwidth (UAX #11), as [from, to] pairs. Emoji come from the
// engine's own Unicode data.
const WIDE = [
  0x1100, 0x115f, 0x2329, 0x232a, 0x2e80, 0x303e, 0x3041, 0xa4cf, 0xa960, 0xa97f, 0xac00, 0xd7a3, 0xf900, 0xfaff, 0xfe10,
  0xfe19, 0xfe30, 0xfe6f, 0xff01, 0xff60, 0xffe0, 0xffe6, 0x16fe0, 0x18dff, 0x1aff0, 0x1b2ff, 0x1f200, 0x1f2ff, 0x20000, 0x3fffd,
];
const ZERO = /^[\p{Mn}\p{Me}\u200c\u200d\u1160-\u11ff]$/u;
const EMOJI = /^\p{Emoji_Presentation}$/u;
// Format characters, the bidirectional ones first of all: they reorder what is read
// around them. The soft hyphen is drawn; the joiners belong to the letter before them.
const DROPPED = /^[\p{Cf}\p{Zl}\p{Zp}\p{Cs}]$/u;

function widthOf(ch: string, code: number): -1 | 0 | 1 | 2 {
  if (code < 0x300) return code === 0xad || code >= 0xa0 || code < 0x7f ? 1 : -1;
  if (ZERO.test(ch)) return 0;
  if (DROPPED.test(ch)) return -1;
  for (let i = 0; i < WIDE.length && code >= WIDE[i]!; i += 2) if (code <= WIDE[i + 1]!) return 2;
  return EMOJI.test(ch) ? 2 : 1;
}

// The DEC line-drawing set, from "`" to "~".
const DRAWING = "◆▒␉␌␍␊°±␤␋┘┐┌└┼⎺⎻─⎼⎽├┤┴┬│≤≥π≠£·";

type State = "ground" | "escape" | "charset" | "skip1" | "csi" | "string";

interface Saved {
  x: number;
  y: number;
  style: Style;
  drawing: boolean[];
  shift: number;
  origin: boolean;
}

export function createVt(options: VtOptions = {}): Vt {
  let cols = size(options.cols ?? 80, MAX_COLS);
  let rows = size(options.rows ?? 24, MAX_ROWS);
  const keep = Math.max(0, options.scrollback ?? 1000);

  let style = PLAIN;
  const newLine = (s: Style = style): Line => {
    // An erased cell takes the current background and nothing else (`bce`).
    const c = blank(s.bg === -1 ? PLAIN : { ...PLAIN, bg: s.bg });
    return { cells: Array.from({ length: cols }, () => c), dirty: true };
  };
  const newScreen = (): Line[] => Array.from({ length: rows }, () => newLine(PLAIN));

  let normal = newScreen();
  let lines = normal;
  let history: Line[] = [];
  let dropped = 0;

  let x = 0, y = 0;
  let wrapNext = false; // the last column was written: the next character wraps first
  let top = 0, bottom = rows - 1; // the scroll region
  let tabs = new Set<number>();
  // G0 and G1, and which of them is in use.
  let drawing = [false, false];
  let shift = 0;
  let autowrap = true, insert = false, origin = false, visible = true;
  let appCursor = false, bracketedPaste = false;
  let last = ""; // for REP
  const home = (): Saved => ({ x: 0, y: 0, style: PLAIN, drawing: [false, false], shift: 0, origin: false });
  let saved = [home(), home()]; // one for each screen

  const resetTabs = (): void => {
    tabs = new Set(Array.from({ length: Math.ceil(MAX_COLS / 8) }, (_, i) => i * 8));
  };
  resetTabs();

  const touch = (row: number): Cell[] => {
    lines[row]!.dirty = true;
    return lines[row]!.cells;
  };
  const alternate = (): boolean => lines !== normal;

  const moveTo = (col: number, row: number): void => {
    x = clamp(col, 0, cols - 1);
    y = clamp(row, 0, rows - 1);
    wrapNext = false;
  };
  /** Rows of a request count from the region in origin mode. */
  const moveRow = (col: number, row: number): void =>
    origin ? moveTo(col, clamp(row + top, top, bottom)) : moveTo(col, row);

  /** Half of a wide character cannot stay without the other. */
  const mend = (cells: Cell[], at: number): void => {
    if (cells[at]?.width === 0) {
      if (cells[at - 1]?.width === 2) cells[at - 1] = blank(cells[at - 1]!.style);
      cells[at] = blank(cells[at]!.style);
    }
  };

  const erase = (row: number, from: number, to: number): void => {
    const cells = touch(row);
    mend(cells, from);
    mend(cells, to);
    cells.splice(from, to - from, ...newLine().cells.slice(0, Math.max(0, to - from)));
  };
  /** Insert (n > 0) or delete (n < 0) cells at the cursor. */
  const shiftCells = (n: number): void => {
    const cells = touch(y);
    const count = Math.min(Math.abs(n), cols - x);
    const fill = newLine().cells.slice(0, count);
    mend(cells, x);
    if (n > 0) {
      mend(cells, cols - count);
      cells.splice(cols - count, count);
      cells.splice(x, 0, ...fill);
    } else {
      mend(cells, x + count);
      cells.splice(x, count);
      cells.push(...fill);
    }
  };

  const remember = (l: Line): void => {
    // The blanks at the end say nothing: a short line costs what it holds.
    let end = l.cells.length;
    while (end && l.cells[end - 1]!.text === " " && l.cells[end - 1]!.style === PLAIN) end--;
    l.cells.length = end;
    history.push(l);
    if (history.length > keep) {
      history.shift();
      dropped++;
    }
  };
  /** Move rows from `from` to the end of the region: up for n > 0, down for n < 0. */
  const scroll = (n: number, from = top): void => {
    const count = Math.min(Math.abs(n), bottom - from + 1);
    for (let i = 0; i < count; i++) {
      if (n > 0) {
        const [gone] = lines.splice(from, 1);
        lines.splice(bottom, 0, newLine());
        if (from === 0 && top === 0 && !alternate()) remember(gone!);
      } else {
        lines.splice(bottom, 1);
        lines.splice(from, 0, newLine());
      }
    }
  };
  const lineFeed = (): void => {
    if (y === bottom) scroll(1);
    else if (y < rows - 1) y++;
    wrapNext = false;
  };

  const put = (ch: string, code: number): void => {
    const width = widthOf(ch, code);
    if (width < 0) return;
    if (width === 0) {
      // On the character before the cursor, or under it when a wrap is waiting.
      let at = wrapNext ? x : x - 1;
      const cells = touch(y);
      if (cells[at]?.width === 0) at--;
      const c = cells[at];
      if (c && c.text !== " " && [...c.text].length <= MAX_MARKS) cells[at] = { ...c, text: c.text + ch };
      return;
    }
    if (width > cols) return;
    if (wrapNext && autowrap) {
      x = 0;
      lineFeed();
    }
    wrapNext = false;
    if (x + width > cols) {
      if (!autowrap) x = cols - width;
      else {
        x = 0;
        lineFeed();
      }
    }
    if (insert) shiftCells(width);
    const cells = touch(y);
    mend(cells, x);
    mend(cells, x + width);
    cells[x] = { text: ch, width: width as 1 | 2, style };
    if (width === 2) cells[x + 1] = { text: "", width: 0, style };
    last = ch;
    x += width;
    if (x >= cols) {
      x = cols - 1;
      wrapNext = true;
    }
  };

  const save = (): void => {
    saved[+alternate()] = { x, y, style, drawing: [...drawing], shift, origin };
  };
  const restore = (): void => {
    const s = saved[+alternate()]!;
    ({ style, shift, origin } = s);
    drawing = [...s.drawing];
    moveTo(s.x, s.y);
  };
  const useScreen = (alt: boolean): void => {
    if (alt === alternate()) return;
    lines = alt ? newScreen() : normal;
    for (const l of lines) l.dirty = true;
    wrapNext = false;
  };
  const softReset = (): void => {
    style = PLAIN;
    drawing = [false, false];
    shift = top = 0;
    bottom = rows - 1;
    autowrap = visible = true;
    insert = origin = appCursor = wrapNext = false;
    saved = [home(), home()];
  };
  const clearHistory = (): void => {
    dropped += history.length;
    history = [];
  };
  const reset = (): void => {
    softReset();
    bracketedPaste = false;
    normal = lines = newScreen();
    clearHistory();
    x = y = 0;
    resetTabs();
  };

  // --- the parser ---------------------------------------------------------------
  let state: State = "ground";
  // A CSI sequence: its parameters, each with its `:` sub-parameters, and the
  // characters that make it another command (`?` before them, "!" after them).
  let params: number[][] = [];
  let mark = "";
  let charset = 0;
  let inOsc = false;

  const sgr = (): void => {
    for (let i = 0; i < params.length; i++) {
      const [p = 0, ...sub] = params[i]!;
      const next = { ...style };
      const colour = p === 38 || p === 48;
      if (p === 0) style = PLAIN;
      if (p === 0) continue;
      if (colour) {
        // 38;5;n and 38;2;r;g;b, or the same with colons and an empty colour space.
        let v = sub;
        if (!v.length) {
          const kind = params[i + 1]?.[0];
          const count = kind === 5 ? 2 : kind === 2 ? 4 : 1;
          v = params.slice(i + 1, i + 1 + count).map((q) => q[0] ?? 0);
          i += count;
        } else if (v[0] === 2 && v.length > 4) v = [2, ...v.slice(2)];
        const rgb = v.slice(1, 4);
        const c = v[0] === 5 ? v[1] ?? 0 : v[0] === 2 && rgb.length === 3 && rgb.every((n) => n < 256) ? 0x1000000 + rgb[0]! * 65536 + rgb[1]! * 256 + rgb[2]! : 256;
        if (c === 256 || (v[0] === 5 && c > 255)) continue;
        next[p === 38 ? "fg" : "bg"] = c;
      } else if (p >= 30 && p <= 37) next.fg = p - 30;
      else if (p === 39) next.fg = -1;
      else if (p >= 40 && p <= 47) next.bg = p - 40;
      else if (p === 49) next.bg = -1;
      else if (p >= 90 && p <= 97) next.fg = p - 82;
      else if (p >= 100 && p <= 107) next.bg = p - 92;
      else if (p === 4) next.on = sub[0] === 0 ? next.on & ~UNDERLINE : next.on | UNDERLINE;
      else {
        const set = ({ 1: BOLD, 2: DIM, 3: ITALIC, 7: INVERSE, 8: HIDDEN, 9: STRIKE, 21: UNDERLINE } as Record<number, number>)[p];
        const clear = ({ 22: BOLD | DIM, 23: ITALIC, 24: UNDERLINE, 27: INVERSE, 28: HIDDEN, 29: STRIKE } as Record<number, number>)[p];
        if (set) next.on |= set;
        else if (clear) next.on &= ~clear;
        else continue;
      }
      style = next;
    }
  };

  const setMode = (p: number, on: boolean): void => {
    if (mark === "") {
      if (p === 4) insert = on;
    } else if (p === 1) appCursor = on;
    else if (p === 6) {
      origin = on;
      moveRow(0, 0);
    } else if (p === 7) autowrap = on;
    else if (p === 25) visible = on;
    else if (p === 2004) bracketedPaste = on;
    else if (p === 47 || p === 1047) useScreen(on);
    else if (p === 1048) on ? save() : restore();
    else if (p === 1049 && on !== alternate()) {
      if (on) save();
      useScreen(on);
      if (!on) restore();
    }
  };

  const csi = (final: string): void => {
    const arg = (i: number): number => params[i]?.[0] ?? 0;
    const n = arg(0) || 1; // a count: absent and 0 are both 1
    if (mark === "?" || mark === "") {
      if (final === "h" || final === "l") {
        for (const p of params) setMode(p[0] ?? 0, final === "h");
        return;
      }
    }
    if (mark === "!" && final === "p") softReset();
    // `CSI ? J` and `CSI ? K` erase like the plain ones; every other mark is another command.
    if (mark !== "" && !(mark === "?" && (final === "J" || final === "K"))) return;
    const inRegion = y >= top && y <= bottom;
    switch (final) {
      case "A": case "F":
        return moveTo(final === "F" ? 0 : x, Math.max(y - n, y >= top ? top : 0));
      case "B": case "e": case "E":
        return moveTo(final === "E" ? 0 : x, Math.min(y + n, y <= bottom ? bottom : rows - 1));
      case "C": case "a":
        return moveTo(x + n, y);
      case "D":
        return moveTo(x - n, y);
      case "G": case "`":
        return moveTo(n - 1, y);
      case "d":
        return moveRow(x, n - 1);
      case "H": case "f":
        return moveRow((arg(1) || 1) - 1, n - 1);
      case "I": case "Z": {
        const step = final === "I" ? 1 : -1;
        let to = x;
        for (let i = 0; i < Math.min(n, cols); i++) do to += step; while (to > 0 && to < cols - 1 && !tabs.has(to));
        return moveTo(to, y);
      }
      case "J": {
        const how = arg(0);
        if (how === 0) erase(y, x, cols);
        if (how === 1) erase(y, 0, x + 1);
        if (how === 3) return alternate() ? undefined : clearHistory();
        for (let r = 0; r < rows; r++) if (how === 2 || (how === 0 && r > y) || (how === 1 && r < y)) erase(r, 0, cols);
        wrapNext = false;
        return;
      }
      case "K": {
        const how = arg(0);
        if (how < 3) erase(y, how ? 0 : x, how === 1 ? x + 1 : cols);
        wrapNext = false;
        return;
      }
      case "X":
        erase(y, x, Math.min(cols, x + n));
        wrapNext = false;
        return;
      case "@": case "P":
        shiftCells(final === "@" ? n : -n);
        wrapNext = false;
        return;
      case "L": case "M":
        if (!inRegion) return;
        scroll(final === "L" ? -n : n, y);
        return moveTo(0, y);
      case "S": case "T":
        return scroll(final === "S" ? n : -n);
      case "b":
        if (last) for (let i = Math.min(n, cols * rows); i > 0; i--) put(last, last.codePointAt(0)!);
        return;
      case "g":
        if (arg(0) === 0) tabs.delete(x);
        if (arg(0) === 3) tabs.clear();
        return;
      case "m":
        return sgr();
      case "r": {
        const from = n - 1;
        const to = Math.min(arg(1) || rows, rows) - 1;
        if (from >= to) return;
        top = from;
        bottom = to;
        return moveRow(0, 0);
      }
      case "s":
        return save();
      case "u":
        return restore();
    }
  };

  const escape = (ch: string): void => {
    state = "ground";
    if (ch === "[") {
      state = "csi";
      params = [[]];
      mark = "";
    } else if ("]PX^_".includes(ch)) {
      state = "string";
      inOsc = ch === "]";
    } else if (ch === "(" || ch === ")") {
      state = "charset";
      charset = ch === "(" ? 0 : 1;
    } else if (ch >= " " && ch <= "/") state = "skip1";
    else if (ch === "7") save();
    else if (ch === "8") restore();
    else if (ch === "D") lineFeed();
    else if (ch === "E") {
      x = 0;
      lineFeed();
    } else if (ch === "M") {
      if (y === top) scroll(-1);
      else moveTo(x, y - 1);
      wrapNext = false;
    } else if (ch === "H") tabs.add(x);
    else if (ch === "c") reset();
  };

  const control = (code: number): void => {
    if (code === 8) moveTo(x - 1, y);
    else if (code === 9) {
      let to = x + 1;
      while (to < cols - 1 && !tabs.has(to)) to++;
      if (!wrapNext) moveTo(to, y);
    } else if (code === 10 || code === 11 || code === 12) lineFeed();
    else if (code === 13) moveTo(0, y);
    else if (code === 14 || code === 15) shift = 15 - code;
  };

  const step = (ch: string, code: number): void => {
    if (code === 0x1b) {
      state = "escape"; // it ends whatever was open, a string too: its `\` does nothing
      return;
    }
    if (state === "string") {
      if (code === 0x18 || code === 0x1a || (code === 7 && inOsc)) state = "ground";
      return;
    }
    if (code < 32) {
      if (code === 0x18 || code === 0x1a) state = "ground";
      else control(code); // also in the middle of a sequence, as a VT does
      return;
    }
    if (state === "ground") {
      if (code < 0x7f && drawing[shift] && code >= 0x60) put(DRAWING[code - 0x60]!, 0x2500);
      else put(ch, code);
    } else if (state === "csi") {
      const current = params[params.length - 1]!;
      if (ch >= "0" && ch <= "9") {
        const i = Math.max(0, current.length - 1);
        current[i] = Math.min((current[i] ?? 0) * 10 + (code - 48), MAX_PARAM);
      } else if (ch === ":") {
        if (!current.length) current.push(0);
        if (current.length < 8) current.push(0);
      } else if (ch === ";") {
        // Past the limit, what follows is read into the last one and changes nothing known.
        if (params.length < MAX_PARAMS) params.push([]);
        else mark = "too long";
      } else if (ch >= "@" && ch <= "~") {
        state = "ground";
        csi(ch);
      } else if (mark.length < 8) mark += ch;
    } else if (state === "charset") {
      state = "ground";
      drawing[charset] = ch === "0";
    } else if (state === "skip1") {
      if (ch > "/") state = "ground";
    } else escape(ch);
  };

  const decoder = new TextDecoder();
  let half = ""; // a string chunk may end between the halves of a surrogate pair
  const write = (data: Uint8Array | string): void => {
    let text = typeof data === "string" ? half + data : decoder.decode(data, { stream: true });
    if (typeof data === "string") {
      half = /[\ud800-\udbff]$/.exec(text)?.[0] ?? "";
      if (half) text = text.slice(0, -1);
    }
    for (const ch of text) step(ch, ch.codePointAt(0)!);
  };

  const fit = (screen: Line[], isNormal: boolean): void => {
    for (const l of screen) {
      if (l.cells.length > cols) {
        mend(l.cells, cols);
        l.cells.length = cols;
      } else l.cells.push(...newLine(PLAIN).cells.slice(l.cells.length));
      l.dirty = true;
    }
    while (screen.length < rows) screen.push(newLine(PLAIN));
    // Fewer rows: first the empty ones under the cursor go, then the top ones.
    const at = isNormal && alternate() ? saved[0]! : null;
    while (screen.length > rows) {
      const row = at ? at.y : y;
      if (row < screen.length - 1) screen.pop();
      else {
        const gone = screen.shift()!;
        if (isNormal) remember(gone);
        if (at) at.y--;
        else y--;
      }
    }
  };

  return {
    get cols() { return cols; },
    get rows() { return rows; },
    get lines() { return lines; },
    get history() { return alternate() ? [] : history; },
    get dropped() { return dropped; },
    get cursor() { return { x, y, visible }; },
    get modes() { return { appCursor, bracketedPaste, alternate: alternate() }; },
    write,
    resize(c, r) {
      const [nc, nr] = [size(c, MAX_COLS), size(r, MAX_ROWS)];
      if (nc === cols && nr === rows) return;
      cols = nc;
      rows = nr;
      fit(normal, true);
      if (alternate()) fit(lines, false);
      top = 0;
      bottom = rows - 1;
      moveTo(x, y);
    },
  };
}
