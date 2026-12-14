# Choosing an error detector for the CODEX C companion

## Recommendation

Use the C17 compiler that already grades CODEX C for live syntax and type diagnostics. Keep the existing syntax-tree rules for a small set of beginner logic mistakes. When a program compiles and a published case fails, show the first observable mismatch. The optional language model can help a student explore that evidence in conversation.

Previously, the idle reviewer saw the active file’s syntax tree and a short list of authored patterns. Clang’s diagnostics arrived only after Run or Check solution. The browser model selected coaching topics from a closed vocabulary. A syntactically valid reference to an undeclared name could therefore receive a generic tracing hint before a run. Using the compiler resolves names, declarations, types and macros in the same environment students will use for their submissions. [Clang stages and syntax-only mode](https://clang.llvm.org/docs/CommandGuide/clang.html) · [Clang 8 diagnostics](https://releases.llvm.org/8.0.1/tools/clang/docs/UsersManual.html)

## What the alternatives cover

| Technology | Classroom example | Fit for this site |
| --- | --- | --- |
| CodeMirror’s existing Lezer parser and authored rules | A counter moves away from its loop bound, or two integer literals are divided before assignment to a double. | Immediate local clues, including while a student is still typing. The grammar gives structure. Each teaching rule supplies its own interpretation. [Lezer system guide](https://lezer.codemirror.net/docs/guide/) |
| Clang’s WebAssembly front end | An undeclared variable, a format argument of the wrong type or a read before initialization. | The browser already serves this compiler and its headers. The review uses the same WASI target, C17 flags, include paths and warnings as Run. [Clang command guide](https://clang.llvm.org/docs/CommandGuide/clang.html) |
| Published input/output cases | A rectangle-area function adds its dimensions. The C program is well formed, and a 3-by-4 test distinguishes 7 from 12. | The grader already executes the cases. The tutor shows the first differing output line under the exercise’s whitespace rules, or the exit status. A passing example covers only its input. |
| Clang Static Analyzer | A branch makes a later divisor zero. The analyzer can reason about possible paths through a function. | A probe of the shipped binary using the core division checker returned “action RunAnalysis not compiled in”. Trying this would require a new toolchain build and measurements of payload, latency and false positives. [Clang Static Analyzer](https://clang.llvm.org/docs/ClangStaticAnalyzer.html) |
| clangd with clang-tidy | Persistent semantic diagnostics, indexing and additional bug-pattern checks across a larger project. | A candidate for a desktop IDE. On this static site it would require a browser-compatible language server or a remote service, together with a matching compile command and sysroot. [clangd features](https://clangd.llvm.org/features) · [Compile commands](https://clangd.llvm.org/design/compile-commands) |
| On-device Prompt API or hosted LLM | A student asks why changing an index affects the last loop iteration. | Keep model-assisted conversation optional. Device support and model downloads affect classroom availability. A hosted model would add a service and send student code off the device. Concrete compiler and test evidence takes priority on review. [Chrome Prompt API](https://developer.chrome.com/docs/ai/prompt-api) |

## What was measured

The reproducible benchmark checks for a finding on the target line. The examples are deliberately selected and small. These counts describe the fixture set.

| Evidence | Result |
| --- | --- |
| Eleven buggy single-file drafts | The existing rules found 5 at the intended line. Clang plus the rules found all 11. The six additional cases were an undeclared name, wrong format type, uninitialized read, wrong argument count, nonexistent struct member and missing return path. |
| Nine corresponding correct programs | No companion findings. A separate spare-variable control keeps the normal editor warning without attracting the robot. |
| A valid but incorrect area formula | Both static approaches stayed silent. A failing behavioral example supplies the counterexample. |
| Header that depends on a macro from its includer | The valid header passed. Replacing the macro with an unknown name produced a finding in the header at its actual line. |
| The 190 reference programs on the audited main branch | Four produced an unused-local warning. All 190 ran without a proactive companion prompt. The warnings remain available in the editor. |

For a local cost sample, 202 C translation units were checked with the pinned WebAssembly build in Node on one development host. The first file took about 0.6 seconds with local assets. Subsequent files had a median of 31 ms and a 95th percentile of 50 ms. Browser download time, low-end phones and larger user projects require separate measurement. The current compressed compiler and headers total 12,411,170 bytes on first transfer. The linker contributes zero bytes to a review.

## How to reproduce

From a checkout with the dependencies and pinned runtime installed, run the focused benchmark and the optional reference-corpus scan.

~~~sh
node --experimental-strip-types scripts/verify-review.ts --references
~~~

The normal runtime suite also runs the focused benchmark. The companion unit tests check file filtering, UTF-8 columns and failing-output explanations. In a new browser profile, open the companion in the playground. Type a return statement naming an undeclared variable. Enable Clang checks, fix the name, then reload the mounted workspace and try another edit with the network disconnected. In an exercise, submit a program that prints the wrong value and use **Review file** to read the counterexample.

The analyzer probe used this single function and these front-end arguments. It can be repeated if the compiler binary changes.

~~~c
int scale(int n) { if (n == 0) return 12 / n; return 12; }
~~~

~~~text
clang -cc1 -triple wasm32-unknown-wasi -std=c17 -Wall -Wextra -analyze -analyzer-checker=core.DivideZero -analyzer-output=text /sample.c
~~~
