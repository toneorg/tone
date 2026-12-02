import { defineProject } from "vitest/config";

// Só os testes de unidade; os de navegador (e2e/) rodam no Playwright.
export default defineProject({
  test: {
    name: "widget",
    include: ["test/**/*.test.ts"],
  },
});
