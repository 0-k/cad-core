import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@materialssystems/cad-core/headless": fileURLToPath(
        new URL("../cad-core/src/headless.ts", import.meta.url),
      ),
    },
  },
});
