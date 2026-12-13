import { cppLanguage } from "@codemirror/lang-cpp";
import { highlightCode, tagHighlighter, tags } from "@lezer/highlight";
import type { defaults } from "./palette.ts";

// Keep the editor and read-only examples on the same Lezer tags and styles.
const rules = [
  [tags.keyword, "keyword"],
  [tags.typeName, "type"],
  [tags.string, "string"],
  [tags.number, "number"],
  [tags.comment, "comment"],
  [tags.meta, "directive"],
  [tags.function(tags.variableName), "function"],
  [tags.operator, "operator"],
] as const;

type Kind = (typeof rules)[number][1];
type Colors = typeof defaults;
export function tokenStyle(kind: Kind, colors: Colors) {
  return {
    color: colors[kind],
    ...(kind === "comment" ? { fontStyle: "italic" } : {}),
  };
}
export function editorStyles(colors: Colors) {
  return rules.map(([tag, kind]) => ({ tag, ...tokenStyle(kind, colors) }));
}

const priority = [...rules].reverse();
const highlighter = tagHighlighter(
  rules.map(([tag, kind]) => ({ tag, class: kind })),
);
export function tokenizeC(code: string) {
  const tokens: { text: string; kind?: Kind }[] = [];
  highlightCode(
    code,
    cppLanguage.parser.parse(code),
    highlighter,
    (text, classes) => {
      // If more than one tag applies, use the last matching editor style.
      const names = classes.split(" ");
      const kind = priority.find(([, name]) => names.includes(name))?.[1];
      tokens.push({ text, kind });
    },
    () => tokens.push({ text: "\n" }),
  );
  return tokens;
}
