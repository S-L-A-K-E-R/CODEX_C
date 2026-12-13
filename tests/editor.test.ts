import test from "node:test";
import assert from "node:assert/strict";
import { importTheme, sanitize } from "../src/editor/palette.ts";
import { functions } from "../src/editor/library.ts";
import { headers } from "../src/editor/library.ts";
test("JSONC theme import only maps supported colors", () => {
  assert.deepEqual(
    importTheme(`{ // partial
 "colors":{"editor.background":"#123"},
 "tokenColors":[{"scope":["support.function.c","keyword.control"],"settings":{"foreground":"#fa0"}}],
 "semanticTokenColors":{"function":{"foreground":"#FFE600"}},}`),
    { background: "#112233", function: "#FFE600", keyword: "#ffaa00" },
  );
  assert.throws(() => importTheme('{"include":"../other.json"}'));
  assert.deepEqual(
    sanitize({ keyword: "url(remote)", other: "red", number: "#abc" }),
    { number: "#aabbcc" },
  );
});
test("C completion catalogue has unique entries and covers common headers", () => {
  const labels = new Set(functions.map((f) => f.label));
  assert.equal(labels.size, functions.length);
  for (const fn of [
    "printf",
    "scanf",
    "fgets",
    "malloc",
    "strlen",
    "toupper",
    "sqrt",
    "time",
  ])
    assert.ok(labels.has(fn));
  assert.ok(headers.stdio.includes("scanf"));
});
