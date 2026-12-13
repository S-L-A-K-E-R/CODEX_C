import { chapterMapFor, type Biome } from "../data/chapterMaps.ts";
import type { Exercise } from "../data/curriculum.ts";

export type Point = { x: number; y: number };
export type Marker = Point & {
  key: string;
  kind: "lesson" | "core" | "optional" | "final";
  token: string;
};
export type Trail = { from: Marker; to: Marker; side: boolean };
export type Region = {
  title: string;
  titleFr: string;
  biome: Biome;
  width: number;
  height: number;
  seed: number;
  markers: Marker[];
  trails: Trail[];
};

export function randomSequence(seed: number) {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildRegion(
  id: string,
  items: Pick<Exercise, "kind" | "id" | "finale">[],
  portrait = false,
): Region {
  const map = chapterMapFor(id);
  const markers: Marker[] = [],
    trails: Trail[] = [];
  const project = ([column, row]: readonly [number, number]) => {
    const x = Math.round(240 + (column - 35) * 6.5),
      y = Math.round(128 + (row - 12) * 8.5);
    return portrait ? { x: 256 - y, y: x } : { x, y };
  };
  // Keep the finale and authored stops clear when an exercise is added
  // before the author gives it a permanent location.
  const reserved = [...map.cores, ...map.sides, [65, 12] as const].map(project);
  function fallback() {
    const candidates = [4, 20, 12, 8, 16].flatMap((row) =>
      [16, 35, 54, 25, 45, 9, 61].map((col) => project([col, row])),
    );
    const distance = (point: Point) =>
      Math.min(
        ...[...markers, ...reserved].map((m) =>
          Math.hypot(m.x - point.x, m.y - point.y),
        ),
      );
    return candidates.reduce((best, p) =>
      distance(p) > distance(best) ? p : best,
    );
  }
  function add(
    key: string,
    kind: Marker["kind"],
    token: string,
    point?: readonly [number, number],
  ) {
    const position = point ? project(point) : fallback();
    const marker = { key, kind, token, ...position };
    markers.push(marker);
    return marker;
  }
  const lesson = add("lesson:" + id, "lesson", "START", [5, 11]);
  const cores = items
    .filter((e) => e.kind === "core" && !e.finale)
    .map((e, i) =>
      add(e.id, "core", String(i + 1).padStart(2, "0"), map.cores[i]),
    );
  const finale = items.find((e) => e.kind === "core" && e.finale);
  const main = [lesson, ...cores];
  if (finale) main.push(add(finale.id, "final", "FINAL", [65, 12]));
  main
    .slice(1)
    .forEach((to, i) => trails.push({ from: main[i], to, side: false }));
  items
    .filter((e) => e.kind === "optional")
    .forEach((e, i) => {
      const to = add(e.id, "optional", "S" + (i + 1), map.sides[i]);
      trails.push({
        from: cores[map.sideOrigins[i]] ?? cores[0] ?? lesson,
        to,
        side: true,
      });
    });
  const seed = Array.from(id).reduce(
    (n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0,
    1,
  );
  return {
    title: map.name,
    titleFr: map.nameFr,
    biome: map.biome,
    markers,
    trails,
    seed,
    width: portrait ? 256 : 480,
    height: portrait ? 480 : 256,
  };
}

// Include both endpoints. Roads and their bridges always meet the DOM markers.
export function routePoints({ from, to, side }: Trail, seed: number) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const steps = Math.ceil(length * 1.6);
  const bend = (seed % 2 ? 1 : -1) * Math.min(length * 0.14, side ? 10 : 17);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const offset =
      Math.sin(Math.PI * t) * (bend + Math.sin(11 * t + (seed % 9)) * 6);
    return {
      x: Math.round(from.x + dx * t - (dy / length) * offset),
      y: Math.round(from.y + dy * t + (dx / length) * offset),
    };
  });
}
