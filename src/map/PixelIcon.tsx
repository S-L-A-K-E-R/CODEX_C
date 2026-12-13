import type { Marker } from "./region.ts";
export type MarkerState = "available" | "locked" | "complete" | "mastered";

// Deliberately small pixel silhouettes stay readable over detailed terrain.
export function PixelIcon({
  kind,
  state,
}: {
  kind: Marker["kind"];
  state: MarkerState;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="region-icon"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      <g fill="#191a23">
        {kind === "lesson" ? (
          <>
            <path d="M1 4h8v1h6V4h8v16h-8v2H9v-2H1Z" />
            <path fill="#cb7334" d="M3 7h18v11H3Z" />
            <path
              fill="#fff0b0"
              d="M3 5h6v1h2v11H9v-1H3Zm18 0h-6v1h-2v11h2v-1h6Z"
            />
            <path
              fill="#ac7141"
              d="M5 8h4v1H5Zm0 3h4v1H5Zm10 0h4v1h-4Zm0 2h3v1h-3Z"
            />
            <path fill="#dc4939" d="M16 5h3v5h-1V9h-1v1h-1Z" />
          </>
        ) : kind === "optional" ? (
          <>
            <path d="M2 7h2V4h16v3h2v13H2Z" />
            <path fill="#a34e28" d="M4 8h16v10H4Z" />
            <path fill="#ea8741" d="M4 7h16v3H4Z" />
            <path fill="#ffd867" d="M5 6h14v1H5Zm0 2h2v10H5Zm12 0h2v10h-2Z" />
            <path d="M3 11h18v2H3Zm6-1h6v6H9Z" />
            <path fill="#fff6a3" d="M11 11h2v3h-2Z" />
          </>
        ) : kind === "final" ? (
          <>
            <path d="M1 4h4v2h2v2h2V5h1V2h4v3h1v3h2V6h2V4h4v8h-1v5h-1v4H3v-4H2v-5H1Z" />
            <path
              fill="#f3a229"
              d="M3 7h2v2h2v2h3V8h1V5h2v3h1v3h3V9h2V7h2v5h-1v3H4v-3H3Zm2 10h14v2H5Z"
            />
            <path
              fill="#ffef80"
              d="M4 11h4v2H4Zm7-3h2v3h-2Zm5 3h4v2h-4ZM5 17h12v1H5Z"
            />
            <path fill="#f24748" d="M11 11h2v3h-2Z" />
          </>
        ) : (
          <>
            <path d="M10 0h4v2h2v2h2v2h2v2h2v2h2v4h-2v2h-2v2h-2v2h-2v2h-2v2h-4v-2H8v-2H6v-2H4v-2H2v-2H0v-4h2V8h2V6h2V4h2V2h2Z" />
            <path
              fill="var(--gem)"
              d="M11 2h2v2h2v2h2v2h2v2h2v4h-2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2H3v-4h2V8h2V6h2V4h2Z"
            />
            <path
              fill="#183341"
              d="M11 5h2v2h2v2h2v2h2v2h-2v2h-2v2h-2v2h-2v-2H9v-2H7v-2H5v-2h2V9h2V7h2Z"
            />
            <path
              fill="#f9fff8"
              d="M9 10h2v1H9v2h2v1H9v-1H8v-2h1Zm6 0h-2v1h2v2h-2v1h2v-1h1v-2h-1Z"
            />
          </>
        )}
      </g>
      {state !== "available" && (
        <g transform="translate(14 13)">
          <path fill="#171c26" d="M0 4h1V2h1V0h6v2h1v2h1v7H0Z" />
          {state === "locked" ? (
            <>
              <path fill="#eceada" d="M2 5h6v4H2Zm1-3h4v3H6V3H4v2H3Z" />
              <path fill="#4a505a" d="M4 6h2v2H4Z" />
            </>
          ) : state === "complete" ? (
            <path
              fill="#86ff96"
              d="M1 5h2v1h1V5h1V4h1V3h1V2h2v3H8v1H7v1H6v1H5v1H3V8H2V7H1Z"
            />
          ) : (
            <path fill="#ffe371" d="M4 1h2v3h3v2H7v3H6V8H4v1H3V6H1V4h3Z" />
          )}
        </g>
      )}
    </svg>
  );
}
