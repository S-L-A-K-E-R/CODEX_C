import { useEffect, useRef, useState } from "react";
import { Bot, Send, ScanSearch, Lightbulb } from "lucide-react";
import { HintText } from "../components/HintText.tsx";
import { useLanguage } from "../i18n/Language.tsx";
import type { Exercise } from "../data/curriculum.ts";
import { inspect, type Finding } from "./inspect.ts";
import {
  coachText,
  localTopic,
  type Intent,
  type Topic,
  type Context,
} from "./coach.ts";
import { browserModel, options, consult } from "./model.ts";
import { anchor, type Spotlight } from "./location.ts";
import { Mascot } from "./Mascot.tsx";
import "./companion.css";

interface Props {
  point: (spot: Spotlight) => void;
  source: string;
  filename: string;
  diagnostics: string;
  findings?: Finding[];
  reviewStatus: "ready" | "uncached" | "unavailable" | "checking";
  enableReview: () => void;
  exercise?: Pick<Exercise, "brief"> & { hints: string[] };
  failedCase?: number;
  caseDetail?: string;
  hintCount: number;
  reveal: () => void;
}
type Turn = { question: string; answer: string; topic?: Topic; ai: boolean };
export default function Companion({
  source,
  point,
  filename,
  diagnostics,
  findings,
  reviewStatus,
  enableReview,
  exercise,
  failedCase,
  caseDetail,
  hintCount,
  reveal,
}: Props) {
  const { language } = useLanguage();
  const fr = language === "fr";
  const [status, setStatus] = useState("checking"),
    [ai, enable] = useState(false);
  const [busy, wait] = useState(false),
    [question, type] = useState("");
  const [history, remember] = useState<Turn[]>([]);
  const active = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const label = (en: string, french: string) => (fr ? french : en);
  useEffect(() => {
    let live = true;
    const model = browserModel();
    if (model)
      model.availability(options(language)).then(
        (state) => {
          if (live) setStatus(state);
        },
        () => {
          if (live) setStatus("unavailable");
        },
      );
    else setStatus("unavailable");
    return () => {
      live = false;
    };
  }, [language]);
  useEffect(() => {
    remember([]);
    wait(false);
    return () => {
      active.current?.abort();
      active.current = null;
    };
  }, [source, diagnostics, failedCase, filename, language]);
  useEffect(() => {
    if (history.length) end.current?.scrollIntoView({ block: "nearest" });
  }, [history]);
  function cancel() {
    active.current?.abort();
    active.current = null;
    wait(false);
  }
  async function ask(intent: Intent) {
    if (busy) return;
    const message =
      intent === "question"
        ? question.trim()
        : intent === "review"
          ? label("Review this file", "Analyser le fichier")
          : label("Next hint", "Indice suivant");
    if (!message) return;
    const ctx: Context = {
      source,
      brief: exercise?.brief ?? "",
      question: intent === "question" ? message : "",
      failedCase,
      caseDetail,
      findings: findings ?? inspect(source, filename, diagnostics),
      prior: history.at(-1)?.topic,
    };
    const controller = new AbortController();
    active.current = controller;
    const model = browserModel();
    let topic = localTopic(ctx),
      followUp = intent === "question" && ctx.prior === topic;
    let hint =
      intent === "hint" ||
      (intent === "question" && /\b(hint|indice)\b/i.test(message));
    let used = false;
    // An explicit review should never lose a concrete line to a generic model suggestion.
    if (
      ai &&
      model &&
      !hint &&
      !(intent === "review" && (ctx.findings.length || ctx.failedCase))
    ) {
      wait(true);
      try {
        const session = await model.create({
          ...options(language),
          signal: controller.signal,
        });
        try {
          const answer = await consult(session, ctx, intent, controller.signal);
          if (answer.route === "hint") hint = true;
          else {
            topic = answer.topic;
            followUp = answer.followUp;
          }
          used = true;
        } finally {
          session.destroy();
        }
      } catch {
        if (!controller.signal.aborted) {
          enable(false);
          setStatus("failed");
        }
      }
    }
    if (controller.signal.aborted) return;
    active.current = null;
    wait(false);
    const answer =
      hint && exercise
        ? (exercise.hints[hintCount] ??
          label(
            "All hints revealed. Try a small test.",
            "Tous les indices sont affichés. Essaie un petit test.",
          ))
        : coachText(topic, fr, ctx, followUp);
    if (hint && exercise && hintCount < exercise.hints.length) reveal();
    if (!hint) {
      const match = ctx.findings.find((f) => f.topic === topic);
      point(
        match
          ? {
              line: match.line,
              kind: topic === "compiler" ? "error" : "review",
            }
          : anchor(source, topic),
      );
    }
    remember((previous) => [
      ...previous.slice(-5),
      { question: message, answer, topic: hint ? undefined : topic, ai: used },
    ]);
    if (intent === "question") type("");
  }
  const supported = ["available", "downloadable", "downloading"].includes(
    status,
  );
  return (
    <section className="coach">
      <div className="eyebrow">CODEX · {label("PREVIEW", "APERÇU")}</div>
      <h2>
        <Mascot /> {label("Companion", "Compagnon")}
      </h2>
      <p>
        {label(
          "Ask about the active file. Suggestions can be wrong. I offer questions and clues, never a finished solution.",
          "Pose une question sur le fichier actif. Mes pistes peuvent être fausses. Je donne des indices, jamais une solution complète.",
        )}
      </p>
      <div className="coach-local">
        {supported ? (
          <label>
            <Bot size={14} aria-hidden="true" />{" "}
            <input
              type="checkbox"
              checked={ai}
              disabled={busy}
              onChange={(e) => enable(e.target.checked)}
            />{" "}
            {label("Use browser AI", "Utiliser l’IA du navigateur")}
          </label>
        ) : (
          <strong>{label("Local rules", "Règles locales")}</strong>
        )}
        <small>
          {supported
            ? label(
                "Optional on-device model. First use may download a large model. Code and chat stay here.",
                "Modèle local facultatif. Le premier usage peut télécharger un gros modèle. Code et messages restent ici.",
              )
            : label(
                "Browser AI unavailable. Local checks and hints still work.",
                "IA du navigateur indisponible. Les vérifications locales et les indices restent disponibles.",
              )}
        </small>
      </div>
      {/\.[ch]$/.test(filename) && (
        <div className="coach-compiler">
          <small role="status">
            {reviewStatus === "ready"
              ? label(
                  "Live C17 checks · Clang",
                  "Vérifications C17 en direct · Clang",
                )
              : reviewStatus === "checking"
                ? label(
                    "Checking compiler availability…",
                    "Vérification du compilateur…",
                  )
                : reviewStatus === "unavailable"
                  ? label(
                      "Clang could not finish this check. Local hints are available.",
                      "Clang n’a pas pu terminer. Les indices locaux restent disponibles.",
                    )
                  : label(
                      "Live C17 checks need the compiler and headers (about 12 MB on first use).",
                      "L’analyse C17 utilise le compilateur et ses en-têtes (environ 12 Mo au premier usage).",
                    )}
          </small>
          {(reviewStatus === "uncached" || reviewStatus === "unavailable") && (
            <button className="btn" type="button" onClick={enableReview}>
              {label("Enable Clang checks", "Activer les vérifications Clang")}
            </button>
          )}
        </div>
      )}
      {!!findings?.length &&
        (findings.length > 1 ||
          history.at(-1)?.topic !== findings[0].topic) && (
          <div className="coach-findings">
            <small role="status">
              {label(
                "Local checks · select a line",
                "Vérifications locales · choisir une ligne",
              )}
            </small>
            {findings.map(({ topic, line, diagnostic }) => (
              <button
                type="button"
                key={line + topic + (diagnostic ?? "")}
                onClick={() =>
                  point({
                    line,
                    kind: topic === "compiler" ? "error" : "review",
                  })
                }
              >
                {coachText(topic, fr, {
                  source,
                  question: "",
                  brief: "",
                  findings: [{ line, topic, diagnostic }],
                })}
              </button>
            ))}
          </div>
        )}
      <div className="coach-thread" aria-live="polite">
        {history.map((turn, i) => (
          <div key={i}>
            <b>{turn.question}</b>
            <HintText text={turn.answer} />
            <small>
              {turn.ai
                ? label("On-device AI", "IA locale")
                : label("Local guide", "Guide local")}
            </small>
          </div>
        ))}
        <div ref={end} />
      </div>
      {busy ? (
        <button className="btn" onClick={cancel}>
          {label("Working… Cancel", "En cours… Annuler")}
        </button>
      ) : (
        <>
          <div className="coach-actions">
            <button onClick={() => void ask("review")}>
              <ScanSearch size={15} />
              {label("Review file", "Analyser")}
            </button>
            {exercise && (
              <button
                disabled={hintCount >= exercise.hints.length}
                onClick={() => void ask("hint")}
              >
                <Lightbulb size={15} />
                {label("Hint", "Indice")} {hintCount}/{exercise.hints.length}
              </button>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask("question");
            }}
          >
            <input
              aria-label={label("Ask the companion", "Interroger le compagnon")}
              maxLength={400}
              value={question}
              onChange={(e) => type(e.target.value)}
              placeholder={label(
                "Why does my loop stop?",
                "Pourquoi ma boucle s’arrête ?",
              )}
            />
            <button
              disabled={!question.trim()}
              aria-label={label("Ask", "Demander")}
            >
              <Send size={16} />
            </button>
          </form>
        </>
      )}
      <small>
        {label(
          "Editing or closing this panel clears the conversation.",
          "Modifier le code ou fermer ce panneau efface la discussion.",
        )}
      </small>
    </section>
  );
}
