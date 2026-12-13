import { useEffect, useRef, useState, useMemo } from "react";
import { Minus, Plus, LocateFixed } from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import { type Region, type Marker } from "./region.ts";
import { paintRegion } from "./terrain.ts";
import { PixelIcon, type MarkerState } from "./PixelIcon.tsx";
import "./region.css";

export interface MapEntry {
  marker: Marker;
  title: string;
  category: string;
  state: MarkerState;
  status: string;
  href?: string;
  blockedBy?: string;
  goldId?: string;
  goldCompleted: boolean;
  completedId?: string;
}

// The geography is stable. Only the decorative weather changes between visits.
function Landscape({ world }: { world: Region }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    // A narrow container can switch to portrait during layout. Skip painting
    // the superseded landscape frame, and do not repaint when focus changes.
    const frame = requestAnimationFrame(() => {
      const context = ref.current?.getContext("2d");
      if (context) paintRegion(context, world);
    });
    return () => cancelAnimationFrame(frame);
  }, [world]);
  const clouds = useMemo(
    () =>
      [
        [-6, 14],
        [69, 6],
        [82, 67],
        [18, 82],
        [40, 36],
      ].map(([x, y]) => ({
        left: x + "%",
        top: y + Math.random() * 7 + "%",
        animationDelay: -Math.random() * 24 + "s",
        animationDuration: 30 + Math.random() * 24 + "s",
      })),
    [],
  );
  return (
    <>
      <canvas
        className="region-terrain"
        ref={ref}
        width={world.width}
        height={world.height}
        aria-hidden="true"
      />
      <div className="region-weather" aria-hidden="true">
        {clouds.map((style, i) => (
          <svg
            key={i}
            className="region-cloud"
            viewBox="0 0 90 30"
            shapeRendering="crispEdges"
            style={style}
          >
            <path
              fill="#fff5ce"
              opacity=".53"
              d="M1 20h6v-4h10v-6h9V6h9V3h17v4h7v4h9v5h12v3h8v4H73v3H32v-2H12v-1H1Z"
            />
            <path
              fill="#fffbea"
              d="M17 16h7V9h11V5h15v3h6v5h9v4h7v3H42v-2H17Z"
            />
          </svg>
        ))}
      </div>
    </>
  );
}

function Stop({
  entry,
  world,
  selected,
  select,
}: {
  entry: MapEntry;
  world: Region;
  selected: boolean;
  select: () => void;
}) {
  const fr = useLanguage().language === "fr";
  const { marker } = entry;
  const token = fr && marker.kind === "lesson" ? "DÉBUT" : marker.token;
  const label = [
    token,
    entry.title,
    entry.category,
    entry.blockedBy ?? entry.status,
  ].join(" · ");
  const common = {
    className:
      "chapter-map-node " +
      entry.state +
      " " +
      marker.kind +
      (selected ? " selected" : ""),
    style: {
      left: (marker.x / world.width) * 100 + "%",
      top: (marker.y / world.height) * 100 + "%",
    },
    onFocus: select,
    onPointerEnter: select,
    "aria-label": label,
    title: label,
  };
  const icon = (
    <>
      <PixelIcon kind={marker.kind} state={entry.state} />
      <span aria-hidden="true">{token}</span>
    </>
  );
  return entry.href ? (
    <a {...common} href={entry.href}>
      {icon}
    </a>
  ) : (
    <span
      {...common}
      role="link"
      tabIndex={0}
      aria-disabled="true"
      onClick={select}
    >
      {icon}
    </span>
  );
}

export function RegionBoard({
  world,
  entries,
  label,
}: {
  world: Region;
  entries: MapEntry[];
  label: string;
}) {
  const { t, language } = useLanguage();
  const fr = language === "fr";
  const [picked, select] = useState<string>();
  const current =
    entries.find((e) => e.marker.key === picked) ??
    entries.find((e) => e.state === "available") ??
    entries[0];
  const [zoom, setZoom] = useState(1);
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const focus = el.querySelector<HTMLElement>(".selected");
    if (focus) {
      el.scrollLeft = focus.offsetLeft - el.clientWidth / 2;
      el.scrollTop = focus.offsetTop - el.clientHeight / 2;
    }
  }, [zoom, world]);
  return (
    <section className="region" aria-label={label}>
      <header className="region-heading">
        <svg viewBox="0 0 24 24" width="27" height="27" aria-hidden="true">
          <path fill="#a58651" d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" />
          <path fill="#ffe5ab" d="M12 0v12H0l9-3Zm0 12h12l-9 3-3 9Z" />
          <path fill="#1e3437" d="M12 8l4 4-4 4-4-4Z" />
        </svg>
        <h3>{fr ? world.titleFr : world.title}</h3>
        <div className="region-tools">
          <button
            type="button"
            disabled={zoom === 1}
            aria-label={fr ? "Dézoomer" : "Zoom out"}
            onClick={() => setZoom(zoom - 0.5)}
          >
            <Minus size={16} />
          </button>
          <button
            type="button"
            disabled={zoom === 1}
            aria-label={fr ? "Recentrer la carte" : "Reset map"}
            onClick={() => setZoom(1)}
          >
            <LocateFixed size={16} />
          </button>
          <button
            type="button"
            disabled={zoom === 2}
            aria-label={fr ? "Zoomer" : "Zoom in"}
            onClick={() => setZoom(zoom + 0.5)}
          >
            <Plus size={16} />
          </button>
        </div>
      </header>
      <div
        className="region-viewport"
        ref={viewport}
        data-zoomed={zoom > 1}
        tabIndex={zoom > 1 ? 0 : undefined}
        style={{ aspectRatio: world.width + "/" + world.height }}
        onPointerDown={(e) => {
          if (
            zoom === 1 ||
            e.pointerType === "touch" ||
            e.button !== 0 ||
            (e.target as Element).closest(".chapter-map-node")
          )
            return;
          const el = e.currentTarget;
          drag.current = {
            id: e.pointerId,
            x: el.scrollLeft + e.clientX,
            y: el.scrollTop + e.clientY,
          };
          el.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const start = drag.current;
          if (!start || start.id !== e.pointerId) return;
          e.currentTarget.scrollLeft = start.x - e.clientX;
          e.currentTarget.scrollTop = start.y - e.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <nav
          className="region-board"
          aria-label={label}
          style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}
        >
          <Landscape world={world} />
          {entries.map((entry) => (
            <Stop
              key={entry.marker.key}
              entry={entry}
              world={world}
              selected={entry === current}
              select={() => select(entry.marker.key)}
            />
          ))}
        </nav>
      </div>
      <div className={"region-focus " + current.state}>
        <PixelIcon kind={current.marker.kind} state={current.state} />
        <div>
          {current.href ? (
            <a href={current.href}>{current.title}</a>
          ) : (
            <strong>{current.title}</strong>
          )}
          <small>
            {current.category} · {current.blockedBy ?? current.status}
          </small>
        </div>
        {current.goldId && (
          <a className="region-gold" href={"#workspace/" + current.goldId}>
            {t(current.goldCompleted ? "Open gold" : "Try gold")}
          </a>
        )}
      </div>
    </section>
  );
}
