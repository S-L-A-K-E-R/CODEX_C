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

import { readFileSync } from "node:fs";
import {
  editorStyles,
  tokenizeC,
  tokenStyle,
} from "../src/editor/highlight.ts";
import { defaults } from "../src/editor/palette.ts";

test("the 15 cheatsheets preserve every snippet and use editor token categories", () => {
  const guides: Record<string, { code: string }[]> = JSON.parse(
    readFileSync("src/lessons/guides.json", "utf8"),
  );
  assert.equal(Object.keys(guides).length, 15);
  for (const { code } of Object.values(guides).flat()) {
    assert.equal(
      tokenizeC(code)
        .map((t) => t.text)
        .join(""),
      code,
    );
  }
  const code =
    '#include <stdio.h>\nint main(void){ /* demo */ printf("<%d>", 2 + 3); return 0; }';
  const tokens = tokenizeC(code);
  const colors = { ...defaults, function: "#102030" };
  for (const [text, kind] of [
    ["int", "type"],
    ["printf", "function"],
    ["2", "number"],
    ["return", "keyword"],
    ['"<%d>"', "string"],
    ["/* demo */", "comment"],
    ["+", "operator"],
  ])
    assert.equal(tokens.find((t) => t.text === text)?.kind, kind);
  assert.ok(tokens.some((t) => t.kind === "directive"));
  assert.equal(tokenStyle("function", colors).color, "#102030");
  assert.ok(editorStyles(colors).some((s) => s.color === "#102030"));
  assert.equal(tokenStyle("comment", colors).fontStyle, "italic");
});
