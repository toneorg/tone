import { defineConfig } from "vitest/config";

// Cada pacote e app com testes entra aqui como projeto (packages/*, apps/*).
export default defineConfig({
  test: {
    projects: ["packages/*", "apps/*"],
    passWithNoTests: true,
  },
});
