import { defineProject } from "vitest/config";

export default defineProject({
  test: {
    name: "loader",
    include: ["test/**/*.test.ts"],
    environment: "happy-dom",
    environmentOptions: {
      happyDOM: {
        url: "https://loja.test/products/base-matte",
        // O iframe do Widget não carrega nada nos testes: as mensagens dele são simuladas.
        settings: { disableIframePageLoading: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true },
      },
    },
  },
});
