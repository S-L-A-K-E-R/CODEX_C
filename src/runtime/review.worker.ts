import { CEngine } from "./core.ts";
import { COMPILER_ASSET_BYTES, loadCachedCompilerAsset } from "./assets.ts";
import type { ReviewRequest, ReviewReply } from "./reviewClient.ts";

class CacheMiss extends Error {}
let engine: CEngine | undefined;
self.onmessage = async ({ data }: MessageEvent<ReviewRequest>) => {
  const { assetBase, download } = data;
  let reply: ReviewReply;
  try {
    engine ??= new CEngine((name) =>
      loadCachedCompilerAsset(
        new URL(name, assetBase).href,
        COMPILER_ASSET_BYTES[name as keyof typeof COMPILER_ASSET_BYTES],
        () => {},
        () => {
          if (!download) throw new CacheMiss();
        },
      ),
    );
    const diagnostics = await engine.diagnose(data.files, data.filename);
    reply = { status: "ready", diagnostics };
  } catch (error) {
    // A later explicit request may download missing assets or retry a failure.
    engine = undefined;
    reply = { status: error instanceof CacheMiss ? "uncached" : "unavailable" };
  }
  self.postMessage(reply);
};
