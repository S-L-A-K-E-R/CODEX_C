import { StateEffect, StateField } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";
import type { Spotlight } from "../companion/location.ts";

export const pointAt = StateEffect.define<Spotlight | undefined>();

// Clear positions in the document transaction itself. Waiting for a React
// render can leave a line beyond the end of a paste, undo or full replacement.
export const spotlightField = StateField.define<DecorationSet>({
  create: () => Decoration.none,
  update(value, transaction) {
    if (transaction.docChanged) return Decoration.none;
    for (const effect of transaction.effects) {
      if (!effect.is(pointAt)) continue;
      const spot = effect.value;
      if (!spot || spot.line < 1 || spot.line > transaction.newDoc.lines)
        return Decoration.none;
      const mark = Decoration.line({ class: "guide-line guide-" + spot.kind });
      return Decoration.set([
        mark.range(transaction.newDoc.line(spot.line).from),
      ]);
    }
    return value;
  },
  provide: (field) => EditorView.decorations.from(field),
});
