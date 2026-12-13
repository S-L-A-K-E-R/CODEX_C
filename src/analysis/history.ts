import type {
  ChallengeComparison,
  MetricSample,
  SourceMetrics,
} from "./metrics.ts";

export const HISTORY_LIMIT = 8;
export type MetricKey = keyof SourceMetrics | "timeMs";

// Old saves kept only the endpoints. They are consecutive only at two checks.
// Keep first as a separate benchmark when intermediate checks were lost.
export function recent(stats: ChallengeComparison) {
  const prior = stats.previous ?? (stats.checks === 2 ? [stats.first] : []);
  return [...prior, stats.latest];
}

export function fastest(...values: number[]) {
  const known = values.filter((v) => v > 0);
  return known.length ? Math.min(...known) : 0;
}

function minimum(a?: number, b?: number) {
  if (a === undefined) return b;
  if (b === undefined) return a;
  return Math.min(a, b);
}

export function addSample(
  previous: ChallengeComparison | undefined,
  latest: MetricSample,
): ChallengeComparison {
  const lowestComplexity = minimum(
    previous?.lowestComplexity,
    latest.complexity,
  );
  return {
    first: previous?.first ?? latest,
    latest,
    previous: previous ? recent(previous).slice(1 - HISTORY_LIMIT) : [],
    fastest: fastest(previous?.fastest ?? 0, latest.timeMs),
    leastWork: Math.min(previous?.leastWork ?? Infinity, latest.workUnits),
    shortest: Math.min(
      previous?.shortest ?? Infinity,
      latest.sourceInstructions,
    ),
    ...(lowestComplexity === undefined ? {} : { lowestComplexity }),
    checks: Math.min(1_000_000, (previous?.checks ?? 0) + 1),
  };
}

// A shared backup can appear in both tabs. Merge known samples once and
// deterministically order distinct submissions with the same timestamp.
function compare(a: MetricSample, b: MetricSample) {
  return (
    Date.parse(a.recordedAt) - Date.parse(b.recordedAt) ||
    a.workUnits - b.workUnits ||
    a.sourceInstructions - b.sourceInstructions ||
    (a.complexity ?? 0) - (b.complexity ?? 0) ||
    a.timeMs - b.timeMs
  );
}
export function mergeComparisons(
  a: ChallengeComparison,
  b: ChallengeComparison,
): ChallengeComparison {
  const ordered = [...recent(a), ...recent(b)].sort(compare);
  const known = ordered.filter(
    (sample, i) => !i || compare(sample, ordered[i - 1]) !== 0,
  );
  const lowestComplexity = minimum(a.lowestComplexity, b.lowestComplexity);
  return {
    first: compare(a.first, b.first) <= 0 ? a.first : b.first,
    latest: known.at(-1)!,
    previous: known.slice(-HISTORY_LIMIT, -1),
    fastest: fastest(a.fastest, b.fastest),
    leastWork: Math.min(a.leastWork, b.leastWork),
    shortest: Math.min(a.shortest, b.shortest),
    ...(lowestComplexity === undefined ? {} : { lowestComplexity }),
    checks: Math.max(a.checks, b.checks, known.length),
  };
}

export function measured(value: number | undefined, key: MetricKey) {
  return value === undefined || (key === "timeMs" && value === 0)
    ? undefined
    : value;
}

export function change(
  latest: MetricSample,
  prior: MetricSample | undefined,
  key: MetricKey,
) {
  const before = measured(prior?.[key], key),
    after = measured(latest[key], key);
  if (before === undefined || after === undefined) return undefined;
  // Browser timers can report 0.60000000009 ms and 0.59999999999 ms
  // for two identical durations. Suppress changes below display precision.
  const difference =
    key === "timeMs" && after.toFixed(2) === before.toFixed(2)
      ? 0
      : after - before;
  return {
    difference,
    percent: before ? Math.abs((100 * difference) / before) : undefined,
  };
}
