import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const core = fileURLToPath(new URL("../cad-core/src", import.meta.url));

export default defineConfig({
  test: {
    environment: "happy-dom",
    include: ["test/**/*.test.ts", "test/**/*.test.tsx"],
  },
  assetsInclude: ["**/*.wasm"],
  resolve: {
    alias: [
      { find: /^@materialssystems\/cad-core$/, replacement: `${core}/index.ts` },
      { find: /^@materialssystems\/cad-core\/(.*)$/, replacement: `${core}/$1` },
    ],
  },
});
