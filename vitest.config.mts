import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// "--mode integration" liga o teste contra o Redmine local sem depender da sintaxe do shell.
export default defineConfig(({ mode }) => ({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" lança erro fora do bundle de servidor do Next; nos testes é um módulo vazio.
      "server-only": fileURLToPath(new URL("./src/test/empty-module.ts", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    env: mode === "integration" ? { REDMINE_INTEGRATION: "1" } : {},
  },
}));
