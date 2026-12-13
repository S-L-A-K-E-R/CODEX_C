import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const guides = JSON.parse(readFileSync("src/lessons/guides.json", "utf8"));
const { chapters } = JSON.parse(readFileSync("src/data/content.json", "utf8"));
test("every map region has bilingual fast and detailed explanations", () => {
  assert.deepEqual(
    Object.keys(guides),
    chapters.map((c: { id: string }) => c.id),
  );
  for (const { id } of chapters) {
    assert.ok(guides[id].length >= 4, id);
    for (const entry of guides[id]) {
      assert.ok(entry.code.trim());
      for (const language of ["en", "fr"]) {
        const [summary, details] = entry[language];
        assert.ok(summary.trim() && details.length > summary.length, id);
      }
    }
  }
});
test("chapter one teaches the formatting used by its challenges", () => {
  const content = JSON.stringify(guides["first-programs"]);
  for (const format of ["\\t", "\\n", "%02d", "%c", "%%", "scanf", "printf"])
    assert.ok(content.includes(format), format);
});
