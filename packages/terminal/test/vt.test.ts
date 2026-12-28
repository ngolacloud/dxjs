// Issue #91: the emulator. The recorded sessions were replayed in tmux 3, whose screen
// (text, colours and cursor) is what we expect: see sessions/README.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createVt, lineText, BOLD, INVERSE, UNDERLINE, type Vt } from "../src/vt.ts";

const text = (t: Vt): string => t.lines.map(lineText).join("\n").replace(/\n+$/, "");
const run = (data: string, cols = 20, rows = 5, scrollback?: number): Vt => {
  const t = createVt({ cols, rows, ...(scrollback === undefined ? {} : { scrollback }) });
  t.write(data);
  return t;
};
const shows = (data: string, want: string, why?: string): void => assert.equal(text(run(data)), want, why ?? JSON.stringify(data));
const at = (t: Vt): string => `${t.cursor.x},${t.cursor.y}`;

test("#91: the table of the issue", () => {
  const red = run("\x1b[31mred\x1b[0m\r\n");
  assert.equal(text(red), "red");
  assert.equal(red.lines[0]!.cells[0]!.style.fg, 1);
  assert.equal(red.lines[0]!.cells[3]!.style.fg, -1);
  shows("abc\b\bX\r\n", "aXc");
  // The cursor is in the fourth column when it goes up. `CSI 2 K` leaves it there.
  shows("one\r\ntwo\x1b[1A\x1b[2KX\r\n", "   X\ntwo");
  shows("junk\x1b[2J\x1b[Hlogin: ", "login:");
  shows("\x1b[?1049h~ vi\x1b[?1049l$ ", "$");
});

test("#91: moving, erasing, inserting and deleting", () => {
  shows("abcdef\x1b[3D\x1b[K", "abc");
  shows("abcdef\x1b[3D\x1b[1K", "    ef");
  shows("abcdef\x1b[4G\x1b[2P", "abcf");
  shows("abcdef\x1b[4G\x1b[2@", "abc  def");
  shows("abcdef\x1b[2G\x1b[3X", "a   ef");
  shows("abc\r\x1b[4hX\x1b[4lY", "XYbc", "insert mode");
  shows("a\r\nb\r\nc\x1b[2;1H\x1b[L", "a\n\nb\nc");
  shows("a\r\nb\r\nc\x1b[2;1H\x1b[M", "a\nc");
  shows("a\r\nb\r\nc\x1b[2;1H\x1b[J", "a");
  shows("a\r\nb\r\nc\x1b[2;1H\x1b[1J", "\n\nc");
  shows("-\x1b[5b", "------", "repeat");
  shows("a\tb\x1b[Zc", "a       c", "tab stops, forward and back");
  shows("\x1b[3gx\x1b[5G\x1bH\r\ty", "x   y", "a tab stop of its own");
  assert.equal(at(run("\x1b[99;99H")), "19,4", "clamped");
  assert.equal(at(run("\x1b[99;99H\x1b[99A\x1b[99D")), "0,0");
});

test("#91: the scroll region holds what is outside it", () => {
  shows("top\x1b[5;1Hend\x1b[2;4r\x1b[2;1Ha\r\nb\r\nc\r\nd", "top\nb\nc\nd\nend");
  shows("top\x1b[5;1Hend\x1b[2;4r\x1b[2;1Ha\x1b[2;1H\x1bMz", "top\nz\na\n\nend", "reverse index");
  shows("\x1b[2;4r\x1b[?6h\x1b[1;1Ho\x1b[9;1Hp", "\no\n\np", "origin mode");
  const t = run("1\r\n2\r\n3\r\n4\r\n5\x1b[2;4r\x1b[4;1H\n\n");
  assert.equal(t.history.length, 0, "a line that leaves a region in the middle is gone");
});

test("#91: a full line wraps only when more comes", () => {
  const t = run("12345", 5, 3);
  assert.equal(at(t), "4,0");
  t.write("\r\n6");
  assert.equal(text(t), "12345\n6");
  assert.equal(text(run("1234567", 5, 3)), "12345\n67");
  assert.equal(text(run("\x1b[?7l1234567", 5, 3)), "12347");
});

test("#91: colours and attributes", () => {
  const of = (sgr: string): object => run(`\x1b[${sgr}mx`).lines[0]!.cells[0]!.style;
  const rgb = (r: number, g: number, b: number): number => 0x1000000 + r * 65536 + g * 256 + b;
  assert.deepEqual(of("1;4;7;31;42"), { fg: 1, bg: 2, on: BOLD | UNDERLINE | INVERSE });
  assert.deepEqual(of("93;104"), { fg: 11, bg: 12, on: 0 });
  assert.deepEqual(of("38;5;208;48;5;17;1"), { fg: 208, bg: 17, on: BOLD });
  assert.deepEqual(of("38;2;1;2;3;1"), { fg: rgb(1, 2, 3), bg: -1, on: BOLD });
  assert.deepEqual(of("38:2::1:2:3"), { fg: rgb(1, 2, 3), bg: -1, on: 0 });
  assert.deepEqual(of("38:2:1:2:3"), { fg: rgb(1, 2, 3), bg: -1, on: 0 });
  assert.deepEqual(of("48:5:9"), { fg: -1, bg: 9, on: 0 });
  assert.deepEqual(of("4:3"), { fg: -1, bg: -1, on: UNDERLINE }, "a curly underline is an underline");
  assert.deepEqual(of("1;31;22;39"), { fg: -1, bg: -1, on: 0 });
  assert.deepEqual(of("31;38;5;999;38;2;1;2;256;38"), { fg: 1, bg: -1, on: 0 }, "what is not a colour changes nothing");
  assert.equal(run("\x1b[44m\x1b[K").lines[0]!.cells[9]!.style.bg, 4, "an erased cell takes the background");
});

test("#91: save and restore, and the alternate screen", () => {
  const t = run("ab\x1b[31m\x1b7\x1b[0m\x1b[3;3Hx\x1b8c");
  assert.equal(text(t), "abc\n\n  x");
  assert.equal(t.lines[0]!.cells[2]!.style.fg, 1);
  const vi = run("one\r\ntwo\x1b[?1049h\x1b[Hfull\r\n\n\n\n\n\nscreen");
  assert.equal(vi.modes.alternate, true);
  assert.equal(vi.history.length, 0, "the alternate screen keeps no history");
  vi.write("\x1b[?1049l!");
  assert.equal(text(vi), "one\ntwo!", "cursor and all");
  vi.write("\x1b[?1049l");
  assert.equal(at(vi), "4,1", "leaving twice moves nothing");
});

test("#91: history, its limit, and clearing it", () => {
  const t = run("1\r\n2\r\n3\r\n4\r\n5\r\n6\r\n7\r\n8", 20, 3, 3);
  assert.deepEqual(t.history.map(lineText), ["3", "4", "5"]);
  assert.equal(t.dropped, 2);
  t.write("\x1b[3J");
  assert.equal(t.history.length, 0);
  assert.equal(text(t), "6\n7\n8");
  assert.equal(run("1\r\n2\r\n3\r\n4", 20, 3, 0).history.length, 0);
});

test("#91: UTF-8 across chunks, wide and combining characters", () => {
  const bytes = new TextEncoder().encode("olá 日本 e\u0301 👍!");
  for (let i = 0; i <= bytes.length; i++) {
    const t = createVt({ cols: 20, rows: 2 });
    t.write(bytes.slice(0, i));
    t.write(bytes.slice(i));
    assert.equal(text(t), "olá 日本 e\u0301 👍!", `split at ${i}`);
    assert.equal(at(t), "14,0");
  }
  const s = createVt({ cols: 20, rows: 2 });
  s.write("\ud83d");
  s.write("\udc4d");
  assert.equal(text(s), "👍", "a string may be split inside a pair too");
  assert.equal(text(run("abcd日", 5, 2)), "abcd\n日", "a wide character does not fit in the last column");
  assert.equal(text(run("日本\x1b[2Gx", 5, 2)), " x本", "half of it cannot stay");
  assert.equal(text(run("日本\x1b[2G\x1b[P", 5, 2)), " 本");
  assert.equal(run("a" + "\u0301".repeat(500)).lines[0]!.cells[0]!.text.length <= 10, true);
  const invalid = createVt({ cols: 20, rows: 2 });
  invalid.write(new Uint8Array([0x61, 0xff, 0x62]));
  assert.equal(text(invalid), "a\ufffdb");
});

test("#91: line drawing", () => {
  shows("\x1b(0lqk\x1b(B lqk", "┌─┐ lqk");
  shows("\x1b)0\x0eq\x0fq", "─q");
});

test("#91: a sequence that is not known is consumed and never shown", () => {
  for (const s of [
    "\x1b]0;a title\x07", "\x1b]2;a title\x1b\\", "\x1b]52;c;aGVsbG8=\x07", "\x1b]8;;https://example.com\x1b\\", "\x1b]10;?\x07",
    "\x1bP$q\"p\x1b\\", "\x1b_app\x1b\\", "\x1b^pm\x1b\\", "\x1bXsos\x1b\\",
    "\x1b[c", "\x1b[>c", "\x1b[6n", "\x1b[5n", "\x1b[>4;2m", "\x1b[?1$p", "\x1b[2 q", "\x1b[14t", "\x1b[=5u", "\x1b[?2026h",
    "\x1b#8", "\x1b%G", "\x1b=", "\x1b>", "\x1bZ", "\x07", "\0", "\x7f", "\u009b", "\u202e", "\u2066", "\ufeff",
    `\x1b[${"1;".repeat(500)}z`, `\x1b[${"9".repeat(500)}z`,
  ]) shows(`a${s}b`, "ab");
  shows("a\x1b[31\x18b", "ab", "CAN ends a sequence");
  shows("a\x1b]0;never ends\x1b[31mb", "ab", "ESC ends a string");
  shows("ab\x1b[1\b1Dc", "cb", "a control inside a sequence is obeyed");
});

test("#91: resizing keeps the end of the text and what the cursor is on", () => {
  const t = run("1\r\n2\r\n3\r\n4\r\n$ ", 10, 5);
  t.resize(6, 3);
  assert.equal(text(t), "3\n4\n$");
  assert.deepEqual(t.history.map(lineText), ["1", "2"]);
  assert.equal(at(t), "2,2");
  t.resize(10, 6);
  assert.equal(text(t), "3\n4\n$");
  const alt = run("1\r\n2\r\n3\r\n$ \x1b[?1049hvi", 10, 5);
  alt.resize(10, 2);
  alt.write("\x1b[?1049l!");
  assert.equal(text(alt), "3\n$ !");
  t.resize(1e9, NaN);
  assert.deepEqual([t.cols, t.rows], [1000, 1]);
});

// --- recorded sessions ------------------------------------------------------------

const file = (name: string): Buffer => readFileSync(new URL(`./sessions/${name}`, import.meta.url));
const sessions = JSON.parse(file("index.json").toString()) as Record<string, Record<string, number>>;

/** The screen as tmux drew it: its cursor, then each row with its colours. */
function expected(name: string): { cursor: string; screen: Vt } {
  const [cursor = "", ...rows] = file(`${name}.expected`).toString().replace(/\n$/, "").split("\n");
  const screen = createVt();
  rows.forEach((row, i) => screen.write(`\x1b[${i + 1}H${row}`));
  return { cursor, screen };
}
/** Text and colours of every cell. The ink of a blank is not seen. */
const picture = (t: Vt): string[] =>
  t.lines.map((l) => l.cells.map((c) => (c.text === " " ? ` ${c.style.bg}` : `${c.text}${c.style.fg},${c.style.bg},${c.style.on}`)).join("|"));

for (const [program, stops] of Object.entries(sessions)) {
  for (const [stop, length] of Object.entries(stops)) {
    const bytes = file(`${program}.bin`).subarray(0, length);
    const want = expected(`${program}-${stop}`);
    const same = (t: Vt, how: string): void => {
      assert.equal(text(t), text(want.screen), how);
      assert.deepEqual(picture(t), picture(want.screen), how);
      assert.equal(at(t), want.cursor, how);
    };
    test(`#91: ${program}, ${stop}: the screen that tmux shows`, () => {
      const whole = createVt();
      whole.write(bytes);
      same(whole, "in one piece");
      // Every position is a split at once.
      const single = createVt();
      for (let i = 0; i < bytes.length; i++) single.write(bytes.subarray(i, i + 1));
      same(single, "byte by byte");
      if (bytes.length < 1500) {
        for (let i = 1; i < bytes.length; i++) {
          const two = createVt();
          two.write(bytes.subarray(0, i));
          two.write(bytes.subarray(i));
          same(two, `split at ${i}`);
        }
      }
    });
  }
}

// --- a hostile stream ---------------------------------------------------------------

/** A small seeded generator, so that a failure can be repeated. */
function random(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return Math.floor((s / 2 ** 32) * n);
  };
}

function sound(t: Vt, limit: number, seed: number): void {
  assert.equal(t.lines.length, t.rows, `seed ${seed}`);
  assert.ok(t.history.length <= limit, `seed ${seed}`);
  for (const l of t.lines) {
    assert.equal(l.cells.length, t.cols, `seed ${seed}`);
    l.cells.forEach((c, i) => {
      assert.ok(c.text.length <= 20, `seed ${seed}`);
      if (c.width === 2) assert.equal(l.cells[i + 1]?.width, 0, `half a character, seed ${seed}`);
      if (c.width === 0) assert.equal(l.cells[i - 1]?.width, 2, `half a character, seed ${seed}`);
    });
  }
  const { x, y } = t.cursor;
  assert.ok(x >= 0 && x < t.cols && y >= 0 && y < t.rows, `cursor ${x},${y}, seed ${seed}`);
}

test("#91: random bytes and random sequences never throw and never pass the limits", () => {
  const encoder = new TextEncoder();
  const pieces = ["\x1b", "\x1b[", "\x1b]", "\x1bP", "?", ";", ":", "\r", "\n", "\b", "\t", "日", "👍", "\u0301", "x", " ", "\x07", "\x0e", "\x18", "\ufffd"];
  for (let seed = 1; seed <= 300; seed++) {
    const r = random(seed);
    const t = createVt({ cols: 1 + r(30), rows: 1 + r(12), scrollback: 20 });
    for (let n = 0; n < 40; n++) {
      if (r(4) === 0) t.write(Uint8Array.from({ length: 64 }, () => r(256)));
      else {
        let s = "";
        for (let k = 0; k < 24; k++) {
          s += r(2) ? pieces[r(pieces.length)] : `\x1b[${r(3) ? "" : "?"}${r(60)};${r(60)}${String.fromCharCode(64 + r(63))}`;
          if (r(6) === 0) s += `\x1b[?${[1, 6, 7, 25, 47, 1047, 1048, 1049][r(8)]}${r(2) ? "h" : "l"}`;
        }
        t.write(encoder.encode(s));
      }
      if (r(10) === 0) t.resize(1 + r(40), 1 + r(20));
      sound(t, 20, seed);
    }
  }
});

test("#91: a command that repeats does a bounded amount of work", () => {
  const t = createVt({ scrollback: 100 });
  const start = performance.now();
  for (let i = 0; i < 200; i++) t.write("x\x1b[65535b\x1b[65535L\x1b[65535M\x1b[65535S\x1b[65535T\x1b[65535@\x1b[65535P\x1b[65535I\x1b[65535Z");
  t.write("\x1b]" + "A".repeat(2_000_000));
  sound(t, 100, 0);
  assert.ok(performance.now() - start < 5000);
});
