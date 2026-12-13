import { useProgress } from "../state/store.ts";
import { nextChallenge } from "../state/path.ts";
import { challengeXp } from "../analysis/learning.ts";
import { go } from "./shared.tsx";
import "./Victory.css";
import {
  Trophy,
  ArrowRight,
  Code2,
  House,
  Sparkles,
  Check,
} from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import type { ChallengeComparison } from "../analysis/metrics.ts";
import { references } from "../analysis/references.ts";
import { TinyMedals } from "./TinyMedals.tsx";
import { SolutionCharts } from "./SolutionCharts.tsx";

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
  const chapter = course.getChapter(exercise.chapter)?.title;
  const percent = Math.round((100 * count) / group.length);
  return (
    <div className="victory">
      <div className="win-head">
        <div className="win-cup" aria-hidden="true">
          <Sparkles size={16} />
          <Trophy size={34} strokeWidth={1.9} />
        </div>
        <div className="win-title">
          <h3 title={exercise.title}>{exercise.title}</h3>
          <div className="win-xp">
            <strong>
              {newAward ? "+" : ""}
              {challengeXp(exercise)} XP
            </strong>
            <span>
              <Check size={14} />
              {exercise.tests.length}/{exercise.tests.length}{" "}
              {fr ? "tests réussis" : "tests passed"}
            </span>
            <TinyMedals id={id} stats={stats} />
          </div>
        </div>
        <div className="win-path" title={chapter}>
          <div>
            <b>{chapter}</b>
            <span>
              {count} / {group.length} {fr ? "défis" : "challenges"}
            </span>
          </div>
          <div className="win-ring">
            <svg viewBox="0 0 48 48" aria-hidden="true">
              <circle cx="24" cy="24" r="20" />
              <circle
                cx="24"
                cy="24"
                r="20"
                pathLength="100"
                strokeDasharray={percent + " 100"}
              />
            </svg>
            {percent}%
          </div>
        </div>
      </div>
      <SolutionCharts stats={stats} reference={references[id]} />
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
