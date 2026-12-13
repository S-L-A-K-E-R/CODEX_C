import { useState } from "react";
import { useProgress } from "../state/store.ts";
import { nextChallenge } from "../state/path.ts";
import { challengeXp } from "../analysis/learning.ts";
import { go } from "./shared.tsx";
import mapMetrics from "../data/map-metrics.json";
import "./Victory.css";
import {
  Trophy,
  ArrowRight,
  Code2,
  House,
  Timer,
  Activity,
  Braces,
  Scissors,
  TrendingUp,
} from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import { earnedMedals, type ChallengeComparison } from "../analysis/metrics.ts";
import baseReferences from "../data/reference-metrics.json";
import extra1Metrics from "../data/expansion-1-metrics.json";
import extra2Metrics from "../data/expansion-2-metrics.json";
import extra3Metrics from "../data/expansion-3-metrics.json";
import extra4Metrics from "../data/expansion-4-metrics.json";
import extra5Metrics from "../data/expansion-5-metrics.json";
const references = {
  ...baseReferences,
  ...mapMetrics,
  ...extra1Metrics,
  ...extra2Metrics,
  ...extra3Metrics,
  ...extra4Metrics,
  ...extra5Metrics,
};

export function TinyMedals({
  id,
  stats,
}: {
  id: string;
  stats?: ChallengeComparison;
}) {
  const { t } = useLanguage();
  const reference = (
    references as Record<
      string,
      { sourceInstructions: number; workUnits: number }
    >
  )[id];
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
export function ChallengeMetrics({
  id,
  stats,
  onClose,
  newAward,
}: {
  id: string;
  stats: ChallengeComparison;
  onClose: () => void;
  newAward: boolean;
}) {
  const { t, language, course } = useLanguage();
  const fr = language === "fr";
  const progress = useProgress();
  const exercise = course.getExercise(id)!;
  const next = nextChallenge(
    exercise,
    course.chapters,
    course.byChapter,
    progress,
  );
  const group = course.byChapter(exercise.chapter);
  const count = group.filter((e) => progress.completed[e.id]).length;
  const reference = (
    references as Record<
      string,
      { sourceInstructions: number; workUnits: number }
    >
  )[id];
  const [metric, setMetric] = useState(0);
  const metrics = [
    {
      label: fr ? "Travail estimé" : "Est. work",
      key: "workUnits",
      best: stats.leastWork,
      target: reference?.workUnits,
      Icon: Activity,
      note: fr
        ? "Estimation statique pondérée par les boucles."
        : "Estimated from source and loop bounds.",
    },
    {
      label: fr ? "Instructions" : "Statements",
      key: "sourceInstructions",
      best: stats.shortest,
      target: reference?.sourceInstructions,
      Icon: Braces,
      note: fr
        ? "Nombre approximatif d’instructions écrites."
        : "Approximate count of written statements.",
    },
    {
      label: fr ? "Durée" : "Runtime",
      key: "timeMs",
      best: stats.fastest,
      target: undefined,
      Icon: Timer,
      note: fr
        ? "Moyenne par test sur cet appareil, hors compilation."
        : "Average per test on this device, excluding compilation.",
    },
  ] as const;
  const { key, target, best, note } = metrics[metric];
  const rows = [
    { name: t("Your latest"), value: stats.latest[key] },
    { name: t("Your first"), value: stats.first[key] },
    { name: fr ? "Record" : "Personal best", value: best },
    ...(target !== undefined
      ? [{ name: t("Example solution"), value: target }]
      : []),
  ];
  const max = Math.max(0.01, ...rows.map((row) => row.value));
  const format = (n: number, time: boolean) =>
    time ? (n === 0 ? "—" : n.toFixed(2) + " ms") : n.toLocaleString(language);
  return (
    <div className="victory">
      <div className="win-head">
        <div className="win-cup">
          <Trophy size={38} strokeWidth={1.7} />
        </div>
        <div>
          <h3>{exercise.title}</h3>
          <div className="win-xp">
            <strong>
              {newAward ? "+" : ""}
              {challengeXp(exercise)} XP
            </strong>
            <span>
              {exercise.tests.length}/{exercise.tests.length}{" "}
              {fr ? "tests réussis" : "tests passed"}
            </span>
            <TinyMedals id={id} stats={stats} />
          </div>
        </div>
      </div>
      <div className="win-path">
        <div>
          <b>{course.getChapter(exercise.chapter)?.title}</b>
          <span>
            {count} / {group.length}
          </span>
        </div>
        <div aria-hidden="true">
          {Array.from({ length: group.length }, (_, i) => (
            <i key={i} className={i < count ? "filled" : ""} />
          ))}
        </div>
      </div>
      <div className="win-options">
        {metrics.map(({ label, Icon, key }, index) => (
          <button
            key={key}
            aria-pressed={metric === index}
            onClick={() => setMetric(index)}
          >
            <span>
              <Icon size={14} />
              {label}
            </span>
            <b>{format(stats.latest[key], key === "timeMs")}</b>
          </button>
        ))}
      </div>
      <div className="win-graph" aria-live="polite">
        {rows.map((row, i) => (
          <div key={key + i}>
            <span>{row.name}</span>
            <div>
              <i style={{ width: (100 * row.value) / max + "%" }} />
            </div>
            <b>{format(row.value, key === "timeMs")}</b>
          </div>
        ))}
        <small>{note}</small>
      </div>
      <div className="win-actions">
        <button onClick={() => go("path")}>
          <House size={16} />
          {fr ? "Accueil" : "Main menu"}
        </button>
        <button onClick={onClose}>
          <Code2 size={16} />
          {fr ? "Continuer à coder" : "Keep coding"}
        </button>
        <button
          onClick={() => go(next ? "workspace/" + next.id : "practice")}
          title={next?.title}
        >
          {next
            ? fr
              ? "Exercice suivant"
              : "Next exercise"
            : t("Practice library")}
          <ArrowRight size={16} />
        </button>
      </div>
    </div>
  );
}
