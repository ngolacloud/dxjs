// Issue #91: every key goes to the session as it is pressed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { keyToData, pasteToData, type KeyLike } from "../src/keys.ts";

const press = (key: string, held = "", modes = {}): string | undefined => {
  const e: KeyLike = { key, ctrlKey: held.includes("C"), altKey: held.includes("A"), shiftKey: held.includes("S"), metaKey: held.includes("M") };
  return keyToData(e, { appCursor: false, altWrites: false, ...modes });
};

test("#91: the keys that a line at a time could not send", () => {
  assert.equal(press("a"), "a");
  assert.equal(press("ç"), "ç");
  assert.equal(press("👍"), "👍");
  assert.equal(press("Enter"), "\r");
  assert.equal(press("Tab"), "\t");
  assert.equal(press("Tab", "S"), "\x1b[Z");
  assert.equal(press("Backspace"), "\x7f");
  assert.equal(press("Escape"), "\x1b");
  assert.equal(press("ArrowUp"), "\x1b[A");
  assert.equal(press("ArrowUp", "", { appCursor: true }), "\x1bOA");
  assert.equal(press("ArrowRight", "C"), "\x1b[1;5C");
  assert.equal(press("ArrowRight", "C", { appCursor: true }), "\x1b[1;5C");
  assert.equal(press("Home"), "\x1b[H");
  assert.equal(press("Delete"), "\x1b[3~");
  assert.equal(press("PageDown", "S"), "\x1b[6;2~");
  assert.equal(press("F1"), "\x1bOP");
  assert.equal(press("F5"), "\x1b[15~");
});

test("#91: Ctrl and Alt", () => {
  assert.equal(press("c", "C"), "\x03");
  assert.equal(press("D", "C"), "\x04");
  assert.equal(press("[", "C"), "\x1b");
  assert.equal(press("\\", "C"), "\x1c");
  assert.equal(press(" ", "C"), "\0");
  assert.equal(press("/", "C"), "\x1f");
  assert.equal(press("b", "A"), "\x1bb");
  assert.equal(press("@", "A", { altWrites: true }), "@", "Option on a Mac writes the character");
  assert.equal(keyToData({ key: "€", ctrlKey: true, altKey: true, shiftKey: false, metaKey: false, getModifierState: (n) => n === "AltGraph" }, { appCursor: false, altWrites: false }), "€");
});

test("#91: what stays with the browser", () => {
  for (const key of ["Shift", "Control", "Dead", "Process", "Unidentified", "constructor"]) assert.equal(press(key), undefined, key);
  assert.equal(press("c", "M"), undefined);
  assert.equal(press("5", "C"), undefined);
  assert.equal(keyToData({ key: "a", ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, isComposing: true }, { appCursor: false, altWrites: false }), undefined);
});

test("#91: a paste carries no control character, so it cannot end its own brackets", () => {
  assert.equal(pasteToData("a\nb\r\nc\td", false), "a\rb\rc\td");
  assert.equal(pasteToData("ls\x1b[201~\nrm x\x03", true), "\x1b[200~ls[201~\rrm x\x1b[201~");
});
