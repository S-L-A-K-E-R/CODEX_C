import { cppLanguage } from "@codemirror/lang-cpp";
import { inspect } from "./inspect.ts";
import { coachText, localTopic, type Topic } from "./coach.ts";

export interface Spotlight {
  line: number;
  kind: "error" | "review" | "idea";
}

export { home, constrain } from "./roaming.ts";

// A hint can point at a relevant operation even when no mistake was found.
// Use syntax nodes so e.g. a printf inside a comment cannot win the search.
export function anchor(source: string, topic: Topic = "trace"): Spotlight {
  let todo: number | undefined,
    first: number | undefined,
    target: number | undefined;
  cppLanguage.parser.parse(source).iterate({
    enter({ name, from, to }) {
      if (target !== undefined) return false;
      if (/Comment$/.test(name) && /\bTODO\b/i.test(source.slice(from, to)))
        todo ??= from;
      if (
        ["ExpressionStatement", "ReturnStatement", "Declaration"].includes(name)
      )
        first ??= from;
      if (name === "CallExpression") {
        const call = source.slice(from, Math.min(to, from + 32));
        if (
          (topic === "input" &&
            /^(?:f?scanf|fgets|getchar|fgetc)\s*\(/.test(call)) ||
          (topic === "output" &&
            /^(?:f?printf|puts|putchar|fputs)\s*\(/.test(call)) ||
          (topic === "pointer" &&
            /^(?:malloc|realloc|calloc|free)\s*\(/.test(call))
        )
          target = from;
      }
      if (
        (topic === "loop" && /^(For|While|Do)Statement$/.test(name)) ||
        (topic === "branch" && name === "IfStatement") ||
        (["bounds", "index"].includes(topic) &&
          name === "SubscriptExpression") ||
        (topic === "accumulator" &&
          name === "AssignmentExpression" &&
          source.slice(from, to).includes("+=")) ||
        (topic === "division" &&
          name === "BinaryExpression" &&
          source.slice(from, to).includes("/"))
      )
        target = from;
    },
  });
  const position = target ?? todo ?? first ?? 0;
  return { line: source.slice(0, position).split("\n").length, kind: "idea" };
}

export function hintSpot(source: string, hint: string) {
  return anchor(
    source,
    localTopic({ source, question: hint, brief: "", findings: [] }),
  );
}

export function review(
  source: string,
  filename: string,
  diagnostics: string,
  failedCase: number | undefined,
  firstHint: string | undefined,
  fr: boolean,
  caseDetail?: string,
) {
  const findings = inspect(source, filename, diagnostics);
  const ctx = { source, findings, failedCase, caseDetail, brief: "", question: "" };
  const finding = findings[0];
  if (
    finding?.topic === "compiler" &&
    diagnostics
      .split("\n")
      .some(
        (line) =>
          line
            .replace(/^\//, "")
            .startsWith(filename + ":" + finding.line + ":") &&
          line.includes("expected ';'"),
      )
  )
    return {
      spot: { line: finding.line, kind: "error" } as Spotlight,
      message: fr
        ? "Le compilateur attend un point-virgule. Où se termine la dernière instruction commencée sur cette ligne ou la précédente ?"
        : "The compiler expected a semicolon. Where does the last statement on this line or the previous one end?",
    };
  if (finding)
    return {
      spot: {
        line: finding.line,
        kind: finding.topic === "compiler" ? "error" : "review",
      } as Spotlight,
      message: coachText(finding.topic, fr, ctx).replace(
        /^(?:Line|Ligne) \d+ · /,
        "",
      ),
    };
  if (failedCase)
    return {
      spot: anchor(source, "output"),
      message: coachText("output", fr, ctx),
    };
  if (
    !/\bTODO\b/i.test(source) &&
    /\b(?:printf|puts|scanf|for|while|if)\b/.test(source)
  )
    return { spot: anchor(source), message: coachText("trace", fr, ctx) };
  if (firstHint)
    return { spot: hintSpot(source, firstHint), message: firstHint };
  return {
    spot: anchor(source),
    message: fr
      ? "Commence par une seule ligne. Essaie de faire afficher un message dans main, puis lance ton programme."
      : "Start with one line. Try printing a message inside main, then run your program.",
  };
}
