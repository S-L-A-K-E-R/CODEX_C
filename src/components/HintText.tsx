import { memo, type ReactNode } from "react";
import { cppLanguage } from "@codemirror/lang-cpp";
import { classHighlighter, highlightCode } from "@lezer/highlight";
import { useLanguage } from "../i18n/Language.tsx";
import "./HintText.css";

// The same chapter data is used in the hint ladder and the tutor. Only
// recognize the single fenced C fragment, rendering everything as text.
export const HintText = memo(function HintText({ text }: { text: string }) {
  const { language } = useLanguage();
  const match = /^```c\n([\s\S]+?)\n```\n([\s\S]+)$/.exec(text);
  if (!match) return <p>{text}</p>;
  const [, code, question] = match;
  const tokens: ReactNode[] = [];
  highlightCode(
    code,
    cppLanguage.parser.parse(code),
    classHighlighter,
    (value, classes) =>
      tokens.push(
        <span key={tokens.length} className={classes}>
          {value}
        </span>,
      ),
    () => tokens.push("\n"),
  );
  return (
    <div className="hint-fragment">
      <small>
        {language === "fr" ? "Extrait C à adapter" : "C fragment to adapt"}
      </small>
      <pre tabIndex={0}>
        <code>{tokens}</code>
      </pre>
      <p>{question}</p>
    </div>
  );
});
