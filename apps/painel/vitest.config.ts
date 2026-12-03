import { defineProject } from "vitest/config";

export default defineProject({
  test: { name: "painel", include: ["test/**/*.test.ts"] },
});
