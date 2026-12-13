import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  analyzeSource,
  earnedMedals,
  type MetricSample,
} from "../src/analysis/metrics.ts";
import { references, medalTarget } from "../src/analysis/references.ts";
import {
  recent,
  change,
  addSample,
  HISTORY_LIMIT,
  mergeComparisons,
} from "../src/analysis/history.ts";
import {
  freshProgress,
  recordComparison,
  parseBackup,
  mergeProgress,
} from "../src/state/progress.ts";

const sample = (i: number): MetricSample => ({
  recordedAt: new Date(Date.UTC(2026, 0, 1, 0, 0, i)).toISOString(),
  timeMs: i / 2,
  sourceInstructions: 10 + i,
  workUnits: 100 - i,
  complexity: 2 + i,
});

test("every chart baseline matches the verified C implementation", () => {
  const keys = new Set<string>();
  for (const file of readdirSync("tests/fixtures").filter((f) =>
    f.endsWith("solutions.json"),
  )) {
    const fixture: Record<string, Record<string, string>> = JSON.parse(
      readFileSync("tests/fixtures/" + file, "utf8"),
    );
    for (const [id, files] of Object.entries(fixture)) {
      assert.ok(!keys.has(id), id);
      keys.add(id);
      assert.deepEqual(
        references[id],
        analyzeSource(files),
        id + " · run npm run metrics:generate",
      );
    }
  }
  assert.deepEqual(new Set(Object.keys(references)), keys);
});

test("the structural score ignores comments, strings and directives, separating decisions from loop cost", () => {
  const metric = analyzeSource({
    "main.c":
      '#define IF if(x)\nint main(void){ /* if || */ puts("if ?"); do {} while(0); if(a&&b)return 0;}',
  });
  assert.equal(metric.complexity, 4);
  assert.equal(
    analyzeSource({ "main.c": "for(int i=0;i<100;i++){sum+=i;}" }).complexity,
    2,
  );
});

test("successful checks keep eight recent samples, lifetime records, and a previous solution after backup", () => {
  let state = freshProgress();
  for (let i = 0; i < 12; i++)
    state = recordComparison(state, "task", sample(i));
  state = recordComparison(state, "other", sample(1));
  assert.deepEqual(parseBackup(JSON.stringify(state)), state);
  const c = state.comparisons.task;
  assert.equal(c.checks, 12);
  assert.equal(c.first.timeMs, 0);
  assert.equal(c.fastest, 0.5);
  assert.equal(c.lowestComplexity, 2);
  assert.equal(c.shortest, 10);
  assert.equal(recent(c).length, HISTORY_LIMIT);
  assert.deepEqual(recent(c).at(-2), sample(10));
  assert.deepEqual(recent(c)[0], sample(4));
  assert.deepEqual(recent(state.comparisons.other), [sample(1)]);
});

test("cross-tab merges deduplicate shared passes and retain independent ones", () => {
  const a = recordComparison(freshProgress(), "x", sample(1));
  const b = recordComparison(a, "x", sample(2));
  const c = recordComparison(a, "x", sample(3));
  const result = mergeProgress(c, b).comparisons.x;
  assert.deepEqual(recent(result), [sample(1), sample(2), sample(3)]);
  assert.deepEqual(mergeProgress(b, c).comparisons.x, result);
  assert.deepEqual(mergeComparisons(result, result), result);
  assert.equal(result.checks, 3);
  assert.equal(result.fastest, 0.5);
});

test("no invented previous point, complexity or runtime gain on legacy profiles", () => {
  const { complexity, ...old } = sample(0);
  const stats = {
    first: old,
    latest: { ...old, recordedAt: sample(5).recordedAt },
    fastest: 0,
    leastWork: 100,
    shortest: 10,
    checks: 6,
  };
  assert.deepEqual(recent(stats), [stats.latest]);
  assert.deepEqual(recent({ ...stats, checks: 2 }), [old, stats.latest]);
  const next = addSample(stats, sample(6));
  assert.deepEqual(recent(next), [stats.latest, sample(6)]);
  assert.equal(change(sample(6), stats.latest, "complexity"), undefined);
  assert.equal(change(sample(6), stats.latest, "timeMs"), undefined);
  assert.equal(next.fastest, 3);
});

test("deltas compare the prior check with zero and ties handled explicitly", () => {
  assert.equal(change(sample(1), undefined, "workUnits"), undefined);
  assert.deepEqual(change(sample(1), sample(0), "workUnits"), {
    difference: -1,
    percent: 1,
  });
  assert.deepEqual(change(sample(1), sample(0), "sourceInstructions"), {
    difference: 1,
    percent: 10,
  });
  assert.equal(change(sample(1), sample(1), "complexity")?.difference, 0);
  assert.equal(
    change(sample(1), { ...sample(0), workUnits: 0 }, "workUnits")?.percent,
    undefined,
  );
});

test("history validation rejects oversized arrays, malformed samples and bad complexity", () => {
  const state = recordComparison(freshProgress(), "x", sample(4));
  const saved = state.comparisons.x;
  for (const patch of [
    { checks: 40, previous: Array(8).fill(sample(2)) },
    { checks: 2, previous: [{ ...sample(1), recordedAt: "invalid" }] },
    { checks: 2, previous: [{ ...sample(1), timeMs: -1 }] },
    { latest: { ...sample(2), complexity: -1 } },
    { lowestComplexity: 0 },
  ]) {
    assert.throws(() =>
      parseBackup(
        JSON.stringify({
          ...state,
          comparisons: { x: { ...saved, ...patch } },
        }),
      ),
    );
  }
});

test("existing awards survive corrected references while new learners use the current target", () => {
  const old = addSample(undefined, {
    ...sample(0),
    complexity: undefined,
    sourceInstructions: 16,
    workUnits: 40,
  });
  const fresh = addSample(undefined, { ...old.latest, complexity: 4 });
  assert.deepEqual(earnedMedals(old, medalTarget("coin-change-gold", old)), [
    "work",
    "length",
  ]);
  assert.deepEqual(
    earnedMedals(fresh, medalTarget("coin-change-gold", fresh)),
    [],
  );
});
test("timer rounding noise does not imply progress", () => {
  assert.equal(
    change(
      { ...sample(1), timeMs: 0.5999999999 },
      { ...sample(0), timeMs: 0.600000001 },
      "timeMs",
    )?.difference,
    0,
  );
});
