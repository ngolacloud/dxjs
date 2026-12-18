// R-06 / Reversa F118: a lone \r was stripped, so a progress bar became one line
// that grew without bound, and every write re-split it (quadratic). \r now
// moves to column 0 and the text after it writes over the line, as a terminal does.
import "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createTerminal } from "../src/index.ts";

test("F118: a progress bar stays one line of its own width", () => {
  const term = createTerminal({ echo: false, maxLines: 10 });
  for (let i = 0; i <= 2000; i++) term.write(`\rA descarregar ${String(i % 101).padStart(3)}%`);
  assert.deepEqual(term.lines(), ["A descarregar  81%"], "2000 % 101 = 81, the last value written");
  const longest = Math.max(...term.lines().map((l) => l.length));
  assert.ok(longest <= 18, `the line grew to ${longest} characters`);
});

test("text after \\r writes over the line from column 0", () => {
  const term = createTerminal({ echo: false });
  term.write("abcdef\rXY");
  assert.deepEqual(term.lines(), ["XYcdef"]);
  term.write("\rZ\r");
  assert.deepEqual(term.lines(), ["ZYcdef"], "a trailing \\r writes nothing yet");
  term.write("12345678\n");
  assert.deepEqual(term.lines(), ["12345678"]);
});

test("after \\r the cursor moves on as it writes; the next chunk continues from there", () => {
  const term = createTerminal({ echo: false });
  term.write("abcdef\rX");
  term.write("Y");
  assert.deepEqual(term.lines(), ["XYcdef"]);
  term.write("123456");
  assert.deepEqual(term.lines(), ["XY123456"], "past the end of the line, the text extends it");
});

test("\\r\\n ends the line, also when a chunk ends between the two", () => {
  const term = createTerminal({ echo: false });
  term.write("feito 100%\r");
  term.write("\nseguinte\r\nfim");
  assert.deepEqual(term.lines(), ["feito 100%", "seguinte", "fim"]);
});

test("a lone \\r at the end of a chunk: the next chunk writes over the line", () => {
  const term = createTerminal({ echo: false });
  term.write("10%\r");
  term.write("20%");
  assert.deepEqual(term.lines(), ["20%"]);
  term.write("\n");
  term.write("x");
  assert.deepEqual(term.lines(), ["20%", "x"], "after a newline, text appends again");
});

test("plain chunks still join into lines, and the scrollback keeps its cap", () => {
  const term = createTerminal({ echo: false, maxLines: 3 });
  term.write("um\ndo");
  term.write("is\ntrês\nquatro\ncin");
  assert.deepEqual(term.lines(), ["dois", "três", "quatro", "cin"]);
});
