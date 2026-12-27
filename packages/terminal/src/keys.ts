// What a key sends, as xterm sends it. Pure: a key event in, a string out.

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  metaKey: boolean;
  isComposing?: boolean;
  getModifierState?(name: string): boolean;
}

export interface KeyModes {
  /** The program asked for `ESC O A` instead of `ESC [ A` (less and vi do). */
  appCursor: boolean;
  /** Alt writes a character of its own, as Option does on a Mac: `@`, `{`… */
  altWrites: boolean;
}

const ESC = "\x1b";
/** Keys that end in a letter: `ESC [ A`, or `ESC [ 1 ; 5 A` with Ctrl. */
const LETTER: Record<string, string> = {
  ArrowUp: "A", ArrowDown: "B", ArrowRight: "C", ArrowLeft: "D", End: "F", Home: "H", F1: "P", F2: "Q", F3: "R", F4: "S",
};
/** Keys that are a number: `ESC [ 5 ~`, or `ESC [ 5 ; 2 ~` with Shift. */
const NUMBER: Record<string, number> = {
  Insert: 2, Delete: 3, PageUp: 5, PageDown: 6, F5: 15, F6: 17, F7: 18, F8: 19, F9: 20, F10: 21, F11: 23, F12: 24,
};
const SIMPLE: Record<string, string> = { Enter: "\r", Tab: "\t", Escape: ESC, Backspace: "\x7f" };

/** The string a key sends, or undefined when the key is the browser's: Cmd, a key that
 *  is part of a composition, or a modifier alone. */
export function keyToData(e: KeyLike, modes: KeyModes): string | undefined {
  const { key } = e;
  if (e.metaKey || e.isComposing || key === "Dead" || key === "Process") return;
  const letter = Object.prototype.hasOwnProperty.call(LETTER, key) ? LETTER[key] : undefined;
  const number = Object.prototype.hasOwnProperty.call(NUMBER, key) ? NUMBER[key] : undefined;
  const mods = 1 + +e.shiftKey + 2 * +e.altKey + 4 * +e.ctrlKey;
  if (letter) {
    if (mods > 1) return `${ESC}[1;${mods}${letter}`;
    return ESC + (key[0] === "F" || modes.appCursor ? "O" : "[") + letter;
  }
  if (number) return `${ESC}[${number}${mods > 1 ? `;${mods}` : ""}~`;

  const alt = e.altKey ? ESC : "";
  if (Object.prototype.hasOwnProperty.call(SIMPLE, key)) {
    if (key === "Tab" && e.shiftKey) return `${ESC}[Z`;
    if (key === "Backspace" && e.ctrlKey) return `${alt}\b`;
    return alt + SIMPLE[key]!;
  }
  if ([...key].length !== 1) return;
  // AltGr reads as Ctrl+Alt on Windows; what it writes is the character.
  if (e.getModifierState?.("AltGraph")) return key;
  if (e.ctrlKey) {
    const code = key.toUpperCase().charCodeAt(0);
    if (key === " " || key === "2") return `${alt}\0`;
    if (key === "/") return `${alt}\x1f`;
    if (key === "?") return `${alt}\x7f`;
    return code >= 0x40 && code < 0x60 ? alt + String.fromCharCode(code & 31) : undefined;
  }
  return (modes.altWrites ? "" : alt) + key;
}

/** Pasted text as a terminal sends it. It cannot carry a control character: an ESC in
 *  it could end the bracketed paste and run what follows as if it had been typed. */
export function pasteToData(text: string, bracketed: boolean): string {
  const clean = text.replace(/\r?\n/g, "\r").replace(/[\0-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/g, "");
  return bracketed ? `${ESC}[200~${clean}${ESC}[201~` : clean;
}
