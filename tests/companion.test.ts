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
