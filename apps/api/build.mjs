// Empacota a API num diretório só (dist/), que é tudo o que a imagem do Fly leva: o bundle com as
// dependências e os pacotes do workspace, as migrations (para o release_command) e a CA do Supabase.
// Adaptado de toneorg/extension@3169641:apps/server/build.mjs.
import { cpSync, rmSync } from "node:fs";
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
cpSync("../../supabase/migrations", "dist/migrations", { recursive: true });
cpSync("certs", "dist/certs", { recursive: true });
console.log("api empacotada em dist/");
