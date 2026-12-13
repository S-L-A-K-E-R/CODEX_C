import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { previews, visibleSpace } from "../src/data/previews.ts";
import type { Exercise } from "../src/data/curriculum.ts";
test("interactive previews reproduce every graded example", () => {
  const tasks: Exercise[] = JSON.parse(
    readFileSync("src/data/content.json", "utf8"),
  ).exercises;
  for (const [id, preview] of Object.entries(previews)) {
    const task = tasks.find((e) => e.id === id)!;
    for (const { input, output } of task.tests)
      assert.equal(preview.show(Number(input)), output, id);
  }
  assert.equal(visibleSpace(" \t\n"), "·⇥↵\n");
});
