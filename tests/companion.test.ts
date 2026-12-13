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
