# Local companion preview

Select the floating robot in the editor for an immediate local suggestion. On a starter, it offers the first chapter hint. On a failed run it can point at the first compiler error in the active file or help trace a failed case. A mint line suggests a starting point, amber marks a possible logic issue and coral locates an error reported by Clang. Labels and line numbers accompany the colours. Editing, changing file or running again clears the mark. The editor keeps its selection and undo history.

Drag the robot anywhere in the browser viewport with a mouse or touch, or focus it and use the arrow keys. Manual moves pin it across pages and resizes. Home or **Resume roaming** restores automatic movement. The robot spins out and pops back in at the lower right, lower left and upper right. It pauses for interaction, open tips, program runs, dialogs and hidden tabs. Reduced motion stops travel and idle animation. Only a pinned relative position is saved locally. Outside a workspace the robot links to the current chapter, example or playground without reading a draft. Escape closes a suggestion. The eye button parks the robot until you reopen the companion in the activity bar or change exercise.

Choose **Ask me** or open the robot in the activity bar. Review file checks the active C file on demand. Try a four-element array with an inclusive loop ending at index four. Ask about the last iteration, then request the next hint. The normal hint panel shares this counter. The companion cannot run, edit, submit or award credit.

## Live checks

After a 1.1-second editing pause, the companion reviews the current source or header. The syntax-tree checks work on a fresh visit. If Clang and its headers are already cached, an additional syntax-only compiler pass starts automatically. On a new device, **Enable Clang checks** in the companion downloads about 12 MB. Run or Check solution also populates the compiler cache. After the workspace is loaded, cached Clang checks work offline wherever the browser permits storage.

The editor shows Clang’s messages at the reported locations. The companion combines actionable compiler findings with its guided questions. It leaves spare-variable warnings in the editor. The compiler worker checks headers through the workspace’s C sources so the includer supplies the appropriate macros and types. Edits to any file invalidate the previous snapshot. An unreferenced header still receives local syntax-tree checks. Hidden tabs pause scheduling, and starting a run or parking the companion releases the review worker.

After a failed example, **Review file** can show its input, the expected line and the line the student produced, or a nonzero exit code. This uses the same output comparison policy as grading. A background check does not execute the program, award XP or spend a hint. [Technology comparison and benchmark](COMPANION-AUDIT.md)

Try declaring a pointer to a local integer and assigning the literal 4 to the pointer. The guide asks which value changed and what address would be dereferenced. Writing 4 through the pointer or assigning a null pointer constant should clear the alert.

## Roles

- The coordinator routes requests to review, a concept question or the next exercise hint. It discards stale evidence after edits and keeps up to six turns in component memory. Changing source, switching panels or leaving clears the conversation.
- The reviewer walks C syntax nodes using the existing C/C++ parser. It looks for suspicious conditions, empty loops, literal integer division assigned to floating-point variables and potential array boundary mistakes. It also checks simple pointer assignments, scalar scanf destinations, discarded comparisons, zero divisors, contradictory equalities, loop direction and some unfinished statements. It can use the first failed case and shows at most six findings. These local patterns cannot establish that an algorithm is correct. A suggestion can be wrong, especially with shadowed names, deliberate assignments, complex macros or custom loop bounds.
- The tutor asks a guided question or offers one of the authored hints. The preview has a bounded vocabulary. It cannot provide arbitrary explanations. Extend coach.ts with bilingual questions and test new patterns in companion.test.ts.

## Optional model

A compatible browser may expose the [Prompt API](https://developer.chrome.com/docs/ai/prompt-api). The checkbox is off by default. An explicit review or question after opt-in can trigger a large browser-managed download. The three roles share one on-device model to limit resource usage. Availability depends on device, browser, language and storage. Unsupported devices, inference failures and invalid model output fall back to local rules.

The model receives the exercise brief, question, previous topic, up to 6,000 characters from the current file, finding labels, compiler messages and a short excerpt from the first failed published case. No reference solution or private test data is supplied. Its structured output is checked against allowed decisions. Arbitrary generated text is never rendered. Each turn destroys its session. Cancel or edit to abort. There is no app network endpoint, key or stored conversation.

## Verification

Run the unit tests and open the preview with AI disabled. Verify that strings and comments do not trigger the syntax checks, that the first hint is shared and that editing clears the review. With an installed model, enable AI and ask about a boundary. Check the on-device label, cancel a turn and test offline after the model is installed. Always compare recommendations with the actual tests.
