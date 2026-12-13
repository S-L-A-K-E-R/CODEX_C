import { useMemo, useRef, useState, useLayoutEffect } from "react";
import type { Chapter, Exercise } from "../data/curriculum.ts";
import { buildRegion } from "../map/region.ts";
import { RegionBoard, type MapEntry } from "../map/RegionBoard.tsx";
import { PixelIcon, type MarkerState } from "../map/PixelIcon.tsx";
import { useLanguage } from "../i18n/Language.tsx";
import { TinyMedals } from "./TinyMedals.tsx";
import { lockedBy } from "../state/path.ts";
import { useProgress } from "../state/store.ts";

export function ChapterTrail({
  chapter,
  items,
}: {
  chapter: Chapter;
  items: Exercise[];
}) {
  const {
    t,
    language,
    course: { goldFor },
  } = useLanguage();
  const progress = useProgress();
  const container = useRef<HTMLElement>(null);
  const [portrait, setPortrait] = useState(false);
  useLayoutEffect(() => {
    const el = container.current!;
    const measure = () => setPortrait(el.clientWidth < 480);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const world = useMemo(
    () => buildRegion(chapter.id, items, portrait),
    [chapter.id, items, portrait],
  );
  const exercises = new Map(items.map((item) => [item.id, item]));
  const entries = world.markers.map((marker): MapEntry => {
    if (marker.kind === "lesson") {
      const read = !!progress.lessons[chapter.id];
      return {
        marker,
        title: t("A quick introduction"),
        category: t("Quick lesson"),
        state: read ? "complete" : "available",
        status: t(read ? "Lesson read" : "Available"),
        href: "#lesson/" + chapter.id,
        goldCompleted: false,
      };
    }
    const exercise = exercises.get(marker.key)!;
    const prerequisite = lockedBy(exercise, items, progress);
    const done = !!progress.completed[exercise.id];
    const gold = goldFor(exercise.id);
    const goldCompleted = !!gold && !!progress.completed[gold.id];
    const state: MarkerState = goldCompleted
      ? "mastered"
      : done
        ? "complete"
        : prerequisite
          ? "locked"
          : "available";
    const category = t(
      marker.kind === "final"
        ? "Final challenge"
        : marker.kind === "optional"
          ? "Side quest"
          : "Core challenge",
    );
    return {
      marker,
      title: exercise.title,
      category,
      state,
      status: t(
        {
          mastered: "Gold earned",
          complete: "Completed · Try gold",
          locked: "Locked",
          available: "Available",
        }[state],
      ),
      href: prerequisite ? undefined : "#workspace/" + exercise.id,
      blockedBy: prerequisite
        ? t("Unlock after {title}", { title: prerequisite.title })
        : undefined,
      goldId: done ? gold?.id : undefined,
      goldCompleted,
      completedId: done ? exercise.id : undefined,
    };
  });
  const mainEntries = entries.filter(
    (entry) => entry.marker.kind !== "optional",
  );
  const sideEntries = entries.filter(
    (entry) => entry.marker.kind === "optional",
  );

  function entryList(list: MapEntry[]) {
    return list.map((entry) => (
      <li className={"trail-index-entry " + entry.state} key={entry.marker.key}>
        <span className={"trail-index-token " + entry.state}>
          {entry.marker.kind === "lesson" && language === "fr"
            ? "DÉBUT"
            : entry.marker.token}
        </span>
        <span className="trail-index-description">
          {entry.href ? (
            <a href={entry.href}>{entry.title}</a>
          ) : (
            <span>{entry.title}</span>
          )}
          <small>
            {entry.category} - {entry.blockedBy ?? entry.status}
          </small>
          {entry.completedId && (
            <TinyMedals
              id={entry.completedId}
              stats={progress.comparisons[entry.completedId]}
            />
          )}
        </span>
        {entry.goldId && (
          <a className="trail-gold-link" href={"#workspace/" + entry.goldId}>
            {t(entry.goldCompleted ? "Open gold" : "Try gold")}
          </a>
        )}
      </li>
    ));
  }

  return (
    <section
      ref={container}
      className="trail-chapter"
      aria-label={t("Zoomed chapter region")}
    >
      <div className="trail-map-header">
        <div className="trail-chapter-intro">
          <h3>{t("Your mission in this chapter")}</h3>
          <p>
            {chapter.subtitle}{" "}
            {t(
              "Practice {topics} through coding challenges, with optional side quests to explore further.",
              {
                topics: chapter.concepts.slice(0, 3).join(", "),
              },
            )}
          </p>
        </div>
        <button
          type="button"
          className="trail-back-to-world"
          onClick={() =>
            document
              .getElementById("world-atlas")
              ?.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                  .matches
                  ? "instant"
                  : "smooth",
                block: "start",
              })
          }
        >
          {"↑"} {t("Back to chapters")}
        </button>
      </div>
      <RegionBoard
        world={world}
        entries={entries}
        label={t("Chapter path: {title}", { title: chapter.title })}
      />
      <div className="trail-map-key" aria-label={t("Map legend")}>
        <span className="available">
          <PixelIcon kind="core" state="available" /> {t("Available")}
        </span>
        <span className="locked">
          <PixelIcon kind="core" state="locked" /> {t("Locked")}
        </span>
        <span className="complete">
          <PixelIcon kind="core" state="complete" /> {t("Completed")}
        </span>
        <span className="mastered">
          <PixelIcon kind="core" state="mastered" /> {t("Gold earned")}
        </span>
        <span>
          <PixelIcon kind="final" state="available" /> {t("Final challenge")}
        </span>
      </div>
      <div className="trail-index">
        <div className="trail-index-group">
          <h4>{t("Core path")}</h4>
          <ol>{entryList(mainEntries)}</ol>
        </div>
        <div className="trail-index-group">
          <h4>{t("Side quests")}</h4>
          <ol>{entryList(sideEntries)}</ol>
        </div>
      </div>
    </section>
  );
}
