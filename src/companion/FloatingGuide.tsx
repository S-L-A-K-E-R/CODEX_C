import { type CSSProperties, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EyeOff, Pin, Orbit, Lightbulb, MessagesSquare, X } from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import { Mascot } from "./Mascot.tsx";
import { constrain, useRoaming } from "./roaming.ts";
import type { review, Spotlight } from "./location.ts";
import "./floating.css";

type Destination = { message: string; caption: string; href: string };
type Props =
  | (WorkspaceProps & { destination?: never })
  | (Partial<WorkspaceProps> & { destination: Destination; hide: () => void });
interface WorkspaceProps {
  reviewFile: typeof review;
  source: string;
  filename: string;
  diagnostics: string;
  failedCase?: number;
  caseDetail?: string;
  firstHint?: string;
  showChat: () => void;
  onHint?: () => void;
  point: (spot?: Spotlight) => void;
  hide: () => void;
  active: boolean;
  hasFindings: boolean;
}

export function FloatingGuide({
  destination,
  reviewFile,
  source = "",
  filename = "",
  diagnostics = "",
  failedCase,
  caseDetail,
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
  const [tip, show] = useState<{ spot?: Spotlight; message: string }>();
  const button = useRef<HTMLButtonElement>(null);
  const { pos, move, save, pinned, phase, engage } = useRoaming(
    button,
    !!tip || !!active,
  );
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
  function dismiss() {
    show(undefined);
    point?.();
    button.current?.focus({ preventScroll: true });
  }
  return createPortal(
    <div
      className="guide-space"
      onPointerEnter={() => engage(true)}
      onPointerLeave={() => engage(false)}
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
        data-roam={!pinned}
        data-phase={phase}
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
            ? " · Déplace-moi avec la souris ou les flèches. Début réactive les déplacements."
            : " · Drag or use arrow keys to move. Home resumes roaming.")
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
            save();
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
          if (destination) {
            show({ message: destination.message });
            return;
          }
          const next = reviewFile(
            source,
            filename,
            diagnostics,
            failedCase,
            firstHint,
            fr,
            caseDetail,
          );
          show(next);
          point?.(next.spot);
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
            "guide-tip " +
            (pos.x > 0.5 ? "guide-left" : "guide-right") +
            (pos.y > 0.5 ? " above" : "")
          }
          style={
            {
              "--x": pos.x,
              "--y": pos.y,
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
              {tip.spot ? (
                <>
                  {tip.spot.kind === "idea"
                    ? fr
                      ? "Une piste"
                      : "Try this"
                    : fr
                      ? "À vérifier"
                      : "Take a look"}{" "}
                  · {fr ? "Ligne" : "Line"} {tip.spot.line}
                </>
              ) : fr ? (
                "Compagnon"
              ) : (
                "Companion"
              )}
            </span>
            <button
              onClick={() => save(pinned ? undefined : pos)}
              title={
                pinned
                  ? fr
                    ? "Reprendre les déplacements"
                    : "Resume roaming"
                  : fr
                    ? "Épingler ici"
                    : "Pin here"
              }
            >
              {pinned ? <Orbit size={15} /> : <Pin size={15} />}
            </button>
            <button
              onClick={() => {
                point?.();
                hide();
              }}
              title={
                destination
                  ? fr
                    ? "Masquer sur cette page"
                    : "Hide on this page"
                  : fr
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
            {destination ? (
              <a href={destination.href}>{destination.caption}</a>
            ) : (
              <button
                onClick={() => {
                  show(undefined);
                  showChat();
                }}
              >
                <MessagesSquare size={15} />
                {fr ? "Discuter" : "Ask me"}
              </button>
            )}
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
    </div>,
    document.body,
  );
}
