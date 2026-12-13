import type { ChallengeComparison, SourceMetrics } from "./metrics.ts";
import mapMetrics from "../data/map-metrics.json" with { type: "json" };
import baseReferences from "../data/reference-metrics.json" with { type: "json" };
import extra1Metrics from "../data/expansion-1-metrics.json" with { type: "json" };
import extra2Metrics from "../data/expansion-2-metrics.json" with { type: "json" };
import extra3Metrics from "../data/expansion-3-metrics.json" with { type: "json" };
import extra4Metrics from "../data/expansion-4-metrics.json" with { type: "json" };
import extra5Metrics from "../data/expansion-5-metrics.json" with { type: "json" };
import thresholds from "../data/legacy-medal-thresholds.json" with { type: "json" };

export const references: Record<string, SourceMetrics> = {
  ...baseReferences,
  ...mapMetrics,
  ...extra1Metrics,
  ...extra2Metrics,
  ...extra3Metrics,
  ...extra4Metrics,
  ...extra5Metrics,
};

// Some former benchmarks were more generous. Keep earned medals on existing
// profiles while always plotting today's actual reference measurements.
export function medalTarget(id: string, stats?: ChallengeComparison) {
  const current = references[id];
  const old = (thresholds as Record<string, SourceMetrics>)[id];
  if (!old || stats?.first.complexity !== undefined || !current) return current;
  return {
    workUnits: Math.max(current.workUnits, old.workUnits),
    sourceInstructions: Math.max(
      current.sourceInstructions,
      old.sourceInstructions,
    ),
  };
}
