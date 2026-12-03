import { defineProject } from "vitest/config";

export default defineProject({
  // O tsconfig deixa o JSX para o Next (`preserve`); nos testes, quem transforma é o Vite.
  oxc: { jsx: { runtime: "automatic" } },
  test: { name: "painel", include: ["test/**/*.test.ts"] },
});
