import test from "node:test";
import assert from "node:assert/strict";
import { inspect } from "../src/companion/inspect.ts";
import { consult, type ModelSession } from "../src/companion/model.ts";
import { localTopic, type Context } from "../src/companion/coach.ts";

const source =
  "int main(){ int a[4];\n for(int j=0;j<=4;j++){a[j]=1;}\n if(i=3){} while(i<4); double x=3/2; a[4]=0; }";
const ctx: Context = {
  source,
  question: "Pourquoi mon tableau déborde ?",
  findings: inspect(source, "main.c"),
  brief: "Find the maximum",
};
test("review points to likely issues but ignores strings, comments and simple inclusive sums", () => {
  assert.deepEqual(
    ctx.findings.map((x) => x.topic),
    ["bounds", "assignment", "emptyLoop", "division", "index"],
  );
  assert.equal(ctx.findings[0].line, 2);
  assert.deepEqual(
    inspect(
      'int main(){ /* if(i=3) */ puts("while(i<3);"); for(int i=1;i<=n;i++)sum+=i;}',
      "main.c",
    ),
    [],
  );
  assert.equal(
    inspect(source, "main.c", "/main.c:1:3: error: unexpected token")[0].topic,
    "compiler",
  );
  assert.equal(localTopic(ctx), "bounds");
});
test("model roles accept only whitelisted decisions", async () => {
  const signal = new AbortController().signal;
  const decisions = ["question", "index", "first"];
  const session: ModelSession = {
    prompt: async () => JSON.stringify(decisions.shift()),
    destroy() {},
  };
  assert.deepEqual(await consult(session, ctx, "question", signal), {
    route: "question",
    topic: "index",
    followUp: false,
  });
  await assert.rejects(
    consult(
      { ...session, prompt: async () => JSON.stringify("untrusted text") },
      ctx,
      "review",
      signal,
    ),
    /Unknown/,
  );
});

import {
  anchor,
  constrain,
  home,
  hintSpot,
  review,
} from "../src/companion/location.ts";
test("hint anchors prefer real operations, fall back to TODO and never flag ideas as errors", () => {
  const text =
    '// printf("no");\nint main(void) {\n  // TODO\n  int x;\n  scanf("%d",&x);\n  printf("%d", x);\n}';
  assert.deepEqual(anchor(text), { line: 3, kind: "idea" });
  assert.equal(hintSpot(text, "Affiche avec printf").line, 6);
  assert.equal(hintSpot(text, "Read with scanf").line, 5);
  assert.equal(anchor("", "input").line, 1);
  assert.equal(review(text, "main.c", "", 1, "Start", false).spot.line, 6);
  assert.equal(
    review(text, "main.c", "", undefined, "Start", false).message,
    "Start",
  );
});
test("local review distinguishes a compiler location, a suspected bug and a starting point", () => {
  const text = "int main(){\n int a[2];\n a[2]=0;\n}";
  assert.deepEqual(
    review(
      text,
      "main.c",
      "/main.c:2:5: error: expected ';'",
      undefined,
      undefined,
      true,
    ).spot,
    { line: 2, kind: "error" },
  );
  assert.deepEqual(
    review(
      text,
      "main.c",
      "other.c:1:4: error: missing",
      undefined,
      undefined,
      false,
    ).spot,
    { line: 3, kind: "review" },
  );
  assert.equal(
    review("", "main.c", "", undefined, undefined, false).spot.kind,
    "idea",
  );
});
test("drag positions stay relative, bounded and resilient to corrupt storage", () => {
  assert.deepEqual(constrain({ x: -2, y: 4 }), { x: 0, y: 1 });
  assert.deepEqual(constrain({ x: Number.NaN, y: Infinity }), home);
});

import { EditorState } from "@codemirror/state";
import { pointAt, spotlightField } from "../src/editor/spotlight.ts";
test("replacing a marked file clears the old position within the edit transaction", () => {
  const state = EditorState.create({
    doc: "int main(void) {\n  // TODO\n  return 0;\n}",
    extensions: [spotlightField],
  });
  const marked = state.update({
    effects: pointAt.of({ line: 3, kind: "idea" }),
  }).state;
  assert.equal(marked.field(spotlightField).size, 1);
  assert.equal(marked.selection.main.head, 0);
  const shorter = marked.update({
    changes: { from: 0, to: marked.doc.length, insert: "int x;" },
  }).state;
  assert.equal(shorter.field(spotlightField).size, 0);
  assert.equal(
    shorter
      .update({ effects: pointAt.of({ line: 4, kind: "review" }) })
      .state.field(spotlightField).size,
    0,
  );
});

test("the pointer example is caught before running and after Clang warns, once at line 9", () => {
  const example = [
    "#include <stdio.h>",
    "",
    "",
    "int main(void) {",
    "",
    "    int x = 3;",
    "    int *pt_x = &x ;",
    "",
    "    pt_x = 4 ;",
    "",
    '    printf("%i", *pt_x) ;',
    "    return 0;",
    "}",
  ].join("\n");
  for (const diagnostic of [
    "",
    "/main.c:9:10: warning: incompatible integer to pointer conversion assigning to 'int *' from 'int'",
  ]) {
    assert.deepEqual(inspect(example, "main.c", diagnostic), [
      { topic: "pointerValue", line: 9, ...(diagnostic ? { diagnostic: diagnostic.split("warning: ")[1] } : {}) },
    ]);
    for (const fr of [true, false]) {
      const tip = review(
        example,
        "main.c",
        diagnostic,
        undefined,
        undefined,
        fr,
      );
      assert.deepEqual(tip.spot, { line: 9, kind: "review" });
      assert.match(tip.message, fr ? /adresse/ : /address/);
    }
  }
  assert.deepEqual(
    inspect(example.replace("pt_x = 4", "*pt_x = 4"), "main.c"),
    [],
  );
});

test("respect pointer scope, parameters, dereferences, null constants and comments", () => {
  const source = `int main(void){
    int x = 3, *p = &x;
    *p = 4; p = 0; p = NULL; p = &x; p += 1;
    { int p; p = 4; }
    // p = 7;
    puts("p = 8;");
    p = -2;
  }
  void next(int *p) {p = 0x10;}
  void last(void) {int p; p = 2;}`;
  assert.deepEqual(inspect(source, "lib.c"), [
    { line: 7, topic: "pointerValue" },
    { line: 9, topic: "pointerValue" },
  ]);
  assert.deepEqual(inspect(source, "notes.txt"), []);
  assert.equal(inspect("int *p = 3;", "lib.h")[0].topic, "pointerValue");
});

test("warnings belong to the active file and errors still come first", () => {
  const text = "int x;\nint y;";
  const log =
    "other.c:1:2: error: wrong file\nmain.c:2:4: warning: implicit conversion loses precision\n/main.c:1:4: error: bad token\nmain.c:3:1: warning: stale";
  assert.deepEqual(inspect(text, "main.c", log), [
    { line: 1, topic: "compiler", diagnostic: "bad token" },
    { line: 2, topic: "warning", diagnostic: "implicit conversion loses precision" },
  ]);
});

test("flag basic mistakes and logic even when valid C compiles", () => {
  const text = `int main(){
    int n = 0;
    scanf("%d",n);
    n == 4;
    int a = 10 % 0;
    for(int i=1;i<5;i--){}
    if (n == 3 && n == 5) {}
    printf("%d",n)
    return 0;
  }`;
  assert.deepEqual(
    inspect(text, "main.c").map((f) => [f.line, f.topic]),
    [
      [3, "readAddress"],
      [4, "discardedTest"],
      [5, "zeroDivisor"],
      [6, "loopDirection"],
      [7, "contradiction"],
      [8, "terminator"],
    ],
  );
  assert.deepEqual(
    inspect(
      `int main(){ int n; int *p = &n; char s[20];
    scanf("%d %d %19s",&n,p,s);
    for(int i=5;i>0;--i) if(n==3 || n==5) n = 10 / i;
  }`,
      "main.c",
    ),
    [],
  );
});

test("check the declared bound instead of guessing the size of a heap allocation", () => {
  assert.equal(
    inspect(
      "void f(int n){int a[n]; for(int i=0;i<=n;i++)a[i]=0;}",
      "main.c",
    )[0]?.topic,
    "bounds",
  );
  assert.deepEqual(
    inspect(
      "void f(int n){int *a=calloc(n+1,sizeof *a); for(int i=0;i<=n;i++)a[i]=0;}",
      "main.c",
    ),
    [],
  );
});

import { caseClue } from "../src/companion/coach.ts";
import { diagnosticLines, editorColumn } from "../src/runtime/diagnostics.ts";
test("review preserves compiler evidence for local headers, multiple messages and UTF-8 positions", () => {
  const log = "./types.h:2:7: error: unknown type name 'point'\n./types.h:2:7: error: unknown type name 'point'\nmain.c:2:1: error: other";
  const [issue] = inspect("/*é*/\npoint p;", "types.h", log);
  assert.equal(issue.diagnostic, "unknown type name 'point'");
  assert.equal(diagnosticLines(log, "types.h", 2).length, 1);
  assert.equal(editorColumn("é😀x", 7), 3);
});
test("failed case clues follow the grader's whitespace policy and distinguish missing lines and exits", () => {
  const result = { stdout: "A  B\n2\n", expected: "A B\n3\n", input: "4\n", label: "Example", exitCode: 0, stderr: "", files: {}, passed: false };
  assert.match(caseClue(result, "line-fields", false), /output line 2 expected "3", got "2"/);
  assert.match(caseClue(result, "exact", true), /ligne de sortie 1/);
  assert.match(caseClue({ ...result, stdout: "A B\n" }, "line-fields", false), /missing line/);
  const prefix = "A".repeat(120);
  const clipped = caseClue({ ...result, expected: prefix + "7", stdout: prefix + "3" }, "exact", false);
  assert.match(clipped, /7", got "…A+3"/);
  assert.match(caseClue({ ...result, exitCode: 2 }, undefined, true), /code 2/);
});
