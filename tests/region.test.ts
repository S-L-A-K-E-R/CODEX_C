import test from "node:test";
import assert from "node:assert/strict";
import { CHAPTER_MAPS } from "../src/data/chapterMaps.ts";
import { buildRegion, routePoints } from "../src/map/region.ts";
import { paintRegion } from "../src/map/terrain.ts";
import { readFileSync } from "node:fs";

const curriculum = JSON.parse(readFileSync("src/data/content.json", "utf8"));
const finaleFile = JSON.parse(
  readFileSync("src/data/chapter-finales.json", "utf8"),
);
const expansions = [1, 2, 3, 4, 5].flatMap((index) =>
  JSON.parse(readFileSync("src/data/expansion-" + index + ".json", "utf8")),
);
const mapExtras = JSON.parse(readFileSync("src/data/map-extras.json", "utf8"));
const exercises = [
  ...curriculum.exercises,
  ...expansions,
  ...finaleFile,
  ...mapExtras,
];

const ids: string[] = curriculum.chapters.map(
  (chapter: { id: string }) => chapter.id,
);
test("each bilingual biome maps every lesson, core, finale and side quest in both orientations", () => {
  assert.deepEqual(Object.keys(CHAPTER_MAPS).sort(), [...ids].sort());
  assert.equal(
    new Set(Object.values(CHAPTER_MAPS).map((map) => map.biome)).size,
    15,
  );
  for (const id of ids)
    for (const portrait of [true, false]) {
      const tasks = exercises.filter((e) => e.chapter === id);
      const world = buildRegion(id, tasks, portrait);
      const { markers, trails, width, height } = world;
      assert.ok(world.title && world.titleFr);
      assert.deepEqual(world, buildRegion(id, tasks, portrait));
      assert.deepEqual(
        markers.map((m) => m.key).sort(),
        [
          "lesson:" + id,
          ...tasks.filter((e) => e.kind !== "gold").map((e) => e.id),
        ].sort(),
      );
      assert.equal(markers.filter((m) => m.kind === "final").length, 1);
      assert.equal(trails.length, markers.length - 1);
      const reached = new Set(["lesson:" + id]);
      for (const [i, trail] of trails.entries()) {
        assert(reached.has(trail.from.key));
        assert(!reached.has(trail.to.key));
        reached.add(trail.to.key);
        const points = routePoints(trail, world.seed + i);
        assert.deepEqual(points[0], { x: trail.from.x, y: trail.from.y });
        assert.deepEqual(points.at(-1), { x: trail.to.x, y: trail.to.y });
        assert(
          points.every(
            (p) => p.x > 4 && p.y > 4 && p.x < width - 4 && p.y < height - 4,
          ),
        );
        assert.equal(trail.side, trail.to.kind === "optional");
      }
      for (const marker of markers) {
        assert(
          marker.x >= 24 &&
            marker.x <= width - 24 &&
            marker.y >= 24 &&
            marker.y <= height - 24,
        );
        for (const other of markers) {
          if (other === marker) continue;
          assert(
            Math.abs(marker.x - other.x) >= 48 ||
              Math.abs(marker.y - other.y) >= 48,
            id + " collision at " + marker.key,
          );
        }
      }
    }
});

test("expanding or shrinking a chapter never drops a stop", () => {
  for (const count of [2, 3, 4]) {
    const tasks = Array.from({ length: count }, (_, i) => ({
      id: "core" + i,
      kind: "core" as const,
    }));
    const sides = Array.from({ length: count + 1 }, (_, i) => ({
      id: "side" + i,
      kind: "optional" as const,
    }));
    const w = buildRegion("loops", [
      ...tasks,
      ...sides,
      { id: "end", kind: "core", finale: true },
    ]);
    assert.equal(w.markers.length, tasks.length + sides.length + 2);
    assert.equal(w.trails.length, w.markers.length - 1);
    assert.equal(
      new Set(w.markers.map((m) => m.x + "," + m.y)).size,
      w.markers.length,
    );
  }
});

test("the renderer produces opaque, varied terrain and draws the same landmarks on revisiting", () => {
  const world = buildRegion(
    "loops",
    exercises.filter((e) => e.chapter === "loops"),
  );
  function render() {
    let terrain: Uint8ClampedArray | undefined;
    let rectangles = 0;
    const context = {
      createImageData: (w: number, h: number) => ({
        data: new Uint8ClampedArray(w * h * 4),
      }),
      putImageData: (frame: ImageData) => {
        terrain = frame.data;
      },
      fillRect: (...args: number[]) => {
        assert(args.every(Number.isFinite));
        rectangles++;
      },
    };
    paintRegion(context as unknown as CanvasRenderingContext2D, world);
    assert(terrain);
    assert(rectangles > 1000);
    assert(terrain.every((n, i) => i % 4 !== 3 || n === 255));
    assert(new Set(terrain).size > 100);
    return { terrain, rectangles };
  }
  assert.deepEqual(render(), render());
});
