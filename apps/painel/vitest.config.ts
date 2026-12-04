import { fileURLToPath } from "node:url";
import { defineProject } from "vitest/config";

export default defineProject({
  // O tsconfig deixa o JSX para o Next (`preserve`); nos testes, quem transforma é o Vite.
  oxc: { jsx: { runtime: "automatic" } },
  // O mesmo `@/` do tsconfig, para os testes renderizarem telas que usam os componentes.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { name: "painel", include: ["test/**/*.test.ts"] },
});
