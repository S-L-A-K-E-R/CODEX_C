import { useEffect, useRef } from "react";
import { useLanguage } from "../i18n/Language.tsx";
import { pointAt, spotlightField } from "../editor/spotlight.ts";
import type { Finding } from "../companion/inspect.ts";
import type { Spotlight } from "../companion/location.ts";
import { frenchEditor } from "../i18n/editor.ts";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLineGutter,
  highlightActiveLine,
  drawSelection,
  highlightSpecialChars,
  rectangularSelection,
} from "@codemirror/view";
import { cpp } from "@codemirror/lang-cpp";
import {
  bracketMatching,
  indentOnInput,
  indentUnit,
  foldGutter,
  foldKeymap,
  syntaxHighlighting,
  HighlightStyle,
} from "@codemirror/language";
import { tags } from "@lezer/highlight";
import {
  defaultKeymap,
  history,
  historyKeymap,
  indentWithTab,
} from "@codemirror/commands";
import {
  closeBrackets,
  closeBracketsKeymap,
  autocompletion,
  acceptCompletion,
  ifNotIn,
  completionKeymap,
  snippetCompletion,
} from "@codemirror/autocomplete";
import { searchKeymap, highlightSelectionMatches } from "@codemirror/search";
import { lintGutter, setDiagnostics, type Diagnostic } from "@codemirror/lint";

import { functions } from "../editor/library.ts";
import type { defaults } from "../editor/palette.ts";
function syntax(c: typeof defaults) {
  return [
    EditorView.theme({
      "&.cm-editor": { backgroundColor: c.background, color: c.foreground },
      ".cm-content": { caretColor: c.function },
      ".cm-cursor": { borderLeftColor: c.function },
      ".cm-activeLine": { backgroundColor: c.foreground + "12" },
    }),
    syntaxHighlighting(
      HighlightStyle.define([
        { tag: tags.keyword, color: c.keyword },
        { tag: tags.typeName, color: c.type },
        { tag: tags.string, color: c.string },
        { tag: tags.number, color: c.number },
        { tag: tags.comment, color: c.comment, fontStyle: "italic" },
        { tag: tags.meta, color: c.directive },
        { tag: tags.function(tags.variableName), color: c.function },
        { tag: tags.operator, color: c.operator },
      ]),
    ),
  ];
}
const theme = EditorView.theme(
  {
    "&": { height: "100%", backgroundColor: "#151c20", color: "#dce2e1" },
    ".cm-scroller": {
      overflow: "auto",
      fontFamily: '"SFMono-Regular", Consolas, "Liberation Mono", monospace',
      lineHeight: "1.8",
    },
    ".cm-content": { padding: "22px 0", caretColor: "#b9f46a" },
    ".cm-line": { padding: "0 20px" },
    ".cm-gutters": {
      backgroundColor: "#151c20",
      color: "#657378",
      border: "none",
      paddingLeft: "8px",
    },
    ".cm-activeLineGutter": { backgroundColor: "#202b2d" },
    // CodeMirror draws selections behind the text. An opaque active-line
    // background hides partial selections on the current line.
    // This translucent overlay keeps the same color over #151c20.
    ".cm-activeLine": { backgroundColor: "rgba(43, 58, 58, 0.5)" },
    ".cm-cursor": { borderLeftColor: "#b9f46a" },
    // drawSelection() paints its own selection layer. Style it explicitly rather
    // than relying on the browser's native ::selection highlight.
    ".cm-selectionLayer .cm-selectionBackground": {
      backgroundColor: "#46545f !important",
    },
    "&.cm-focused .cm-selectionLayer .cm-selectionBackground": {
      backgroundColor: "#6c7b85 !important",
    },
    // Native selection fallback (for browsers or selections outside the layer).
    ".cm-content ::selection": {
      backgroundColor: "#6c7b85 !important",
    },
    ".cm-panels": { backgroundColor: "#20292e", color: "#dce2e1" },
    ".cm-tooltip": {
      backgroundColor: "#263238",
      border: "1px solid #52636b",
      color: "#e5eded",
    },
    ".cm-matchingBracket": {
      backgroundColor: "#3c5138",
      outline: "1px solid #769e5d",
    },
    ".cm-searchMatch": { backgroundColor: "#796224" },
    ".cm-tooltip-autocomplete > ul > li[aria-selected]": {
      backgroundColor: "#3e5541",
      color: "#eff8e5",
    },
  },
  { dark: true },
);

const completions = [
  ...[
    "int",
    "double",
    "char",
    "float",
    "long",
    "short",
    "unsigned",
    "void",
    "const",
    "return",
    "break",
    "continue",
    "typedef",
    "struct",
    "sizeof",
    "NULL",
  ].map((label) => ({ label, type: "keyword" })),
  ...functions,
  ..."auto case default do else enum extern goto register restrict signed static switch union volatile _Bool bool true false size_t FILE EOF stdin stdout stderr"
    .split(" ")
    .map((label) => ({ label, type: "keyword" })),
  snippetCompletion("if (${condition}) {\n    ${}\n}", {
    label: "if",
    type: "keyword",
  }),
  snippetCompletion("for (int ${i} = 0; ${i} < ${n}; ${i}++) {\n    ${}\n}", {
    label: "for",
    type: "keyword",
  }),
  snippetCompletion("while (${condition}) {\n    ${}\n}", {
    label: "while",
    type: "keyword",
  }),
];
export function compilerDiagnostics(
  text: string,
  filename: string,
  doc: EditorState["doc"],
): Diagnostic[] {
  const result: Diagnostic[] = [];
  for (const line of text.split("\n")) {
    const match = line.match(
      /^\/?([^:]+):(\d+):(\d+):\s+(warning|error|fatal error):\s+(.+)$/,
    );
    if (!match || match[1] !== filename) continue;
    const row = Number(match[2]);
    if (row < 1 || row > doc.lines) continue;
    const at = doc.line(row),
      from = Math.min(at.to, at.from + Number(match[3]) - 1);
    result.push({
      from,
      to: Math.min(at.to, from + 1),
      severity: match[4] === "warning" ? "warning" : "error",
      message: match[5],
    });
  }
  return result;
}
export function CodeEditor({
  colors,
  spotlight,
  suggestion,
  value,
  filename,
  onChange,
  fontSize,
  diagnostics,
  onRun,
}: {
  spotlight?: Spotlight;
  suggestion?: Finding;
  colors: typeof defaults;
  value: string;
  filename: string;
  onChange: (value: string) => void;
  fontSize: number;
  diagnostics: string;
  onRun: () => void;
}) {
  const { language, t } = useLanguage();
  const locale = useRef(new Compartment());
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null),
    callback = useRef(onChange),
    run = useRef(onRun);
  const palette = useRef(new Compartment());
  const size = useRef(new Compartment());
  callback.current = onChange;
  run.current = onRun;
  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          theme,
          spotlightField,
          palette.current.of(syntax(colors)),
          indentUnit.of("    "),
          EditorState.tabSize.of(4),
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          highlightSpecialChars(),
          drawSelection(),
          rectangularSelection(),
          history(),
          foldGutter(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          cpp(),
          highlightSelectionMatches(),
          lintGutter(),
          autocompletion({
            override: [
              ifNotIn(
                ["LineComment", "BlockComment", "String", "CharLiteral"],
                (context) => {
                  const word = context.matchBefore(/\w*/);
                  if (!word || (word.from === word.to && !context.explicit))
                    return null;
                  return {
                    from: word.from,
                    options: completions,
                    validFor: /^\w*$/,
                  };
                },
              ),
            ],
          }),
          keymap.of([
            {
              key: "Mod-Enter",
              run: () => {
                run.current();
                return true;
              },
            },
            ...closeBracketsKeymap,
            ...completionKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...foldKeymap,
            ...searchKeymap,
            { key: "Tab", run: acceptCompletion },
            indentWithTab,
          ]),
          size.current.of(
            EditorView.theme({ "&": { fontSize: fontSize + "px" } }),
          ),
          locale.current.of([]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged)
              callback.current(update.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
  }, [filename]);
  useEffect(() => {
    view.current?.dispatch({
      effects: locale.current.reconfigure([
        EditorState.phrases.of(language === "fr" ? frenchEditor : {}),
        EditorView.contentAttributes.of({
          "aria-label": t("C code editor: {name}", { name: filename }),
          spellcheck: "false",
        }),
      ]),
    });
  }, [filename, language, t]);
  useEffect(() => {
    const editor = view.current;
    if (editor && editor.state.doc.toString() !== value)
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: value },
      });
  }, [value]);
  useEffect(() => {
    view.current?.dispatch({
      effects: size.current.reconfigure(
        EditorView.theme({ "&": { fontSize: fontSize + "px" } }),
      ),
    });
  }, [fontSize]);
  useEffect(() => {
    const editor = view.current;
    if (editor)
      editor.dispatch(
        setDiagnostics(
          editor.state,
          compilerDiagnostics(diagnostics, filename, editor.state.doc),
        ),
      );
  }, [diagnostics, filename]);
  useEffect(() => {
    view.current?.dispatch({
      effects: palette.current.reconfigure(syntax(colors)),
    });
  }, [colors]);
  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    if (!spotlight) {
      // A background check can tint a line, but must never scroll or move the caret.
      editor.dispatch({
        effects: pointAt.of(
          suggestion && {
            line: suggestion.line,
            kind: suggestion.topic === "compiler" ? "error" : "review",
          },
        ),
      });
      return;
    }
    if (spotlight.line < 1 || spotlight.line > editor.state.doc.lines) {
      editor.dispatch({ effects: pointAt.of(undefined) });
      return;
    }
    const from = editor.state.doc.line(spotlight.line).from;
    // Keep the selection, history and keyboard focus exactly where they are.
    editor.dispatch({
      effects: [
        pointAt.of(spotlight),
        EditorView.scrollIntoView(from, { y: "center" }),
      ],
    });
  }, [spotlight, filename, spotlight ? undefined : suggestion]);
  return <div className="code-editor" ref={host} />;
}
