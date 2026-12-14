import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

/** Testes unitários das regras puras (P-09, D-35). Interface e permissões: Playwright em tests/e2e. */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
  test: {
    include: ["tests/unit/**/*.test.ts"],
    environment: "node",
  },
});
