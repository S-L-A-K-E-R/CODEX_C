import test from "node:test";
import assert from "node:assert/strict";
import { freshProgress, markComplete } from "../src/state/progress.ts";
import { nextChallenge } from "../src/state/path.ts";
import type { Exercise } from "../src/data/curriculum.ts";

test("next avoids locked finales, respects map order and ends in practice", () => {
  const tasks = [
    { id: "a", chapter: "one", kind: "core" },
    { id: "final", chapter: "one", kind: "core", finale: true },
    { id: "two", chapter: "two", kind: "core" },
    { id: "b", chapter: "one", kind: "core" },
  ] as Exercise[];
  let p = freshProgress();
  const next = (current: Exercise) =>
    nextChallenge(
      current,
      [{ id: "one" }, { id: "two" }],
      (id) => tasks.filter((t) => t.chapter === id),
      p,
    );
  for (const i of [0, 3, 1, 2]) {
    assert.equal(
      next({ id: "old", chapter: "one" } as Exercise)?.id,
      tasks[i].id,
    );
    p = markComplete(p, tasks[i].id);
  }
  assert.equal(next(tasks[2]), undefined);
});
