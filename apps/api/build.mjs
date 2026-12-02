// Empacota a API num diretório só (dist/), que é tudo o que a imagem do Fly leva: o bundle com as
// dependências e os pacotes do workspace, o loader servido em `/l/{loja}.js`, as migrations (para o
// release_command), a CA do Supabase e o build do Widget servido em `/w/` (o `build` do package.json
// gera `apps/widget/dist` antes).
// Adaptado de toneorg/extension@3169641:apps/server/build.mjs.
import { cpSync, existsSync, rmSync, writeFileSync } from "node:fs";
import { construirLoader } from "@tone/loader/construir";
import { build } from "esbuild";

rmSync("dist", { recursive: true, force: true });
await build({
  entryPoints: { main: "src/main.ts", migrar: "src/migrar.ts" },
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  outdir: "dist",
  packages: "bundle",
  sourcemap: true,
  logLevel: "warning",
  // Dependências CommonJS (as do Sentry) chamam `require` dentro do bundle ESM.
  banner: {
    js: "import { createRequire as __criarRequire } from 'node:module'; const require = __criarRequire(import.meta.url);",
  },
});
writeFileSync("dist/loader.js", `${await construirLoader()}\n`);
cpSync("../../supabase/migrations", "dist/migrations", { recursive: true });
cpSync("certs", "dist/certs", { recursive: true });
if (!existsSync("../widget/dist/index.html")) throw new Error("Widget sem build: pnpm --filter @tone/widget build");
cpSync("../widget/dist", "dist/widget", { recursive: true });
console.log("api empacotada em dist/");
