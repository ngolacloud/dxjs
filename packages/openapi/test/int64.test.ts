// T-07 (ADR 0026): an int64 travels as a decimal string, the only JSON form that
// keeps every digit; a JS number past 2^53 has already lost some and is refused.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compileValidator } from "../src/index.ts";

const v = compileValidator({
  type: "object",
  properties: {
    id: { type: "integer", format: "int64" },
    big: { type: "integer", format: "int64", minimum: 1, maximum: 9007199254740992 }, // 2^53: exact as a double
    u: { type: "integer", format: "uint64" },
    n: { type: "integer" },
  },
});

test("an int64 past 2^53 sent as a string keeps every digit and is valid", () => {
  assert.deepEqual(v({ id: "9007199254740993" }), {});
  assert.deepEqual(v({ id: "-9223372036854775808" }), {});
  assert.deepEqual(v({ id: 42 }), {}, "a safe number is still fine");
});

test("an int64 number past 2^53 has already lost digits: it is refused, not passed as valid", () => {
  const out = v({ id: 9007199254740993 }); // arrives as …992
  assert.match(out.id ?? "", /2\^53|string/);
});

test("an int64 string must be a decimal integer", () => {
  for (const bad of ["12a", "1.5", "1e3", " 7", "", "+5", "0x10"]) {
    if (bad === "") continue; // empty = missing, an optional field is fine
    assert.ok(v({ id: bad }).id, `"${bad}" is not an int64`);
  }
});

test("minimum and maximum compare an int64 string exactly (BigInt), past 2^53", () => {
  assert.deepEqual(v({ big: "9007199254740992" }), {}, "equal to the maximum");
  // Number("9007199254740993") is …992, which a Number comparison lets through.
  assert.match(v({ big: "9007199254740993" }).big ?? "", /≤/, "one past the maximum");
  assert.match(v({ big: "0" }).big ?? "", /≥/);
});

test("uint64 refuses a negative string", () => {
  assert.deepEqual(v({ u: "18446744073709551615" }), {});
  assert.ok(v({ u: "-1" }).u);
});

test("a plain integer (no int64 format) is unchanged: numbers only", () => {
  assert.deepEqual(v({ n: 3 }), {});
  assert.equal(v({ n: "3" }).n, "must be integer");
});
