// O bundle do loader que `/l/{loja}.js` serve, lido uma vez na partida. Em produção o build da API
// (build.mjs) põe `loader.js` ao lado de `main.js`; em desenvolvimento, `apps/loader/dist/loader.js`
// (`pnpm --filter @tone/loader build`, que o `dev` da API já roda).
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export function caminhosDoLoader(arquivo: string | undefined, base: string = import.meta.url): string[] {
  const vizinhos = ["./loader.js", "../../loader/dist/loader.js"].map((r) => fileURLToPath(new URL(r, base)));
  return arquivo ? [arquivo] : vizinhos;
}

/** O código do loader, ou `null` quando nenhum dos caminhos existe. */
export function lerLoader(caminhos: string[]): string | null {
  const achado = caminhos.find((c) => existsSync(c));
  return achado ? readFileSync(achado, "utf8").trim() : null;
}
