import { readFileSync, writeFileSync } from "node:fs";
import { analyzeSource, type SourceMetrics } from "../src/analysis/metrics.ts";

// Use the same verified fixtures as the GCC and Clang/WASI suites. Only
// numeric measurements are shipped. Do not copy fixture code into the app.
const packs: Record<string, string[]> = {
  reference: ["solutions"],
  map: ["chapter-finales-solutions", "map-extras-solutions"],
};
for (let i = 1; i <= 5; i++)
  packs["expansion-" + i] = ["expansion-" + i + "-solutions"];
const seen = new Set<string>();
for (const [target, names] of Object.entries(packs)) {
  const result: Record<string, SourceMetrics> = {};
  for (const name of names) {
    const fixtures: Record<string, Record<string, string>> = JSON.parse(
      readFileSync("tests/fixtures/" + name + ".json", "utf8"),
    );
    for (const [id, files] of Object.entries(fixtures)) {
      if (seen.has(id)) throw new Error("Duplicate reference " + id);
      seen.add(id);
      result[id] = analyzeSource(files);
    }
  }
  writeFileSync(
    "src/data/" + target + "-metrics.json",
    JSON.stringify(result, null, 2) + "\n",
  );
}
console.log("Generated metrics for", seen.size, "verified solutions.");
