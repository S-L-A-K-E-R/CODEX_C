import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Chapter, Exercise } from "../src/data/curriculum.ts";
const data = JSON.parse(readFileSync("src/data/content.json", "utf8")) as {
  chapters: Chapter[];
  exercises: Exercise[];
};
data.exercises.push(
  ...(JSON.parse(readFileSync("src/data/expansion-1.json", "utf8")) as Exercise[]),
  ...(JSON.parse(readFileSync("src/data/expansion-2.json", "utf8")) as Exercise[]),
  ...(JSON.parse(readFileSync("src/data/expansion-3.json", "utf8")) as Exercise[]),
  ...(JSON.parse(readFileSync("src/data/expansion-4.json", "utf8")) as Exercise[]),
  ...(JSON.parse(readFileSync("src/data/expansion-5.json", "utf8")) as Exercise[]),
  ...(JSON.parse(readFileSync("src/data/chapter-finales.json", "utf8")) as Exercise[]),
  ...(JSON.parse(readFileSync("src/data/map-extras.json", "utf8")) as Exercise[]),
);
const fixtures = {
  ...JSON.parse(readFileSync("tests/fixtures/solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/expansion-1-solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/expansion-2-solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/expansion-3-solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/expansion-4-solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/expansion-5-solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/chapter-finales-solutions.json", "utf8")),
  ...JSON.parse(readFileSync("tests/fixtures/map-extras-solutions.json", "utf8")),
};
test("curriculum identifiers, core path and gold dependencies are consistent", () => {
  assert.equal(
    new Set(data.chapters.map((c) => c.id)).size,
    data.chapters.length,
  );
  assert.equal(
    new Set(data.exercises.map((e) => e.id)).size,
    data.exercises.length,
  );
  for (const c of data.chapters) {
    assert.equal(
      data.exercises.filter((e) => e.chapter === c.id && e.kind === "core")
        .length,
      4,
    );
    assert.equal(
      data.exercises.filter((e) => e.chapter === c.id && e.finale).length,
      1,
      c.id + " must have exactly one finale",
    );
    assert.ok(c.example.includes("main("));
    assert.ok(c.lesson.length >= 3);
  }
  for (const e of data.exercises) {
    assert.ok(data.chapters.some((c) => c.id === e.chapter));
    assert.ok(e.tests.length >= 1);
    assert.ok(e.starter["main.c"]);
    assert.ok(fixtures[e.id]);
    if (e.kind !== "gold") {
      const extensions = data.exercises.filter((part) => part.base === e.id);
      assert.equal(
        extensions.length,
        1,
        e.id + " needs exactly one gold version",
      );
      assert.ok(extensions[0].tests.length > 1);
    }
    if (e.kind === "gold") {
      const base = data.exercises.find((b) => b.id === e.base);
      assert.ok(base && base.kind !== "gold" && base.chapter === e.chapter);
    }
  }
});

test("French offers the same lessons, exercises and input/output contracts", () => {
  const fr = JSON.parse(readFileSync("src/data/fr.json", "utf8"));
  Object.assign(fr.exercises,
    JSON.parse(readFileSync("src/data/expansion-1-fr.json", "utf8")),
    JSON.parse(readFileSync("src/data/expansion-2-fr.json", "utf8")),
    JSON.parse(readFileSync("src/data/expansion-3-fr.json", "utf8")),
    JSON.parse(readFileSync("src/data/expansion-4-fr.json", "utf8")),
    JSON.parse(readFileSync("src/data/expansion-5-fr.json", "utf8")),
    JSON.parse(readFileSync("src/data/chapter-finales-fr.json", "utf8")),
    JSON.parse(readFileSync("src/data/map-extras-fr.json", "utf8")),
  );
  assert.deepEqual(
    Object.keys(fr.chapters).sort(),
    data.chapters.map((c) => c.id).sort(),
  );
  assert.deepEqual(
    Object.keys(fr.exercises).sort(),
    data.exercises.map((e) => e.id).sort(),
  );
  for (const c of data.chapters) {
    const translated = fr.chapters[c.id];
    assert.equal(translated.lesson.length, c.lesson.length);
    assert.equal(translated.concepts.length, c.concepts.length);
    for (const [heading, body] of translated.lesson) assert.ok(heading && body);
  }
  for (const e of data.exercises) {
    const translated = fr.exercises[e.id];
    assert.ok(
      translated.title &&
        translated.brief &&
        translated.input &&
        translated.output,
    );
    for (const shared of ["starter", "tests", "base", "id", "chapter", "kind"])
      assert.ok(!(shared in translated), e.id + " must share " + shared);
  }
  const messages: Record<string, string> = JSON.parse(
    readFileSync("src/i18n/fr.json", "utf8"),
  );
  const slots = (text: string) =>
    [...text.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
  for (const [en, translation] of Object.entries(messages))
    assert.deepEqual(slots(translation), slots(en), en);
});

test("every chapter has a unique three-step hint sequence per exercise and language", () => {
  const sequences = new Set<string>();
  for (const { id } of data.chapters) {
    const pack = JSON.parse(readFileSync("src/data/hints/" + id + ".json", "utf8"));
    const tasks = data.exercises.filter(e => e.chapter === id);
    assert.deepEqual(Object.keys(pack).sort(),tasks.map(e=>e.id).sort());
    for (const task of tasks) {
      assert.ok(!("hints" in task), "Keep hints out of the initial map bundle");
      for (const language of ["en", "fr"]) {
        const hints = pack[task.id][language];
        assert.equal(hints.length,3,task.id);
        for (const hint of hints) assert.ok(hint.trim(),task.id);
        const fragment = /^```c\n([\s\S]+?)\n```\n(.{24,})$/.exec(hints[1]);
        assert.ok(fragment,task.id + " needs a C fragment and a guiding question");
        assert.ok(!fragment[1].includes("main("),task.id);
        assert.equal(fragment[1],pack[task.id].en[1].split("\n```")[0].slice(5),task.id);
        const key = hints.join("\n");
        assert.ok(!sequences.has(key),task.id);
        sequences.add(key);
      }
    }
  }
});
