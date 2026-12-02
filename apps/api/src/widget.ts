// O build do Widget (`apps/widget/dist`: `index.html` + `assets/` com hash no nome) que a API serve
// em `/w/` (issue #19), lido para a memória uma vez na partida: são três arquivos, uns 40 KB. Em
// produção o build da API (build.mjs) põe `widget/` ao lado de `main.js`; em desenvolvimento,
// `apps/widget/dist` (`pnpm --filter @tone/widget build`).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type ArquivoDoWidget = { corpo: Uint8Array<ArrayBuffer>; tipo: string };

export type ArquivosDoWidget = {
  /** `index.html` como texto: a API põe a config da página nele a cada resposta. */
  indice: string;
  /** `assets/{nome}` → conteúdo, só o que o build gerou (nada de caminho vindo da URL no disco). */
  assets: Map<string, ArquivoDoWidget>;
};

const TIPOS: Record<string, string> = {
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
};

export function pastasDoWidget(pasta: string | undefined, base: string = import.meta.url): string[] {
  const vizinhas = ["./widget", "../../widget/dist"].map((r) => fileURLToPath(new URL(r, base)));
  return pasta ? [pasta] : vizinhas;
}

/** O build do Widget, ou `null` quando nenhuma das pastas tem `index.html`. */
export function lerWidget(pastas: string[]): ArquivosDoWidget | null {
  const pasta = pastas.find((p) => existsSync(join(p, "index.html")));
  if (!pasta) return null;
  const assets = new Map<string, ArquivoDoWidget>();
  const dirAssets = join(pasta, "assets");
  for (const nome of existsSync(dirAssets) ? readdirSync(dirAssets) : []) {
    const tipo = TIPOS[extname(nome)];
    if (tipo) assets.set(nome, { corpo: new Uint8Array(readFileSync(join(dirAssets, nome))), tipo });
  }
  return { indice: readFileSync(join(pasta, "index.html"), "utf8"), assets };
}
