import { useEffect, useRef } from "react";
import { CornerDownLeft } from "lucide-react";
import { useLanguage } from "../i18n/Language.tsx";
import type { Prompt } from "../runtime/client.ts";
import "./TerminalPrompt.css";

export function TerminalPrompt({
  prompt,
  onSubmit,
}: {
  prompt: Prompt;
  onSubmit: (value: string | null) => void;
}) {
  const field = useRef<HTMLInputElement>(null);
  const fr = useLanguage().language === "fr";
  const label = fr
    ? "Saisir une valeur puis Entrée"
    : "Type a value and press Enter";
  useEffect(() => {
    field.current?.focus();
    field.current?.scrollIntoView({ block: "nearest" });
  }, [prompt]);
  return (
    <>
      {prompt.replay && (
        <small>
          {fr
            ? "Compatibilité · réexécution après chaque ligne"
            : "Compatibility mode · reruns after each line"}
        </small>
      )}
      <form
        className="live-prompt"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit((field.current?.value ?? "") + "\n");
        }}
      >
        <span aria-hidden="true">❯</span>
        <input
          key="stdin"
          ref={field}
          autoComplete="off"
          spellCheck={false}
          aria-label={label}
          placeholder={label}
          maxLength={50000}
          onKeyDown={(e) => {
            if (e.ctrlKey && e.key === "d") {
              e.preventDefault();
              onSubmit(null);
            }
          }}
        />
        <button title={fr ? "Envoyer" : "Send"}>
          <CornerDownLeft size={16} />
        </button>
        <button type="button" onClick={() => onSubmit(null)} title="Ctrl+D">
          EOF
        </button>
      </form>
    </>
  );
}
