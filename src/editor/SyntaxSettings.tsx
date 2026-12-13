import {
  createContext,
  useContext,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { Paintbrush } from "lucide-react";
import { Modal } from "../components/shared.tsx";
import { useLanguage } from "../i18n/Language.tsx";
import { useAccentTheme, ACCENT_THEMES } from "../theme/Theme.tsx";
import {
  defaults,
  tokens,
  sanitize,
  importTheme,
  type Palette,
} from "./palette.ts";

const preference = "codex-c:syntax";
function usePalette() {
  const { theme } = useAccentTheme();
  const [values, set] = useState<Palette>(() => {
    try {
      return sanitize(JSON.parse(localStorage.getItem(preference) ?? "{}"));
    } catch {
      return {};
    }
  });
  function change(next: Palette) {
    set(next);
    try {
      localStorage.setItem(preference, JSON.stringify(next));
    } catch {
      /* session only */
    }
  }
  return {
    values,
    colors: useMemo(
      () => ({ ...defaults, function: ACCENT_THEMES[theme].light, ...values }),
      [theme, values],
    ),
    change,
  };
}
const PaletteContext = createContext<ReturnType<typeof usePalette> | null>(
  null,
);
export function SyntaxProvider({ children }: { children: ReactNode }) {
  const palette = usePalette();
  return (
    <PaletteContext.Provider value={palette}>
      {children}
    </PaletteContext.Provider>
  );
}
export function useSyntax() {
  const palette = useContext(PaletteContext);
  if (!palette) throw new Error("Missing syntax provider");
  return palette;
}

const labels = [
  "Fonctions",
  "Mots-clés",
  "Types",
  "Chaînes",
  "Nombres",
  "Commentaires",
  "Directives",
  "Opérateurs",
  "Fond",
  "Texte",
];
export function SyntaxSettings({
  values,
  colors,
  change,
}: ReturnType<typeof useSyntax>) {
  const [open, show] = useState(false),
    [error, fail] = useState(false);
  const fr = useLanguage().language === "fr";
  const title = fr ? "Coloration syntaxique" : "Syntax colors";
  return (
    <>
      <button
        className="icon-btn"
        title={title}
        aria-label={title}
        onClick={() => show(true)}
      >
        <Paintbrush size={16} />
      </button>
      {open && (
        <Modal title={title} onClose={() => show(false)}>
          <pre
            style={{
              background: colors.background,
              color: colors.foreground,
              padding: 16,
              borderRadius: 10,
            }}
          >
            <span style={{ color: colors.type }}>int</span> n ={" "}
            <span style={{ color: colors.number }}>42</span>;{"\n"}
            <span style={{ color: colors.function }}>printf</span>(
            <span style={{ color: colors.string }}>"%d"</span>, n);
          </pre>
          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}
          >
            {tokens.map((key, i) => (
              <label
                key={key}
                style={{ display: "flex", alignItems: "center", gap: 8 }}
              >
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(e) => change({ ...values, [key]: e.target.value })}
                />
                {fr ? labels[i] : key}
              </label>
            ))}
          </div>
          <p>
            {fr ? "Importer un thème VS Code" : "Import VS Code theme"} · JSON /
            JSONC ≤ 1 MiB
          </p>
          <input
            aria-label="VS Code"
            type="file"
            accept=".json,.jsonc"
            style={{ maxWidth: "100%" }}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              e.target.value = "";
              try {
                if (file.size > 1048576) throw Error();
                change(importTheme(await file.text()));
                fail(false);
              } catch {
                fail(true);
              }
            }}
          />
          {error && (
            <p role="alert">
              {fr
                ? "Fichier invalide, trop grand ou sans couleur compatible."
                : "Invalid, oversized or unsupported theme file."}
            </p>
          )}
          <p>
            <button
              className="btn"
              onClick={() => {
                change({});
                fail(false);
              }}
            >
              {fr ? "Rétablir les couleurs du thème" : "Reset to accent colors"}
            </button>
          </p>
        </Modal>
      )}
    </>
  );
}
