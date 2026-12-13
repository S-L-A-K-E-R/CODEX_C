import { useEffect, useState, type RefObject } from "react";

// Coordinates are fractions of the viewport minus the mascot's footprint.
// Leave the header, status bar and activity rail accessible on automatic stops.
export const corners = [
  { x: 0.98, y: 0.91 },
  { x: 0.07, y: 0.91 },
  { x: 0.98, y: 0.13 },
];
export const home = corners[0];
export type Position = typeof home;

export function constrain({ x, y }: Position): Position {
  const clamp = (n: number, fallback: number) =>
    Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : fallback;
  return { x: clamp(x, home.x), y: clamp(y, home.y) };
}

const key = "codex-c:companion-position";
function restore(): Position | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y))
      return constrain(saved);
  } catch {
    // Invalid and blocked storage both use automatic placement.
  }
}

export function useRoaming(
  button: RefObject<HTMLButtonElement | null>,
  paused: boolean,
) {
  const [manual, move] = useState(restore);
  const [corner, setCorner] = useState(0);
  const [phase, setPhase] = useState<"idle" | "out" | "in">("idle");
  const [engaged, engage] = useState(false);
  const pinned = !!manual;
  function save(next?: Position) {
    move(next);
    if (!next) setCorner(0);
    try {
      if (next) localStorage.setItem(key, JSON.stringify(next));
      else localStorage.removeItem(key);
    } catch {
      // Manual placement still works for this page.
    }
  }

  useEffect(() => {
    if (paused || pinned || engaged) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      setPhase("idle");
      if (document.hidden || reduced.matches) return;
      timer = window.setTimeout(
        () => {
          if (
            document.querySelector("dialog[open]") ||
            button.current?.matches(":hover, :focus-visible, :active")
          ) {
            schedule();
            return;
          }
          setPhase("out");
          // Change corners only while the mascot is invisible. Keep one stable
          // button so we never lose pointer capture or keyboard focus.
          timer = window.setTimeout(() => {
            setCorner((index) => (index + 1) % corners.length);
            setPhase("in");
            timer = window.setTimeout(schedule, 480);
          }, 350);
        },
        18000 + Math.random() * 8000,
      );
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("input", schedule);
    reduced.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("input", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, [button, paused, pinned, engaged]);
  return {
    pos: manual ?? corners[corner],
    move,
    save,
    pinned,
    engage,
    phase: paused || pinned || engaged ? "idle" : phase,
  };
}
