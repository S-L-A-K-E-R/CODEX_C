import { useState } from "react";
import { useLanguage } from "../i18n/Language.tsx";
import { FloatingGuide } from "./FloatingGuide.tsx";

// Outside the editor, offer a way into the relevant lesson or playground.
// This view never reads or reviews a student's saved files.
export function SiteGuide({ route }: { route: string }) {
  const {
    language,
    t,
    course: { getChapter },
  } = useLanguage();
  const [hidden, hide] = useState(false);
  if (hidden) return null;
  const fr = language === "fr";
  const [page, id] = route.split("/");
  const chapter =
    (page === "lesson" || page === "path") && id ? getChapter(id) : undefined;
  const destination = chapter
    ? {
        message: chapter.subtitle,
        caption:
          page === "lesson"
            ? t("Open the example in the workspace.")
            : t("Quick lesson"),
        href:
          (page === "lesson" ? "#workspace/example:" : "#lesson/") + chapter.id,
      }
    : {
        message: fr
          ? "Essaie une idée en C. Je pourrai t’aider à relire ton code dans l’éditeur."
          : "Try an idea in C. I can help you review your code in the editor.",
        caption: t("Open playground"),
        href: "#workspace/playground",
      };
  return <FloatingGuide destination={destination} hide={() => hide(true)} />;
}
