import { CEngine } from "./core.ts";
import { COMPILER_ASSET_BYTES, loadCachedCompilerAsset } from "./assets.ts";
import type { RunRequest } from "./types.ts";

let engine: CEngine | undefined;
let answer: ((value: string | null) => void) | undefined;
self.onmessage = async (
  event: MessageEvent<RunRequest | { line: string | null }>,
) => {
  const request = event.data;
  if ("line" in request) {
    answer?.(request.line);
    answer = undefined;
    return;
  }
  try {
    const { assetBase } = request;
    engine ??= new CEngine((name, onProgress) => {
      const size =
        COMPILER_ASSET_BYTES[name as keyof typeof COMPILER_ASSET_BYTES];
      if (!size) throw new Error(`Unknown compiler asset: ${name}`);
      return loadCachedCompilerAsset(
        new URL(name, assetBase).href,
        size,
        (loaded, total) => onProgress?.(loaded, total),
        () =>
          self.postMessage({
            phase: "Loading C compiler · downloading required files",
          }),
      );
    });
    const result = await engine.run(
      request,
      (phase) => self.postMessage({ phase }),
      (download) => self.postMessage({ download }),
      request.interactive
        ? {
            read: (output, replay) =>
              new Promise((resolve) => {
                answer = resolve;
                self.postMessage({ waiting: true, output, replay });
              }),
            write: (output) => self.postMessage({ output }),
          }
        : undefined,
    );
    self.postMessage({ done: true, ...result });
  } catch (error) {
    self.postMessage({
      done: true,
      results: [],
      diagnostics: "",
      error:
        error instanceof Error
          ? error.message
          : "The C runtime stopped unexpectedly.",
    });
  }
};
