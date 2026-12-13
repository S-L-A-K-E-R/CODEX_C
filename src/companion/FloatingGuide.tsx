import { type CSSProperties, useEffect, useRef, useState } from "react";
import { EyeOff, Lightbulb, MessagesSquare, X } from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import { Mascot } from "./Mascot.tsx";
import { home, constrain, review, type Spotlight } from "./location.ts";
import "./floating.css";

const key = "codex-c:companion-position";
function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (saved) return constrain(saved);
  } catch {
    /* Invalid and blocked storage both use the default. */
  }
  return home;
}

interface Props {
  source: string;
  filename: string;
  diagnostics: string;
  failedCase?: number;
  firstHint?: string;
  showChat: () => void;
  onHint?: () => void;
  point: (spot?: Spotlight) => void;
  hide: () => void;
  active: boolean;
  hasFindings: boolean;
}

export function FloatingGuide({
  source,
  filename,
  diagnostics,
  failedCase,
  firstHint,
  showChat,
  onHint,
  point,
  hide,
  active,
  hasFindings,
}: Props) {
  const { language } = useLanguage();
  const fr = language === "fr";
  const [pos, move] = useState(restore);
  const [tip, show] = useState<ReturnType<typeof review>>();
  const button = useRef<HTMLButtonElement>(null);
  const drag = useRef<{
    id: number;
    x: number;
    y: number;
    start: typeof pos;
    width: number;
    height: number;
  } | null>(null);
  const moved = useRef(false);
  const trouble = hasFindings || !!failedCase;
  const label = fr ? "Ouvrir le compagnon flottant" : "Open floating companion";
  useEffect(() => {
    show(undefined);
  }, [source, filename, diagnostics, failedCase, language, active]);
  function save(next: typeof pos) {
    move(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* Session only. */
    }
  }
  function dismiss() {
    show(undefined);
    point();
    button.current?.focus({ preventScroll: true });
  }
  return (
    <div
      className="guide-space"
      onKeyDown={(e) => {
        if (e.key === "Escape" && tip) {
          e.stopPropagation();
          dismiss();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        className="guide-bot"
        data-roam={pos.x === home.x && pos.y === home.y}
        style={{
          left: "calc((100% - var(--bot)) * " + pos.x + ")",
          top: "calc((100% - var(--bot)) * " + pos.y + ")",
        }}
        aria-label={label}
        aria-description={
          trouble
            ? fr
              ? "Une piste à vérifier"
              : "Found something to check"
            : undefined
        }
        aria-expanded={!!tip}
        aria-controls={tip ? "guide-tip" : undefined}
        title={
          label +
          (fr
            ? " · Déplace-moi avec la souris ou les flèches. Début me replace."
            : " · Drag or use arrow keys to move. Home resets.")
        }
        onPointerDown={(e) => {
          if (e.button !== 0 || !e.isPrimary) return;
          const el = e.currentTarget,
            parent = el.parentElement!;
          moved.current = false;
          drag.current = {
            id: e.pointerId,
            x: e.clientX,
            y: e.clientY,
            start: pos,
            width: Math.max(1, parent.clientWidth - el.offsetWidth),
            height: Math.max(1, parent.clientHeight - el.offsetHeight),
          };
          el.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || d.id !== e.pointerId) return;
          const dx = e.clientX - d.x,
            dy = e.clientY - d.y;
          if (!moved.current && Math.hypot(dx, dy) < 5) return;
          moved.current = true;
          move(
            constrain({
              x: d.start.x + dx / d.width,
              y: d.start.y + dy / d.height,
            }),
          );
        }}
        onLostPointerCapture={(e) => {
          if (e.pointerId === drag.current?.id) {
            drag.current = null;
            if (moved.current) save(pos);
          }
        }}
        onKeyDown={(e) => {
          const steps: Record<string, [number, number]> = {
            ArrowLeft: [-0.08, 0],
            ArrowRight: [0.08, 0],
            ArrowUp: [0, -0.12],
            ArrowDown: [0, 0.12],
          };
          if (e.key === "Home") {
            e.preventDefault();
            save(home);
          }
          const delta = steps[e.key];
          if (delta) {
            e.preventDefault();
            save(constrain({ x: pos.x + delta[0], y: pos.y + delta[1] }));
          }
        }}
        onClick={(e) => {
          if (e.detail && moved.current) return;
          if (tip) return dismiss();
          const next = review(
            source,
            filename,
            diagnostics,
            failedCase,
            firstHint,
            fr,
          );
          show(next);
          point(next.spot);
        }}
      >
        <span className="guide-orbit">
          <Mascot />
          {trouble && (
            <span
              className="guide-alert"
              aria-label={fr ? "À vérifier" : "Check this"}
            >
              !
            </span>
          )}
        </span>
      </button>
      {tip && (
        <section
          id="guide-tip"
          className={
            "guide-tip " + (pos.x > 0.5 ? "guide-left" : "guide-right")
          }
          style={
            {
              "--distance": Math.min(pos.x, 1 - pos.x),
              "--height":
                "clamp(0px, calc(" +
                pos.y * 100 +
                "% - 88px), max(0px,100% - 176px))",
            } as CSSProperties
          }
          aria-label={fr ? "Suggestion locale" : "Local suggestion"}
        >
          <header>
            <span>
              {tip.spot.kind === "idea"
                ? fr
                  ? "Une piste"
                  : "Try this"
                : fr
                  ? "À vérifier"
                  : "Take a look"}{" "}
              · {fr ? "Ligne" : "Line"} {tip.spot.line}
            </span>
            <button
              onClick={() => {
                point();
                hide();
              }}
              title={
                fr
                  ? "Masquer jusqu’à la réouverture du compagnon"
                  : "Hide until you reopen the companion"
              }
            >
              <EyeOff size={15} />
            </button>
            <button
              onClick={dismiss}
              aria-label={fr ? "Fermer la piste" : "Dismiss suggestion"}
            >
              <X size={15} />
            </button>
          </header>
          <p role="status">{tip.message}</p>
          <footer>
            <button
              onClick={() => {
                show(undefined);
                showChat();
              }}
            >
              <MessagesSquare size={15} />
              {fr ? "Discuter" : "Ask me"}
            </button>
            {onHint && (
              <button
                onClick={() => {
                  show(undefined);
                  onHint();
                }}
              >
                <Lightbulb size={15} />
                {fr ? "Indices" : "Hints"}
              </button>
            )}
          </footer>
        </section>
      )}
    </div>
  );
}
