import { useState } from "react";
import type { Exercise } from "../data/curriculum.ts";
import { previews, visibleSpace } from "../data/previews.ts";
import { useLanguage } from "../i18n/Language.tsx";
import { matchesOutput } from "../runtime/types.ts";
import "./ExampleLab.css";

export function ExampleLab({ exercise }: { exercise: Exercise }) {
  const { language, t } = useLanguage();
  const fr = language === "fr";
  const [index, select] = useState(0);
  const [custom, adjust] = useState<number | null>(null);
  const [marks, toggle] = useState(false);
  const [predict, hide] = useState(false);
  const [guess, type] = useState("");
  const test = exercise.tests[index];
  const preview = previews[exercise.id];
  const input = custom === null ? test.input : custom + "\n";
  const output = custom === null ? test.output : preview.show(custom);
  const format = (s: string) => (marks ? visibleSpace(s) : s);
  return (
    <div className="example example-lab">
      <div className="lab-actions">
        {exercise.tests.length > 1 && (
          <select
            aria-label={fr ? "Cas" : "Case"}
            value={index}
            onChange={(event) => {
              select(Number(event.target.value));
              adjust(null);
              type("");
            }}
          >
            {exercise.tests.map((item, i) => (
              <option key={i} value={i}>
                {i + 1}/{exercise.tests.length} · {t(item.label)}
              </option>
            ))}
          </select>
        )}
        <button aria-pressed={marks} onClick={() => toggle(!marks)}>
          {fr ? "Espaces" : "Whitespace"}
        </button>
        <button
          aria-pressed={predict}
          onClick={() => {
            hide(!predict);
            type("");
          }}
        >
          {predict ? (fr ? "Révéler" : "Reveal") : fr ? "Prédire" : "Predict"}
        </button>
      </div>
      {marks && (
        <small>
          {fr
            ? "· espace   ⇥ tabulation   ↵ fin de ligne"
            : "· space   ⇥ tab   ↵ newline"}
        </small>
      )}
      <div>{t("EXAMPLE INPUT")}</div>
      {preview ? (
        <div className="lab-adjust">
          <input
            aria-label={fr ? "Modifier la valeur" : "Change value"}
            type="range"
            min={preview.min}
            max={preview.max}
            value={Number(input)}
            onChange={(e) => {
              adjust(e.target.valueAsNumber);
              type("");
            }}
          />
          <output>{Number(input)}</output>
          <button
            onClick={() => {
              adjust(null);
              type("");
            }}
          >
            ↺ {fr ? "Initial" : "Reset"}
          </button>
        </div>
      ) : (
        <pre>{format(input) || t("(no input)")}</pre>
      )}
      <div>{t("EXPECTED OUTPUT")}</div>
      {predict ? (
        <>
          <textarea
            aria-label={fr ? "Ta prédiction" : "Your prediction"}
            value={guess}
            onChange={(e) => type(e.target.value)}
            maxLength={4000}
            spellCheck={false}
          />
          <small role="status">
            {!guess
              ? fr
                ? "Prédis le texte affiché."
                : "Predict the printed text."
              : matchesOutput(guess, output, test.comparison)
                ? fr
                  ? "✓ Exact !"
                  : "✓ Correct!"
                : fr
                  ? "Compare les valeurs et la mise en forme."
                  : "Check the values and formatting."}
          </small>
        </>
      ) : (
        <pre aria-live="polite">{format(output) || t("(no output)")}</pre>
      )}
    </div>
  );
}
