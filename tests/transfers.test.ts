import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { gzipSync } from "fflate";
import { loadCachedCompilerAsset } from "../src/runtime/assets.ts";

const url = "https://example.test/learn/runtime/sample.wasm";
const moduleBytes = Uint8Array.from({ length: 256 }, (_, i) => i % 16);
const packed = gzipSync(moduleBytes);
const entry = {
  size: packed.length,
  gzip: true,
  sha256: createHash("sha256").update(moduleBytes).digest("hex"),
};

test("compressed transfer reports packed bytes and accepts a host-decoded module", async (t) => {
  for (const body of [packed, moduleBytes]) {
    const progress: number[][] = [];
    const request = t.mock.method(globalThis, "fetch", async (path: string) => {
      assert.equal(path, url + ".gz");
      return new Response(body as BodyInit);
    });
    const data = await loadCachedCompilerAsset(
      url,
      moduleBytes.length,
      (...pair) => progress.push(pair),
      () => {},
      entry,
    );
    assert.deepEqual(data, moduleBytes);
    assert.deepEqual(progress.at(-1), [body.length, body.length]);
    request.mock.restore();
  }
});

test("old static deployments fall back once and same-size corruption fails verification", async (t) => {
  const paths: string[] = [];
  t.mock.method(globalThis, "fetch", async (path: string) => {
    paths.push(path);
    if (path.endsWith(".gz")) return new Response(null, { status: 404 });
    return new Response(moduleBytes);
  });
  const load = () =>
    loadCachedCompilerAsset(
      url,
      moduleBytes.length,
      () => {},
      () => {},
      entry,
    );
  assert.deepEqual(await load(), moduleBytes);
  assert.deepEqual(paths, [url + ".gz", url]);
  t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(new Uint8Array(moduleBytes.length)),
  );
  await assert.rejects(load(), /invalid/);
});

test("a truncated response never gets committed and quota denial still permits a run", async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "caches");
  let writes = 0;
  try {
    Object.defineProperty(globalThis, "caches", {
      configurable: true,
      value: {
        open: async () => ({
          match: async () => undefined,
          put: async () => {
            writes++;
            throw new Error("quota");
          },
        }),
      },
    });
    let truncate = true;
    t.mock.method(
      globalThis,
      "fetch",
      async () => new Response(packed.slice(0, truncate ? -1 : undefined)),
    );
    const load = () =>
      loadCachedCompilerAsset(
        url,
        moduleBytes.length,
        () => {},
        () => {},
        entry,
      );
    await assert.rejects(load(), /Incomplete/);
    assert.equal(writes, 0);
    truncate = false;
    assert.deepEqual(await load(), moduleBytes);
    assert.equal(writes, 1);
  } finally {
    if (original) Object.defineProperty(globalThis, "caches", original);
    else Reflect.deleteProperty(globalThis, "caches");
  }
});
