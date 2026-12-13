import { lazy, Suspense, useState } from "react";
import { BookMarked } from "lucide-react";
import { Modal } from "../components/shared.tsx";
import { useLanguage } from "../i18n/Language.tsx";
import type { Chapter } from "../data/curriculum.ts";
import "./Depth.css";

const Guide = lazy(() => import("./Guide.tsx"));
const modes = ["fast", "normal", "detailed"] as const;
type Mode = (typeof modes)[number];
const key = "codex-c:lesson-depth";
export function useDepth() {
  const [mode, select] = useState<Mode>(() => {
    try {
      return modes.find((m) => m === localStorage.getItem(key)) ?? "normal";
    } catch {
      return "normal";
    }
  });
  function choose(value: Mode) {
    select(value);
    try {
      localStorage.setItem(key, value);
    } catch {
      /* session only */
    }
  }
  return { mode, choose };
}
export function SheetButton({ chapter }: { chapter: Chapter }) {
  const [open, show] = useState(false);
  const label = useLanguage().language === "fr" ? "Aide-mémoire" : "Cheatsheet";
  return (
    <>
      <button className="guide-open" onClick={() => show(true)}>
        <BookMarked size={15} />
        {label}
      </button>
      {open && (
        <Modal
          title={label + " · " + chapter.title}
          onClose={() => show(false)}
        >
          <Suspense fallback={<p role="status">…</p>}>
            <Guide id={chapter.id} />
          </Suspense>
        </Modal>
      )}
    </>
  );
}
export function DepthSwitch({
  depth,
  chapter,
}: {
  depth: ReturnType<typeof useDepth>;
  chapter: Chapter;
}) {
  const fr = useLanguage().language === "fr";
  return (
    <div className="guide-controls">
      <div role="group" aria-label={fr ? "Niveau de détail" : "Lesson depth"}>
        {modes.map((mode, i) => (
          <button
            key={mode}
            aria-pressed={mode === depth.mode}
            onClick={() => depth.choose(mode)}
          >
            {fr ? ["Rapide", "Normal", "Détaillé"][i] : mode}
          </button>
        ))}
      </div>
      <SheetButton chapter={chapter} />
    </div>
  );
}
export function Reference({ chapter, mode }: { chapter: Chapter; mode: Mode }) {
  const { language, course } = useLanguage();
  const fr = language === "fr";
  return (
    <div className="guide-reference">
      <h3>
        {fr ? "À connaître pour les exercices" : "What the challenges use"}
      </h3>
      <Suspense fallback={<p role="status">…</p>}>
        <Guide id={chapter.id} detail={mode === "detailed"} />
      </Suspense>
      {mode === "detailed" && (
        <details className="guide-tasks">
          <summary>
            {fr ? "Préparer chaque exercice" : "Prepare for each challenge"}
          </summary>
          {course.byChapter(chapter.id).map((task) => (
            <div key={task.id}>
              <b>{task.title}</b>
              <p>{task.brief}</p>
              <small>
                {fr ? "Entrée" : "Input"} · {task.input}
              </small>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
export function WorkspaceGuide({ chapter }: { chapter: Chapter }) {
  const depth = useDepth();
  return (
    <div className="workspace-guide">
      <DepthSwitch chapter={chapter} depth={depth} />
      {depth.mode !== "fast" &&
        chapter.lesson.map(([heading, body]) => (
          <section key={heading}>
            <h3>{heading}</h3>
            <p>{body}</p>
          </section>
        ))}
      <Reference chapter={chapter} mode={depth.mode} />
      <pre className="mini-code">{chapter.example}</pre>
    </div>
  );
}
