// Soma o gzip do que o navegador baixa ao abrir o Widget (HTML + JS + CSS de `dist/`) e falha acima
// do orçamento. O Widget só carrega ao abrir (RNF-01), mas tem de abrir em ≤ 1 s em 4G (RNF-02).
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const ORCAMENTO_KB = 25;
const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");

const arquivos = ["index.html", ...readdirSync(join(dist, "assets")).map((a) => join("assets", a))];
let total = 0;
for (const a of arquivos) {
  const gz = gzipSync(readFileSync(join(dist, a)), { level: 9 }).length;
  total += gz;
  console.log(`${a.padEnd(36)} ${(gz / 1024).toFixed(2)} KB gzip`);
}
console.log(`total${" ".repeat(32)}${(total / 1024).toFixed(2)} KB gzip (orçamento ${ORCAMENTO_KB} KB)`);
if (total > ORCAMENTO_KB * 1024) {
  console.error("O Widget passou do orçamento de tamanho.");
  process.exit(1);
}
