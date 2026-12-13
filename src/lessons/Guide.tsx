import { useLanguage } from "../i18n/Language.tsx";
import guides from "./guides.json";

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
          <pre>
            <code>{row.code}</code>
          </pre>
          <b>{row[language][0]}</b>
          {detail && <p>{row[language][1]}</p>}
        </div>
      ))}
    </div>
  );
}
