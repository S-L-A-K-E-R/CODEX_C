// Small, inspectable classroom benchmark. Both paths see the same draft.
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { CEngine } from "../src/runtime/core.ts";
import { inspect } from "../src/companion/inspect.ts";

const assets = new Set<string>();
const engine = new CEngine(async (name) => {
  assets.add(name);
  return new Uint8Array(
    await readFile(new URL("../public/runtime/" + name, import.meta.url)),
  );
});
const prefix = "#include <stdio.h>\nint main(void) {\n";
const main = (body: string) => prefix + body + "\n}\n";
const cases: [string, string, number][] = [
  ["undeclared name", main("    return missing_total;"), 3],
  ["format type", main('    printf("%d\\n", 2.5);\n    return 0;'), 3],
  ["uninitialized read", main("    int score;\n    return score;"), 4],
  [
    "wrong argument count",
    "int f(int a) { return a; }\nint main(void) {\n    return f(1, 2);\n}\n",
    3,
  ],
  [
    "unknown field",
    "struct Score { int points; };\nint main(void) {\n    struct Score s = {1};\n    return s.point;\n}\n",
    4,
  ],
  [
    "missing return path",
    "int sign(int n) {\n    if (n > 0) return 1;\n}\n",
    3,
  ],
  ["missing semicolon", main("    int n = 1\n    return n;"), 3],
  [
    "pointer from integer",
    main("    int n = 1, *p = &n;\n    p = 4;\n    return *p;"),
    4,
  ],
  ["constant array bound", main("    int a[2] = {0, 1};\n    return a[2];"), 4],
  [
    "wrong loop direction",
    main('    for (int i = 0; i < 3; --i) puts("x");\n    return 0;'),
    3,
  ],
  [
    "integer division before conversion",
    main("    double rate = 3/2;\n    return rate > 2.0;"),
    3,
  ],
];
let localHits = 0,
  combinedHits = 0;
for (const [label, source, line] of cases) {
  const local = inspect(source, "main.c");
  const diagnostics = await engine.diagnose({ "main.c": source }, "main.c");
  const findings = inspect(source, "main.c", diagnostics);
  if (local.some((f) => f.line === line)) localHits++;
  if (findings.some((f) => f.line === line)) combinedHits++;
  else
    throw Error(label + ": " + JSON.stringify(findings) + "\n" + diagnostics);
}
const clean = [
  main("    int total = 3;\n    return total;"),
  main('    printf("%.1f\\n", 2.5);\n    return 0;'),
  "int f(int a) { return a; }\nint main(void) { return f(1); }",
  "struct Score { int points; };\nint main(void) { struct Score s = {1}; return s.points; }",
  "int sign(int n) { if (n > 0) return 1; return 0; }",
  main("    int n = 1, *p = &n;\n    *p = 4;\n    return n;"),
  main("    int a[2] = {0, 1};\n    return a[1];"),
  main('    for (int i = 0; i < 3; ++i) puts("x");\n    return 0;'),
  main("    double rate = 3.0/2;\n    return rate > 2.0;"),
];
for (const source of clean) {
  const diagnostics = await engine.diagnose({ "main.c": source }, "main.c");
  assert.deepEqual(inspect(source, "main.c", diagnostics), [], source);
}
const spare = main("    int spare = 1;\n    return 0;");
const unused = await engine.diagnose({ "main.c": spare }, "main.c");
assert.match(unused, /unused variable 'spare'/);
assert.deepEqual(inspect(spare, "main.c", unused), []);
// The compiler has no access to the exercise's intended formula.
const wrongFormula =
  "int area(int width, int height) { return width + height; }";
assert.deepEqual(
  inspect(
    wrongFormula,
    "main.c",
    await engine.diagnose({ "main.c": wrongFormula }, "main.c"),
  ),
  [],
);

const files = {
  "main.c":
    '#define SCALE 3\n#include "scale.h"\nint main(void) { return scaled(1); }',
  "scale.h": "static int scaled(int n) { return n * SCALE; }",
};
assert.equal(await engine.diagnose(files, "scale.h"), "");
const bad = {
  ...files,
  "scale.h": files["scale.h"].replace("SCALE", "MISSING"),
};
const log = await engine.diagnose(bad, "scale.h");
assert.match(inspect(bad["scale.h"], "scale.h", log)[0].diagnostic!, /MISSING/);
assert.deepEqual(inspect(files["main.c"], "main.c", log), []);
// A syntax-only review of an infinite program must finish without running it.
assert.equal(
  await engine.diagnose(
    { "main.c": "int main(void) { for (;;) {} }" },
    "main.c",
  ),
  "",
);
assert.deepEqual([...assets].sort(), ["clang-fs.tar.gz", "clang.wasm"]);
console.log(
  "Review benchmark: syntax-tree rules " +
    localHits +
    "/" +
    cases.length +
    ", Clang + rules " +
    combinedHits +
    "/" +
    cases.length +
    " at the expected line; " +
    clean.length +
    " clean controls. Valid-but-wrong area() needs a behavioral test.",
);

if (process.argv.includes("--references")) {
  let total = 0,
    withDiagnostics = 0,
    withPrompts = 0;
  const fixtures = new URL("../tests/fixtures/", import.meta.url);
  for (const name of (await readdir(fixtures)).filter((f) =>
    f.endsWith("solutions.json"),
  )) {
    const pack: Record<string, Record<string, string>> = JSON.parse(
      await readFile(new URL(name, fixtures), "utf8"),
    );
    for (const files of Object.values(pack)) {
      let diagnostic = false,
        prompt = false;
      for (const file of Object.keys(files).filter((f) => f.endsWith(".c"))) {
        const log = await engine.diagnose(files, file);
        if (log.trim()) diagnostic = true;
        if (inspect(files[file], file, log).length) prompt = true;
      }
      total++;
      if (diagnostic) withDiagnostics++;
      if (prompt) withPrompts++;
    }
  }
  console.log(
    total +
      " reference programs, " +
      withDiagnostics +
      " with compiler output, " +
      withPrompts +
      " with companion prompts.",
  );
}
