import { useMemo } from "react";
import { useSyntax } from "../editor/SyntaxSettings.tsx";
import { tokenizeC, tokenStyle } from "../editor/highlight.ts";
import { useLanguage } from "../i18n/Language.tsx";
import guides from "./guides.json";

function Snippet({ code }: { code: string }) {
  const { colors } = useSyntax();
  const tokens = useMemo(() => tokenizeC(code), [code]);
  return (
    <pre style={{ color: colors.foreground, background: colors.background }}>
      <code>
        {tokens.map(({ text, kind }, i) =>
          kind ? (
            <span key={i} style={tokenStyle(kind, colors)}>
              {text}
            </span>
          ) : (
            text
          ),
        )}
      </code>
    </pre>
  );
}

export default function Guide({
  id,
  detail = false,
}: {
  id: string;
  detail?: boolean;
}) {
  const { language } = useLanguage();
  const rows = guides[id as keyof typeof guides];
  return (
    <div className="guide-sheet">
      <small>
        {language === "fr"
          ? "Extraits indépendants · adapte les noms des variables"
          : "Independent snippets · adapt the variable names"}
      </small>
      {rows.map((row) => (
        <div key={row.code}>
          <Snippet code={row.code} />
          <b>{row[language][0]}</b>
          {detail && <p>{row[language][1]}</p>}
        </div>
      ))}
    </div>
  );
}
