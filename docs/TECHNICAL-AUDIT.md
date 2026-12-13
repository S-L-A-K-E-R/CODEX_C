# CODEX C technical audit • December 2026

Compared with main at 46aaf1e, using Node 24, the locked dependencies and production Vite output. Sizes below describe this performance change in isolation.

| Observation | Change and check |
| --- | --- |
| The path loaded lesson simulations and profile UI on every visit. | Split the labs and profile/settings by route. Initial JS fell from 710.53 kB to 655.47 kB across two chunks (197.16 to 181.08 kB gzip). Verify by opening the path in a fresh tab, then visit profile and a lesson. These are bundle sizes, not network timings. |
| The activity clock updates every 15 seconds. The terrain was rebuilt on each update and practice repeatedly scanned the catalogue. | Index tasks, variants and chapter slices once per language. Memoize static terrain only. Completion, lock and language changes still update labels and markers. Treat catalogue arrays as read-only. |
| Autosave parsed, validated and merged even identical disk data. | Compare with the last successful serialization. Keep the disk read and merge on foreign writes. Retain validation, capacity and recovery checks. Large saves still involve synchronous serialization. |
| Execution duration was measured and dropped, producing zero averages. | Pass the duration to the UI and check every runtime result. Historical zeros cannot be reconstructed. Browser timing resolution and hardware still matter. |
| The WASI suite covered 90 exercises. | Test all 190 reference programs and 671 cases on both GCC and Clang/WASI. Keep new packs in both verification scripts. |

The editor remains a large, separate on-demand bundle. The compiler assets total 52,495,428 bytes and only load on first execution. Keep the existing streamed progress and persistent cache. For a classroom rollout, measure a cold run, a repeat with a warm worker and a new tab on the school's network. Check storage restrictions separately. Browser quotas can still prevent reuse across reloads.
