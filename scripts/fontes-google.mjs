#!/usr/bin/env node
// Gera `packages/contracts/src/fontes-google.ts`: o catálogo do Google Fonts que a Aparência aceita
// (família, categoria e pesos sem itálico), lido do metadado público de fonts.google.com.
//
//   pnpm fontes:google
//
// Entram só as famílias com o subconjunto `latin` (o português precisa dele) e com nome dentro de
// `FONTE_GOOGLE` (`packages/contracts/src/tema.ts`). Rodar de novo atualiza a lista; o diff mostra
// as famílias novas e as que saíram.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const RAIZ = join(import.meta.dirname, "..");
const DESTINO = join(RAIZ, "packages", "contracts", "src", "fontes-google.ts");
// Igual a FONTE_GOOGLE em packages/contracts/src/tema.ts.
const NOME = /^[A-Za-z0-9 ]{1,60}$/;
const CATEGORIAS = {
  "Sans Serif": "sans-serif",
  Serif: "serif",
  Display: "display",
  Handwriting: "handwriting",
  Monospace: "monospace",
};

const r = await fetch("https://fonts.google.com/metadata/fonts");
if (!r.ok) throw new Error(`fonts.google.com: HTTP ${r.status}`);
let texto = await r.text();
if (texto.startsWith(")]}'")) texto = texto.slice(4);
const { familyMetadataList } = JSON.parse(texto);

const fora = [];
const fontes = [];
for (const f of familyMetadataList) {
  const pesos = Object.keys(f.fonts ?? {})
    .filter((p) => /^\d+$/.test(p))
    .map(Number)
    .sort((a, b) => a - b);
  const categoria = CATEGORIAS[f.category];
  if (!f.subsets?.includes("latin") || !NOME.test(f.family) || !categoria || pesos.length === 0) {
    fora.push(f.family);
    continue;
  }
  fontes.push([f.family, categoria, pesos.join(",")]);
}
fontes.sort((a, b) => a[0].localeCompare(b[0], "en"));

const linhas = fontes.map((f) => `  ${JSON.stringify(f)},`).join("\n");
writeFileSync(
  DESTINO,
  `// Gerado por scripts/fontes-google.mjs (\`pnpm fontes:google\`) a partir de fonts.google.com/metadata/fonts.
// Não editar à mão. ${fontes.length} famílias com o subconjunto latin.
//
// Fica fora do índice de \`@tone/contracts\` (subcaminho \`@tone/contracts/fontes-google\`): o loader e o
// Widget não carregam a lista, só a API (validação e proxy) e o painel (escolha da fonte).

/** Categoria da família no Google Fonts, já como a família genérica de CSS que serve de reserva. */
export type CategoriaDaFonte = "sans-serif" | "serif" | "display" | "handwriting" | "monospace";

/** [família, categoria, pesos sem itálico separados por vírgula]. */
export type FonteGoogle = readonly [familia: string, categoria: CategoriaDaFonte, pesos: string];

export const FONTES_GOOGLE: readonly FonteGoogle[] = [
${linhas}
];
`,
);
// No formato do Biome, para o arquivo gerado passar no `pnpm lint` sem retoque.
spawnSync("pnpm", ["exec", "biome", "format", "--write", DESTINO], { cwd: RAIZ, stdio: "inherit" });
console.log(
  `${fontes.length} famílias gravadas em ${DESTINO}; ${fora.length} de fora (sem latin ou nome fora da regra)`,
);
