# Authoring and reviewing teaching content

The catalogue now contains 15 chapters and 190 exercises, plus three open project briefs. Its purpose is to establish the teaching format and complete technical path. Each chapter retains three regular core tasks, one cumulative finale, and two or more optional side quests. Every base task has a gold extension. Some maps have more branches, so chapters now contain 12, 14, or 16 exercises including gold versions support additional practice beyond the initial prototype.

## Files to change

- Keep the original lessons and exercises in `src/data/content.json`; additional exercises are split across `src/data/expansion-1.json` through `src/data/expansion-5.json`, plus `src/data/chapter-finales.json` and `src/data/map-extras.json`.
- For new exercises, put French copy under the same ID in the matching `src/data/expansion-N-fr.json` (chapter finales use `src/data/chapter-finales-fr.json` and additional map side quests use `src/data/map-extras-fr.json`; original copy remains in `src/data/fr.json`). Both languages share the code, inputs, expected output, and progression IDs.
- Edit `src/data/curriculum.ts` for projects and typed selectors.
- Add a reference program for every new exercise in the matching `tests/fixtures/expansion-N-solutions.json` (for finales, use `tests/fixtures/chapter-finales-solutions.json`; map side quests use `tests/fixtures/map-extras-solutions.json`).
- Update source acknowledgements in `ATTRIBUTION.md` when introducing material.

The student bundle intentionally contains test cases. Maintenance solutions are separate from the application imports but remain visible in this public repository.

## Chapter contract

Each chapter has a stable `id`, title, subtitle, learning stage, concepts, three short teaching sections, complete runnable C example, source reference and optional teaching widget. Introduce unfamiliar syntax before requiring it. Use explicit input/output examples and explain one new source of difficulty at a time.

Illustrations must say what they model. A pointer illustration with fixed symbolic addresses is a conceptual model, not a claim to inspect the student's actual WASM memory. Correctness comes before animation. Respect reduced-motion preferences.

The course sequence is a recommendation. Students can open later chapters directly for teacher-led sessions. Within a chapter, its first core exercise unlocks the remaining regular core exercises and optional side quests. The crowned cumulative finale unlocks only when all three regular core exercises have been completed; side quests do not gate it. Each original unlocks its own gold extension.


## Chapter index and the 15 ASCII chapter maps

The learning path displays a compact chapter index in `src/components/WorldOverview.tsx`. It links to all 15 chapters, shows each chapter's core progress and gold completion, and allows learners to jump directly to a chapter via `#path/<chapter-id>`. The former large ASCII overworld is no longer shown.

`src/data/chapterMaps.ts` contains 15 **different handcrafted, printable-ASCII** chapter scenes, along with per-chapter `cores`, `sides`, `sideOrigins`, and `turns` arrays. `src/data/asciiMap.ts` builds the terrain and walking roads; `src/components/ChapterTrail.tsx` shows each chapter's map with **color-coded circular challenge markers over the ASCII background**, followed by a compact accessible text index.

* In the chapter map, a **pale green circle** is available, **gray** is locked, **dark green** is complete, and **gold** means the corresponding gold extension has been passed. The crowned finale has its own circle and remains locked until all regular core challenges are completed.
* The road is drawn from the lesson through all regular core challenges to the finale. Optional side branches connect to the core stops specified in `sideOrigins`; they are **not** prerequisites for the finale.
* `cores`, `sides` and `turns` can have different configurations by chapter. Adding an optional exercise in a chapter shows a new side marker automatically, with a fallback position until the layout is hand-tuned.
* Keep marker coordinates at least one row below the top border and away from other markers. `tests/ascii-map.test.ts` verifies map uniqueness, ASCII-only artwork, connected markers and variable chapter sizes. `tests/world-atlas.test.ts` still covers the now-unused overworld generator as a legacy test.
* The headless-browser smoke test verifies the chapter index and the chapter-specific map, not the old overworld.
* Keep all exercise IDs stable when moving nodes: existing progress, drafts and completed gold challenges are tied to these IDs, not map coordinates.

## Interactive lesson visualizations

All 15 chapters now render a dedicated `InteractiveLesson` directly between the three short text sections and the runnable example. This supplements the existing text: do not replace the written explanation or the real, editable C example.

- `src/components/InteractiveLesson.tsx` contains the chapter-indexed metadata (`specs`) and the small deterministic demonstration models (`buildScene`). Every chapter ID in `src/data/content.json` must have an entry. Add matching English and French labels and observations.
- `src/components/InteractiveLesson.css` contains the responsive diagram, editable array cells and line-by-line C highlighting. Respect the current accent setting and reduced-motion preferences.
- The sliders change only the **teaching model**, not a student's code. Step controls advance/reverse the model; `Reset` restores its original inputs. Click an array cell to select it, then use the second slider to change its value.
- Keep displayed code consistent with visible values, array bounds and simulated state. Never claim the displayed values are the actual result of executing user code. The separate workspace example is where students run real C.
- Treat addresses as symbolic, malloc as potentially fallible, and pseudo-random sequences as implementation-specific unless using an explicitly defined teaching generator. Include the null terminator in string-memory diagrams.
- Keep a concise, keyboard-accessible control for each lesson, a visible step indication, and a meaningful explanation of what changed. No backend or additional packages are needed.

## Exercise contract

| Field            | Rule                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------- |
| `id`             | Stable lowercase identifier; changing it breaks progress continuity                   |
| `chapter`        | Existing chapter ID                                                                   |
| `finale`         | Set to `true` only for the chapter's crowned cumulative core exercise                    |
| `kind`           | `core`, `gold` or `optional`                                                          |
| `title`, `brief` | A concrete scenario and unambiguous task                                              |
| `input`          | Exact format, valid ranges and assumptions                                            |
| `output`         | Exact required format and important rounding/whitespace rules                         |
| `tests`          | Labelled input/output cases, including relevant boundaries                            |
| `starter`        | File map including `main.c`; scaffolding without the answer                           |
| `base`           | For gold, the original core or optional challenge in the same chapter; otherwise null |
| `reference`      | Relevant original source or explanation                                               |
| `minutes`        | Legacy authoring metadata; not displayed or used for progression                      |

Do not award gold for repeating the same task with a larger constant. Extend the original reasoning: handle a boundary, add an operation, generalise an algorithm or revise a representation. Optional tasks must remain optional for core progress.

Avoid arithmetic worksheets made only of isolated `a + b` operations. Prefer unit conversion, duration formatting, fare calculation, reports, validation, state changes and small useful programs. Keep the story short enough that it does not obscure the C objective.

## Test design

Use the declared valid domain. Include a typical case, important edges and at least one case that distinguishes the intended behaviour from a plausible mistake. Examples include zero and one, first/last element, empty/full collection, midnight rollover, missing match, negative values when allowed, and repeated values.

`matchesOutput` accepts CRLF or LF and one optional trailing newline. By default, it preserves all other whitespace and case. A test may opt into `"comparison": "line-padding"` when spaces or tabs at the beginning and end of each line are not part of the learning objective (for example, `tiny-banner`). This still preserves internal spaces, line count, and case. A test may instead opt into `"comparison": "line-fields"` when whitespace separates fields on each line (for example, both terminal receipt exercises). This ignores line-edge padding and treats runs of spaces or tabs as one separator; it still preserves line count, field boundaries, field text, and case. Document optional padding or separators in both languages. If other whitespace or approximate numeric comparison is required, add a named comparator with independent tests instead of silently relaxing every exercise.

Never expect a raw pointer address, an unseeded random result, undefined behaviour, implementation-dependent evaluation order or unbounded integer arithmetic. Use deterministic custom pseudo-random sequences for portable expected output; `rand()` algorithms differ across C libraries. Define overflow and rounding assumptions.

Behavioural tests cannot establish that a learner used pointers, a loop, recursion, dynamic allocation, a queue or a particular complexity. State such goals explicitly and review source. Do not add brittle regex checks pretending to prove semantic properties.

## Review checklist

1. Can a beginner describe what they receive, produce and change without guessing?
2. Does every required concept appear in the lesson or an identified prerequisite?
3. Does the starter compile or intentionally contain a clearly labelled repair task?
4. Do all declared test cases match the specification and the reference solution?
5. Does the task have a distinct purpose within its chapter's progression?
6. Are bounds safe and all allocations/return values addressed where relevant?
7. Does the gold extension build on its original task rather than replace it?
8. Are hints helpful without dumping a complete solution?
9. Is source attribution accurate and compatible with republication?
10. Has the teacher reviewed wording, prerequisites and expected student explanation?

Run `npm test`, `npm run test:curriculum`, `npm run test:runtime`, and `npm run build`. GCC checks the whole reference corpus; the WASM verifier uses the same compiler engine as the site. Native success alone is insufficient for browser compatibility.

## Growth target

For the full classroom edition, grow each major chapter toward a balanced set of prediction, tracing, completion, repair, independent construction and transfer tasks. Prioritise conditionals and loops, where beginners commonly lose confidence. Aim for roughly 8–12 carefully reviewed tasks per major chapter before adding large advanced topic counts. This is a curriculum target, not an implemented count or a time estimate.

Future material includes searching/sorting, linked lists, robust strings, ownership, queues/stacks, testing, debugging, file formats and larger modular projects. Native-only extensions should clearly tell students when to move into their desktop IDE.

## Progressive hints

Add each exercise ID to `src/data/hints/<chapter-id>.json`. The workspace loads just that chapter on demand. Give every exercise, including gold and finales, three hints in both languages. Begin with a concrete subtask and the operation it needs. In the second hint, provide a small C example with a question or experiment. The last hint should help the learner diagnose a tricky case. The workspace appends the interactive example to that final step.

The second string starts with a single fenced C block. For example, ``"```c\nprintf(\"Practice!\\n\");\n```\nWhich part appears on screen?"``. Keep the same C in both languages and localize the explanation. Use illustrative inputs or partial operations. Students should still have to complete the algorithm. The renderer treats the fragment as text, highlights it locally, and never executes it or inserts it into the editor.

Check that the advice matches the actual comparator. The test suite rejects a missing translation or a duplicated sequence. There is no default hint fallback.
