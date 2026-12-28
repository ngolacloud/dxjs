// The pattern subset the client runs (ADR 0020, Gate zero T-05; findings F67, N5).
//
// `pattern` comes from an openapi.json the app does not control and runs against
// what the user types. The old gate was a heuristic for one shape of nested
// quantifier; three known exponential shapes walked past it (F67), and a pattern
// the gate refused was dropped without a word (N5). These tests pin the subset and
// make every refusal visible.
import { test } from "node:test";
import assert from "node:assert/strict";
import { compileValidator, unsupportedPattern, type ContractProblem } from "../src/schema.ts";
import { openapi, ContractError, type OpenApiDocument } from "../src/index.ts";

/** Time one validation of `input` against `pattern`, in ms. */
function timed(pattern: string, input: string): { ms: number; errors: Record<string, string> } {
  const validate = compileValidator({ type: "object", properties: { x: { type: "string", pattern } } });
  const t0 = performance.now();
  const errors = validate({ x: input });
  return { ms: performance.now() - t0, errors };
}

// F67: each of these took > 10 s at 26 characters (the OWASP one: 462 ms at 32,
// doubling every two characters) under the old gate.
const F67 = [
  ["a group around the nested quantifier", "((a+))+$", "a".repeat(40) + "!"],
  ["overlapping alternation under a star", "(a|a)*$", "a".repeat(40) + "!"],
  ["the OWASP example", "^(([a-z])+.)+[A-Z]([a-z])+$", "a".repeat(40) + "!"],
] as const;

for (const [what, pattern, input] of F67) {
  test(`F67: ${what} (${pattern}) is refused and cannot freeze the page`, () => {
    assert.ok(unsupportedPattern(pattern), "outside the subset");
    const { ms } = timed(pattern, input);
    assert.ok(ms < 50, `validation took ${ms.toFixed(1)} ms`);
  });
}

test("three unbounded repetitions are refused: polynomial, but 1.2 s at 2048 chars", () => {
  assert.match(unsupportedPattern("^\\d*\\d*\\d*x$") ?? "", /unbounded/);
  assert.equal(unsupportedPattern("^\\d*\\d*x$"), null, "two stay inside (1.7 ms at 2048)");
  assert.match(unsupportedPattern("^\\d{0,1000}\\d+\\d+$") ?? "", /unbounded/, "a huge bound counts as unbounded");
});

test("constructs a backtracking engine cannot bound are refused", () => {
  assert.match(unsupportedPattern("^(a)\\1$") ?? "", /backreference/);
  assert.match(unsupportedPattern("^(?<n>a)\\k<n>$") ?? "", /backreference/);
  assert.match(unsupportedPattern("^(?=a)a$") ?? "", /lookaround/);
  assert.match(unsupportedPattern("^(?<!a)b$") ?? "", /lookaround/);
  assert.match(unsupportedPattern("^(ab){2,}$") ?? "", /group/);
  assert.match(unsupportedPattern("^[a-") ?? "", /compile/);
});

test("the patterns real APIs use stay inside the subset", () => {
  for (const p of [
    "^[A-Z]{3}$",
    "^[a-z0-9-]+$",
    "^\\d{4}-\\d{2}-\\d{2}$",
    "^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    "^(https?)://\\S+$",
    "^\\+?[0-9 ]{7,15}$",
    "^(\\d{3}-)?\\d{4}$",
    "^[^\\]()]+$",
    "^[()+\\-\\s0-9]{6,20}$", // a phone number: ")+" inside a class is not a repeated group
    "^[\\\\(?=]+$",
    "^(?:foo|bar)$",
    "^a{2}b?$",
  ]) {
    assert.equal(unsupportedPattern(p), null, p);
  }
});

test("a supported pattern still validates", () => {
  assert.deepEqual(timed("^[A-Z]{3}$", "AGO").errors, {});
  assert.ok("x" in timed("^[A-Z]{3}$", "ago").errors);
});

test("N5: compileValidator reports every pattern it will not run", () => {
  const seen: ContractProblem[] = [];
  compileValidator(
    {
      type: "object",
      properties: {
        ok: { type: "string", pattern: "^[a-z]+$" },
        bad: { type: "string", pattern: "(a|a)*$" },
        broken: { $ref: "#/components/schemas/Broken" },
      },
    },
    (ref) => (ref === "#/components/schemas/Broken" ? { type: "string", pattern: "[" } : undefined),
    (p) => seen.push(p),
  );
  assert.deepEqual(
    seen.map((p) => [p.field, p.pattern]),
    [
      ["bad", "(a|a)*$"],
      ["broken", "["],
    ],
  );
  assert.ok(seen.every((p) => p.reason.length > 0));
});

const doc: OpenApiDocument = {
  paths: {
    "/users": {
      post: {
        operationId: "createUser",
        requestBody: {
          content: {
            "application/json": {
              schema: {
                type: "object",
                properties: { name: { type: "string", pattern: "^(([a-z])+.)+$" } },
              },
            },
          },
        },
      },
    },
  },
};

test("N5: openapi() lists the problems and warns once", (t) => {
  const warned: unknown[][] = [];
  t.mock.method(console, "warn", (...a: unknown[]) => void warned.push(a));
  const api = openapi(doc);
  assert.equal(api.problems.length, 1);
  assert.equal(api.problems[0]!.operation, "createUser");
  assert.equal(api.problems[0]!.field, "name");
  assert.equal(warned.length, 1);
  // The field is not checked on the client; the server stays the authority.
  assert.deepEqual(api.validator("createUser")({ name: "a".repeat(40) + "!" }), {});
});

test("N5: strict mode refuses the document", () => {
  assert.throws(
    () => openapi(doc, { strict: true }),
    (e: unknown) => e instanceof ContractError && e.problems.length === 1 && /createUser/.test(e.message),
  );
});

test("a clean document has no problems and does not warn", (t) => {
  const warned: unknown[][] = [];
  t.mock.method(console, "warn", (...a: unknown[]) => void warned.push(a));
  const api = openapi({ paths: { "/a": { get: { operationId: "a" } } } }, { strict: true });
  assert.deepEqual(api.problems, []);
  assert.equal(warned.length, 0);
});

test("an empty class does not hide the rest of the pattern", () => {
  // In JavaScript `[]` is a whole class. Read as an opening, it hid the repeated group
  // up to the next `]`, and the pattern ran: 1.2 s on 26 characters, twice that for each more.
  for (const src of ["[]|^(a+)+$|[x]", "[^]|^(a+)+$|[x]"]) assert.match(unsupportedPattern(src) ?? "", /repeats a group/);
  assert.match(unsupportedPattern("[]|(a)\\1|[x]") ?? "", /backreference/);
  assert.equal(unsupportedPattern("^[^\\]]+$"), null);
});
