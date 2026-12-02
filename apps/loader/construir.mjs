// Empacota o loader num IIFE minificado (dist/loader.js) e confere o orçamento: ≤ 15 KB gzip do
// script servido, já com uma config de Loja embutida (AGENTS.md, RNF do loader). Rodado no CI.
// Adaptado de toneorg/widget@542cd9e:loader/build.mjs.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";
import { build } from "esbuild";

const raiz = dirname(fileURLToPath(import.meta.url));

/** Orçamento do script na página da Loja, comprimido. */
export const ORCAMENTO_GZIP = 15 * 1024;

/** O bundle minificado (sem a config). */
export async function construirLoader() {
  const r = await build({
    entryPoints: [resolve(raiz, "src/index.ts")],
    bundle: true,
    format: "iife",
    target: "es2019",
    minify: true,
    legalComments: "none",
    write: false,
    logLevel: "warning",
  });
  return r.outputFiles[0].text.trim();
}

/** Uma config realista (tema com textos), para medir o arquivo como ele sai da API. */
export const CONFIG_DE_EXEMPLO = {
  api: "https://tone-api.fly.dev",
  widget: "https://widget.heytone.app",
  loja: "marca-exemplo",
  loja_id: "00000000-0000-4000-8000-000000000000",
  plataforma: "shopify",
  controle_pct: 15,
  tema: {
    cor_primaria: "#292420",
    cor_texto_primaria: "#ffffff",
    fonte: "Host Grotesk, sans-serif",
    raio_px: 8,
    textos: { botao: "Descubra seu tom" },
  },
  seletores: { botao: "form[action*='/cart/add']", posicao: "depois" },
  erros: {
    dsn: "https://0123456789abcdef0123456789abcdef@o0.ingest.us.sentry.io/0",
    amostra: 0.1,
    versao: "0123456789abcdef0123456789abcdef01234567",
    ambiente: "production",
  },
};

export async function medir(bundle) {
  const { montarScript } = await import(pathToFileURL(resolve(raiz, "src/servir.ts")).href);
  const script = montarScript(bundle, CONFIG_DE_EXEMPLO);
  return { bytes: Buffer.byteLength(script), gzip: gzipSync(script).length };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const bundle = await construirLoader();
  mkdirSync(resolve(raiz, "dist"), { recursive: true });
  writeFileSync(resolve(raiz, "dist/loader.js"), `${bundle}\n`);
  const { bytes, gzip } = await medir(bundle);
  console.log(`loader: ${bytes} bytes, ${gzip} bytes gzip (orçamento ${ORCAMENTO_GZIP})`);
  if (gzip > ORCAMENTO_GZIP) {
    console.error("O loader passou do orçamento de 15 KB gzip.");
    process.exit(1);
  }
}
