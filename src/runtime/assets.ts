import { gunzipSync } from "fflate";
// Pinned byte lengths of the three immutable Clang/WASI runtime assets.
// Match scripts/fetch-runtime.mjs; the website does not estimate download progress by time.
export const COMPILER_ASSET_BYTES = {
  "clang.wasm": 31_214_472,
  "wasm-ld.wasm": 19_490_094,
  "clang-fs.tar.gz": 1_790_862,
} as const;

export const COMPILER_TOTAL_BYTES = Object.values(COMPILER_ASSET_BYTES).reduce(
  (sum, size) => sum + size,
  0,
);

// The hash suffix identifies the pinned upstream runtime revision. A new runtime
// requires a new cache name, leaving earlier builds safely isolated.
const CACHE_NAME = "codex-c-compiler-af05728f02d90721";

interface Transfer {
  size: number;
  sha256: string;
  gzip?: boolean;
  tarSize?: number;
  tarHash?: string;
}
declare const __COMPILER_TRANSFERS__: Record<string, Transfer>;
export const transfers: Record<string, Transfer> =
  typeof __COMPILER_TRANSFERS__ === "undefined" ? {} : __COMPILER_TRANSFERS__;

// On HTTPS and localhost also reject same-size corruption, including legacy hits.
async function valid(data: Uint8Array, size: number, entry?: Transfer) {
  const tar = data.length === entry?.tarSize;
  if (!tar && data.length !== size) return false;
  if (!entry || !globalThis.crypto?.subtle) return true;
  const digest = await crypto.subtle.digest(
    "SHA-256",
    data as Uint8Array<ArrayBuffer>,
  );
  return (
    Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("") === (tar ? entry.tarHash : entry.sha256)
  );
}

type Progress = (loaded: number, total: number) => void;

async function download(
  url: string,
  size: number,
  entry: Transfer | undefined,
  report: Progress,
) {
  let packed = entry?.gzip;
  let response = await fetch(packed ? url + ".gz" : url);
  // A stale deployment may still only serve the original files.
  if (packed && response.status === 404) {
    packed = false;
    response = await fetch(url);
  }
  if (!response.ok)
    throw new Error(
      `Could not load ${url.split("/").at(-1)}. Check your connection, then try again.`,
    );

  // Fetch may already have removed Content-Encoding. The decoded size is
  // bounded even if a server omits Content-Length or mislabels the response.
  const limit = entry?.tarSize ?? size;
  let total = packed ? entry!.size : size;
  report(0, total);
  const buffer = new Uint8Array(limit);
  let length = 0;
  const append = (part: Uint8Array) => {
    if (length + part.length > limit)
      throw new Error("Compiler asset exceeds its expected size.");
    buffer.set(part, length);
    length += part.length;
    if (length >= 2 && (buffer[0] !== 31 || buffer[1] !== 139)) total = limit;
    report(length, total);
  };
  if (response.body) {
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        append(value);
      }
    } catch (error) {
      await reader.cancel().catch(() => {});
      throw error;
    }
  } else append(new Uint8Array(await response.arrayBuffer()));

  let data: Uint8Array = buffer.subarray(0, length);
  if (packed && buffer[0] === 31 && buffer[1] === 139) {
    if (length !== entry!.size)
      throw new Error("Incomplete compiler download. Try again.");
    data = gunzipSync(data, { out: new Uint8Array(size) });
  }
  if (!(await valid(data, size, entry)))
    throw new Error(
      "The compiler download was incomplete or invalid. Try again.",
    );
  return data;
}

/** Share one cold fetch across tabs, checking storage again inside the lock. */
export async function loadCachedCompilerAsset(
  url: string,
  expectedBytes: number,
  onProgress: Progress,
  onNetwork: () => void,
  entry = transfers[url.split("/").at(-1)!],
): Promise<Uint8Array> {
  const load = async () => {
    let cache: Cache | undefined;
    try {
      if (typeof caches !== "undefined") {
        cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(url);
        if (cached) {
          const data = new Uint8Array(await cached.arrayBuffer());
          if (await valid(data, expectedBytes, entry)) {
            // Exclude cache hits from both sides of the network progress bar.
            onProgress(0, 0);
            return data;
          }
          await cache.delete(url);
        }
      }
    } catch {
      cache = undefined;
    }
    onNetwork();
    const data = await download(url, expectedBytes, entry, onProgress);
    try {
      // Preserve the original URL and decoded representation for older workers.
      await cache?.put(url, new Response(data as BodyInit));
    } catch {
      /* Private browsing and full quotas still allow execution. */
    }
    return data;
  };
  let entered = false;
  try {
    if (globalThis.navigator?.locks) {
      return await navigator.locks.request(CACHE_NAME + ":" + url, () => {
        entered = true;
        return load();
      });
    }
  } catch (error) {
    // Some contexts deny locks. Never retry a failed download here.
    if (entered) throw error;
  }
  return load();
}
