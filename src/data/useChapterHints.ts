import { useEffect, useState } from "react";
import { useLanguage } from "../i18n/Language.tsx";
import type { Exercise } from "./curriculum.ts";

type Pack = Record<string, { en: string[]; fr: string[] }>;
const packs = import.meta.glob<Pack>("./hints/*.json", { import: "default" });

// Fetch in parallel with the mounted editor. A slow or missing hint chunk
// must never delay editing, compilation or a student's ability to save.
export function useChapterHints(task?: Exercise) {
  const { language } = useLanguage();
  const [pack, setPack] = useState<Pack>();
  const [unavailable, fail] = useState(false);
  const [attempt, start] = useState(0);
  const chapter = task?.chapter;
  useEffect(() => {
    if (!chapter) return;
    let current = true;
    const load = packs["./hints/" + chapter + ".json"];
    fail(false);
    if (!load) {
      fail(true);
      return;
    }
    load().then(
      (data) => {
        if (current) setPack(data);
      },
      () => {
        if (current) fail(true);
      },
    );
    return () => {
      current = false;
    };
  }, [chapter, attempt]);
  return {
    hints: task ? (pack?.[task.id]?.[language] ?? []) : [],
    unavailable,
    retry: () => start((n) => n + 1),
  };
}
