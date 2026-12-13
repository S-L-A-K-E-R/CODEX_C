import { parse, type ParseError } from "jsonc-parser";

export const defaults = {
  function: "#8acbdc",
  keyword: "#c5a0ee",
  type: "#ebc27d",
  string: "#b8d58b",
  number: "#efa878",
  comment: "#8b989a",
  directive: "#86c4d2",
  operator: "#d3dadb",
  background: "#151c20",
  foreground: "#dce2e1",
};
export type Palette = Partial<typeof defaults>;
export type Token = keyof typeof defaults;
export const tokens = Object.keys(defaults) as Token[];
function color(value: unknown) {
  if (typeof value !== "string") return;
  if (/^#[a-f0-9]{6}$/i.test(value)) return value;
  if (/^#[a-f0-9]{3}$/i.test(value))
    return "#" + [...value.slice(1)].map((c) => c + c).join("");
}
export function sanitize(value: unknown): Palette {
  const result: Palette = {};
  if (value && typeof value === "object")
    for (const key of tokens) {
      const hex = color((value as Palette)[key]);
      if (hex) result[key] = hex;
    }
  return result;
}
const scopes: [RegExp, Token][] = [
  [/operator/, "operator"],
  [/preprocessor|directive/, "directive"],
  [/function|method/, "function"],
  [/comment/, "comment"],
  [/string/, "string"],
  [/numeric|number/, "number"],
  [/type|class|struct/, "type"],
  [/keyword|storage/, "keyword"],
];
/** Approximate TextMate selectors with the C parser's smaller token set. Never resolve includes. */
export function importTheme(text: string) {
  const errors: ParseError[] = [];
  const data = parse(text, errors, { allowTrailingComma: true });
  if (errors.length || !data || typeof data !== "object")
    throw Error("Invalid JSON");
  const result: Palette = {};
  function assign(key: Token, value: unknown) {
    const hex = color(value);
    if (hex) result[key] = hex;
  }
  assign("background", data.colors?.["editor.background"]);
  assign("foreground", data.colors?.["editor.foreground"]);
  if (Array.isArray(data.tokenColors))
    for (const rule of data.tokenColors) {
      const selectors = Array.isArray(rule?.scope) ? rule.scope : [rule?.scope];
      for (const selector of selectors) {
        if (typeof selector !== "string") continue;
        for (const part of selector.split(",")) {
          const match = scopes.find(([pattern]) =>
            pattern.test(part.trim().split(/\s+/).pop()!),
          );
          if (match) assign(match[1], rule.settings?.foreground);
        }
      }
    }
  for (const [selector, style] of Object.entries(
    data.semanticTokenColors ?? {},
  )) {
    const match = scopes.find(([pattern]) =>
      pattern.test(selector.split(/[.:]/)[0]),
    );
    if (match)
      assign(
        match[1],
        typeof style === "object" && style && "foreground" in style
          ? style.foreground
          : style,
      );
  }
  if (!Object.keys(result).length) throw Error("No supported colors");
  return result;
}
