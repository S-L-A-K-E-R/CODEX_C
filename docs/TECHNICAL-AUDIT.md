# CODEX C technical audit • December 2026

Compared with main at 46aaf1e, using Node 24, the locked dependencies and production Vite output. Sizes below describe this performance change in isolation.

| Observation | Change and check |
| --- | --- |
| The path loaded lesson simulations and profile UI on every visit. | Split the labs and profile/settings by route. Initial JS fell from 710.53 kB to 655.47 kB across two chunks (197.16 to 181.08 kB gzip). Verify by opening the path in a fresh tab, then visit profile and a lesson. These are bundle sizes, not network timings. |
| The activity clock updates every 15 seconds. The terrain was rebuilt on each update and practice repeatedly scanned the catalogue. | Index tasks, variants and chapter slices once per language. Memoize static terrain only. Completion, lock and language changes still update labels and markers. Treat catalogue arrays as read-only. |
| Autosave parsed, validated and merged even identical disk data. | Compare with the last successful serialization. Keep the disk read and merge on foreign writes. Retain validation, capacity and recovery checks. Large saves still involve synchronous serialization. |
| Execution duration was measured and dropped, producing zero averages. | Pass the duration to the UI and check every runtime result. Historical zeros cannot be reconstructed. Browser timing resolution and hardware still matter. |
| The WASI suite covered 90 exercises. | Test all 190 reference programs and 671 cases on both GCC and Clang/WASI. Keep new packs in both verification scripts. |

The editor remains a large, separate on-demand bundle.

## Compiler delivery follow-up

With Node 24, the three static files chosen by the worker total 19,180,957 bytes (10,620,308 for Clang, 6,769,787 for the linker and 1,790,862 for the sysroot). The original files total 52,495,428 bytes. The 63.5% saving compares file sizes before any additional HTTP compression. Actual latency depends on the network, host encoding and device.

Run `npm run runtime:fetch` before starting Vite. It verifies the pinned originals, creates both gzip modules, and generates the exact sizes and hashes in `public/runtime/transfers.json`. Vite embeds this manifest into the worker. The original filenames remain available to old tabs and the Node test suite. New workers still reuse the decoded entries at the original cache keys. HTTPS and localhost also verify their SHA-256 digests. A missing cache or insufficient quota leaves execution available.

To reproduce, serve the production build on localhost and inspect requests to `/runtime/` with an empty site cache. Open two workspaces and run a program in each. Browsers with Web Locks and available Cache Storage should fetch each file once. Switch exercise and run again within two minutes to reuse the compiled modules. Reload to test persistent reuse, then delete one entry and check that only that asset loads. Stopping a running program or leaving an active prompt still terminates its worker.
