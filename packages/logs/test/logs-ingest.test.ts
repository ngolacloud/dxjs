// R-06 / Reversa F136 and F137. The cost is proven by counting work, not by the
// clock: getters count how often each line's `text` and `ts` are read.
import "../../dom/test/setup.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createLogViewer, type LogLine } from "../src/index.ts";

const line = (ts: number, source: string, level: string, text: string): LogLine =>
  ({ ts, source, level, text }) as LogLine;

/** A line whose `text` and `ts` reads are counted in `reads`. */
function counted(reads: { text: number; ts: number }, ts: number, text: string): LogLine {
  return {
    source: "api",
    level: "info",
    get text() {
      reads.text++;
      return text;
    },
    get ts() {
      reads.ts++;
      return ts;
    },
  };
}

test("F136: each line is filtered once, however often the view is read", () => {
  const lv = createLogViewer();
  lv.setQuery("get");
  const reads = { text: 0, ts: 0 };
  const n = 2000;
  for (let i = 0; i < n; i++) {
    lv.append(counted(reads, i, `GET /v1/nodes/${i}`));
    lv.lines(); // the view renders after every line
  }
  assert.equal(lv.lines().length, n);
  assert.ok(reads.text <= n, `text read ${reads.text} times for ${n} lines`);
  assert.ok(reads.ts <= 3 * n, `ts read ${reads.ts} times for ${n} lines (no sort per append)`);
});

test("F136: changing the filter reads every line again, once", () => {
  const lv = createLogViewer();
  const reads = { text: 0, ts: 0 };
  for (let i = 0; i < 500; i++) lv.append(counted(reads, i, `linha ${i}`));
  lv.lines();
  reads.text = 0;
  lv.setQuery("linha 4");
  assert.equal(lv.lines().length, 111); // 4, 40–49, 400–499
  assert.equal(reads.text, 500);
});

test("lines out of order are placed by time; equal times keep arrival order", () => {
  const lv = createLogViewer();
  lv.append([line(10, "a", "info", "a10"), line(30, "a", "info", "a30")]);
  lv.lines();
  lv.append(line(20, "b", "info", "b20"));
  lv.append(line(20, "b", "info", "b20-bis"));
  lv.append(line(5, "b", "info", "b5"));
  assert.deepEqual(lv.lines().map((l) => l.text), ["b5", "a10", "b20", "b20-bis", "a30"]);
});

test("arrival order keeps lines as they came, whatever their time", () => {
  const lv = createLogViewer({ order: "arrival" });
  lv.append(line(30, "a", "info", "first"));
  lv.lines();
  lv.append([line(10, "b", "info", "second"), line(20, "a", "info", "third")]);
  assert.deepEqual(lv.lines().map((l) => l.text), ["first", "second", "third"]);
});

test("the ring keeps the newest maxLines, and the view follows the drops", () => {
  const lv = createLogViewer({ maxLines: 3 });
  lv.setMinLevel("warn");
  for (let i = 0; i < 10; i++) {
    lv.append(line(i, "api", i % 2 ? "warn" : "info", `l${i}`));
    lv.lines();
  }
  assert.deepEqual(lv.lines().map((l) => l.text), ["l7", "l9"], "l7..l9 are live; l8 is info");
  lv.setMinLevel("debug");
  assert.deepEqual(lv.lines().map((l) => l.text), ["l7", "l8", "l9"]);
});

test("the ring stays right across many compactions, and an old line placed in it", () => {
  const lv = createLogViewer({ maxLines: 4 });
  for (let i = 0; i < 50; i++) {
    lv.append(line(i * 10, "api", "info", `l${i}`));
    if (i % 7 === 0) lv.lines();
  }
  lv.append(line(465, "api", "info", "late"));
  assert.deepEqual(lv.lines().map((l) => l.text), ["late", "l47", "l48", "l49"], "late sorts before l47, so l46 is the one to go");
});

test("sources follow the ring: a source whose last line dropped off goes away", () => {
  const lv = createLogViewer({ maxLines: 2 });
  lv.append(line(1, "db", "info", "x"));
  lv.append(line(2, "api", "info", "y"));
  assert.deepEqual(lv.sources(), ["api", "db"]);
  lv.append(line(3, "api", "info", "z"));
  assert.deepEqual(lv.sources(), ["api"]);
  assert.deepEqual(lv.lines().map((l) => l.text), ["y", "z"]);
  lv.clear();
  assert.deepEqual(lv.sources(), []);
  assert.deepEqual(lv.lines(), []);
  lv.append(line(4, "k8s", "info", "w"));
  assert.deepEqual(lv.lines().map((l) => l.text), ["w"], "the view starts again after clear");
});

test("F137: fatal, critical and unknown levels are never hidden; aliases join their level", () => {
  const lv = createLogViewer();
  lv.append([
    line(1, "api", "info", "info"),
    line(2, "api", "fatal", "fatal"),
    line(3, "api", "trace", "trace"),
    line(4, "api", "error", "error"),
    line(5, "api", "critical", "critical"),
    line(6, "api", "warning", "warning"),
    line(7, "api", "verbose", "verbose"),
    line(8, "api", "notice", "notice"),
    line(9, "api", "err", "err"),
  ]);
  assert.equal(lv.lines().length, 9, "every line shows with no filter");
  lv.setMinLevel("error");
  assert.deepEqual(lv.lines().map((l) => l.text), ["fatal", "error", "critical", "err"]);
  lv.setMinLevel("warn");
  assert.deepEqual(lv.lines().map((l) => l.text), ["fatal", "error", "critical", "warning", "err"]);
  lv.setMinLevel("info");
  assert.ok(!lv.lines().some((l) => l.text === "trace" || l.text === "verbose"), "trace and verbose rank as debug");
  assert.ok(lv.lines().some((l) => l.text === "notice"), "notice ranks as info");
});
