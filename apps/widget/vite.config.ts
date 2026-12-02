import { defineConfig } from "vite";

// O Widget é estático: `dist/` vai para a CDN da tone (#19), com hash no nome dos arquivos.
// O loader abre `{url do Widget}/?loja=&visitante=&linha=&cliente=` num iframe.
// A URL da API vem de `VITE_TONE_API` no build (padrão: a API de produção).
export default defineConfig({
  base: "./",
  oxc: { jsx: { runtime: "automatic", importSource: "preact" } },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    target: "es2020",
    cssCodeSplit: false,
    modulePreload: false,
  },
  server: { port: 5174 },
  preview: { port: 4174, strictPort: true },
});
