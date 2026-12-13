import { defineConfig } from "vite";
import { existsSync, readFileSync } from "node:fs";
const transfers = new URL("./public/runtime/transfers.json", import.meta.url);

export default defineConfig({
  define: {
    __COMPILER_TRANSFERS__: existsSync(transfers)
      ? readFileSync(transfers, "utf8")
      : "{}",
  },
  base: "./",
  worker: { format: "es" },
  server: { host: "0.0.0.0", allowedHosts: true },
  build: { target: "es2022" },
});
