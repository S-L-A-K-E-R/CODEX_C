import { useId } from "react";

// A layered glass shell, a recessed visor and offset pupils give each orbit
// a small amount of parallax. Unique paint IDs allow two sizes to coexist.
export function Mascot() {
  const id = useId();
  return (
    <svg className="guide-mascot" viewBox="0 0 96 100" aria-hidden="true">
      <defs>
        <radialGradient id={id + "body"} cx=".28" cy=".18" r=".9">
          <stop stopColor="#ebffed" />
          <stop offset=".25" stopColor="#65ffd1" />
          <stop offset=".65" stopColor="#17d49f" />
          <stop offset=".88" stopColor="#00aa92" />
          <stop offset="1" stopColor="#057167" />
        </radialGradient>
        <linearGradient id={id + "glass"} x1="0" x2=".8" y2="1">
          <stop stopColor="#7febe4" />
          <stop offset=".25" stopColor="#174857" />
          <stop offset="1" stopColor="#071e35" />
        </linearGradient>
        <linearGradient id={id + "tail"} x2=".8" y2=".6">
          <stop stopColor="#dfff70" />
          <stop offset="1" stopColor="#7ffcaa" />
        </linearGradient>
      </defs>
      <g className="guide-float">
        <path
          d="M37 73Q20 78 20 86Q35 91 47 76M59 72Q76 77 76 85Q64 90 51 77"
          fill={"url(#" + id + "tail)"}
        />
        <path
          d="M48 8C61 8 64 21 75 28C96 41 91 59 74 66C63 72 61 84 47 84C34 84 32 72 21 66C1 55 5 38 21 28C34 20 34 8 48 8Z"
          fill={"url(#" + id + "body)"}
          stroke="#acfbe1"
          strokeWidth="2.3"
        />
        <path
          d="M14 45Q14 34 34 27M38 20Q44 12 52 15"
          fill="none"
          stroke="#efffff"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".7"
        />
        <path d="M38 70Q48 81 59 69Q48 73 38 70Z" fill="#deff73" />
        <g className="guide-visor" transform="rotate(-7,45,46)">
          <rect x="17" y="28" width="57" height="36" rx="17" fill="#93ffdc" />
          <rect
            x="17"
            y="26"
            width="57"
            height="36"
            rx="17"
            fill={"url(#" + id + "glass)"}
            stroke="#0f9884"
            strokeWidth="2"
          />
          <path
            d="M24 39Q27 29 49 30"
            stroke="#bffff6"
            strokeWidth="2.4"
            strokeLinecap="round"
            fill="none"
            opacity=".65"
          />
          <g className="guide-eyes" fill="#d9fff3">
            <rect x="31" y="37" width="8" height="15" rx="4" />
            <rect x="51" y="37" width="8" height="15" rx="4" />
          </g>
        </g>
      </g>
    </svg>
  );
}
