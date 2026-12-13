import { useState } from "react";
import {
  Activity,
  Braces,
  GitBranch,
  Timer,
  TrendingUp,
  ChartNoAxesColumn,
  Triangle,
} from "lucide-react";
import {
  change,
  measured,
  recent,
  type MetricKey,
} from "../analysis/history.ts";
import type {
  ChallengeComparison,
  SourceMetrics,
  MetricSample,
} from "../analysis/metrics.ts";
import { useLanguage } from "../i18n/Language.tsx";

type Props = { stats: ChallengeComparison; reference?: SourceMetrics };

function Delta({
  latest,
  prior,
  metric,
}: {
  latest: MetricSample;
  prior?: MetricSample;
  metric: MetricKey;
}) {
  const { language } = useLanguage();
  const fr = language === "fr";
  const delta = change(latest, prior, metric);
  if (!prior) return <small>{fr ? "Départ" : "Baseline"}</small>;
  if (!delta) return <small>—</small>;
  if (delta.difference === 0)
    return <small>{fr ? "Identique" : "No change"}</small>;
  const down = delta.difference < 0;
  const value =
    delta.percent === undefined
      ? "+" + delta.difference.toLocaleString(language)
      : (delta.percent < 0.1
          ? fr
            ? "<0,1"
            : "<0.1"
          : delta.percent.toLocaleString(language, {
              maximumFractionDigits: delta.percent >= 100 ? 0 : 1,
              notation: delta.percent > 9999 ? "compact" : "standard",
            })) + "%";
  const direction = down
    ? fr
      ? "Baisse"
      : "Decrease"
    : fr
      ? "Hausse"
      : "Increase";
  return (
    <small
      className={down ? "win-down" : "win-up"}
      aria-label={direction + " " + value}
    >
      <Triangle aria-hidden="true" size={9} fill="currentColor" />
      {value}
    </small>
  );
}

export function SolutionCharts({ stats, reference }: Props) {
  const { language } = useLanguage(),
    fr = language === "fr";
  const [selected, select] = useState<MetricKey>("workUnits");
  const samples = recent(stats),
    prior = samples.at(-2);
  const metrics = [
    {
      key: "workUnits",
      label: fr ? "Travail" : "Est. work",
      best: stats.leastWork,
      Icon: Activity,
      note: fr
        ? "Estimation pondérée par les boucles. Le nombre réel d’opérations peut varier."
        : "Work is estimated from loop bounds. Actual operations can vary.",
    },
    {
      key: "sourceInstructions",
      label: fr ? "Longueur" : "Length",
      best: stats.shortest,
      Icon: Braces,
      note: fr
        ? "Nombre estimé d’instructions écrites dans les fichiers C et en-têtes."
        : "Estimated statement count across C files and headers.",
    },
    {
      key: "complexity",
      label: fr ? "Complexité" : "Complexity",
      best: stats.lowestComplexity,
      Icon: GitBranch,
      note: fr
        ? "Score = 1 + décisions et tests logiques. Ce score ne mesure pas le coût asymptotique."
        : "Structural score = 1 + decisions and logical tests. It does not measure Big O.",
    },
    {
      key: "timeMs",
      label: fr ? "Durée" : "Runtime",
      best: stats.fastest,
      Icon: Timer,
      note: fr
        ? "Moyenne en ms par test sur cet appareil, hors compilation. Les mesures peuvent fluctuer."
        : "Mean ms per test on this device, excluding compilation. Timings can fluctuate.",
    },
  ] as const;
  const metric = metrics.find((m) => m.key === selected)!;
  const format = (
    value: number | undefined,
    key: MetricKey,
    compact = false,
  ) => {
    if (value === undefined || measured(value, key) === undefined) return "—";
    const tiny = key === "timeMs" && value < 0.01;
    return (
      (tiny ? "<" : "") +
      (tiny ? 0.01 : value).toLocaleString(language, {
        maximumFractionDigits: key === "timeMs" ? 2 : 1,
        notation: compact && value >= 10000 ? "compact" : "standard",
      })
    );
  };
  const time = selected === "timeMs";
  const target = time ? measured(metric.best, selected) : reference?.[selected];
  const values = samples.map((s) => measured(s[selected], selected));
  const max = Math.max(target ?? 0, ...values.map((v) => v ?? 0)) || 1;
  const benchmark = fr ? "Référence" : "Reference",
    personal = fr ? "Record" : "Best";
  const first = fr ? "Départ" : "First";
  const you = fr ? "Toi" : "You";
  const passes = fr ? "Solutions validées" : "Verified solutions";
  return (
    <>
      <div className="win-caption">
        <b>{fr ? "Ta dernière solution" : "Your latest solution"}</b>
        <span>
          {prior
            ? fr
              ? "Écart avec la précédente"
              : "Change from previous pass"
            : fr
              ? "Première mesure disponible"
              : "First available measurement"}
        </span>
      </div>
      <div className="win-options">
        {metrics.map(({ label, Icon, key }) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === selected}
            onClick={() => select(key)}
            aria-controls="win-trend"
            title={
              format(stats.latest[key], key) +
              (prior
                ? " · " +
                  (fr ? "Avant" : "Previous") +
                  " " +
                  format(prior[key], key)
                : "")
            }
          >
            <span>
              <Icon size={15} />
              {label}
            </span>
            <div>
              <b>
                {format(stats.latest[key], key, true)}
                {key === "timeMs" && !!stats.latest.timeMs && <em> ms</em>}
              </b>
              <Delta latest={stats.latest} prior={prior} metric={key} />
            </div>
          </button>
        ))}
      </div>
      <div className="win-charts">
        <section id="win-trend" className="win-chart" aria-live="polite">
          <div className="chart-caption">
            <b>
              <ChartNoAxesColumn size={15} />
              {passes}
            </b>
            <span>
              {target !== undefined && (
                <>
                  <i />
                  {time ? personal : benchmark} {format(target, selected, true)}
                </>
              )}
            </span>
          </div>
          <div
            className="trend-plot"
            key={selected}
            role="img"
            aria-label={
              metric.label +
              " · " +
              values
                .map(
                  (v, i) =>
                    "#" +
                    (stats.checks - values.length + i + 1) +
                    " = " +
                    format(v, selected),
                )
                .join(", ")
            }
          >
            {target !== undefined && (
              <div
                className="trend-guide"
                style={{ bottom: (100 * target) / max + "%" }}
              />
            )}
            {values.map((value, i) => {
              const index = stats.checks - values.length + i + 1;
              return (
                <div
                  key={i}
                  className="trend-slot"
                  title={
                    "#" +
                    index +
                    " · " +
                    format(value, selected) +
                    " · " +
                    new Date(samples[i].recordedAt).toLocaleString(language)
                  }
                >
                  <div
                    className="trend-bar"
                    data-latest={i === values.length - 1}
                    style={{ height: ((value ?? 0) / max) * 100 + "%" }}
                  >
                    <b>{format(value, selected, true)}</b>
                  </div>
                  <span>#{index}</span>
                </div>
              );
            })}
          </div>
          <div className="win-records">
            <span>
              {first} <b>{format(stats.first[selected], selected, true)}</b>
            </span>
            {prior && (
              <span>
                {fr ? "Avant" : "Previous"}{" "}
                <b>{format(prior[selected], selected, true)}</b>
              </span>
            )}
            <span>
              {personal} <b>{format(metric.best, selected, true)}</b>
            </span>
          </div>
        </section>
        <section className="win-chart win-vs">
          <div className="chart-caption">
            <b>
              <TrendingUp size={15} />
              {fr ? "Comparaison" : "Comparison"}
            </b>
            <span>
              <i />
              {you}
              <i />
              {benchmark}
            </span>
          </div>
          {metrics.map(({ label, key }) => {
            if (key === "timeMs") return null;
            const value = stats.latest[key],
              benchmarkValue = reference?.[key],
              scale = Math.max(value ?? 0, benchmarkValue ?? 0, 1);
            return (
              <div className="win-pair" key={key}>
                <span>{label}</span>
                <div aria-hidden="true">
                  <i style={{ width: (100 * (value ?? 0)) / scale + "%" }} />
                  <i
                    style={{
                      width: (100 * (benchmarkValue ?? 0)) / scale + "%",
                    }}
                  />
                </div>
                <b
                  aria-label={
                    you +
                    " " +
                    format(value, key) +
                    ", " +
                    benchmark +
                    " " +
                    format(benchmarkValue, key)
                  }
                >
                  {format(value, key, true)}{" "}
                  <em>/ {format(benchmarkValue, key, true)}</em>
                </b>
              </div>
            );
          })}
          <small>
            {fr
              ? "Une solution de référence par exercice. Chaque ligne a sa propre échelle."
              : "One reference solution per exercise. Each row has its own scale."}
          </small>
        </section>
      </div>
      <p className="win-note">{metric.note}</p>
    </>
  );
}
