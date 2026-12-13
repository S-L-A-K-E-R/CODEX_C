import { TrendingUp, Scissors } from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import { earnedMedals, type ChallengeComparison } from "../analysis/metrics.ts";
import { medalTarget } from "../analysis/references.ts";

export function TinyMedals({
  id,
  stats,
}: {
  id: string;
  stats?: ChallengeComparison;
}) {
  const { t } = useLanguage();
  const reference = medalTarget(id, stats);
  const earned = earnedMedals(stats, reference);
  const options = [
    { kind: "work" as const, icon: TrendingUp, name: t("Optimizer") },
    { kind: "length" as const, icon: Scissors, name: t("Minimalist") },
  ];
  return (
    <span className="tiny-medals">
      {options.map(({ kind, icon: Icon, name }) => {
        const unlocked = earned.includes(kind);
        const tooltip = unlocked
          ? t("{name} medal earned", { name })
          : stats
            ? t(
                "{name} medal locked — improve your code or match the example",
                { name },
              )
            : t(
                "{name} medal locked — check the completed solution to evaluate it",
                { name },
              );
        return (
          <span
            className={
              "tiny-medal " + kind + (unlocked ? " earned" : " locked")
            }
            title={tooltip}
            aria-label={tooltip}
            key={kind}
          >
            <Icon size={11} aria-hidden="true" />
          </span>
        );
      })}
    </span>
  );
}
