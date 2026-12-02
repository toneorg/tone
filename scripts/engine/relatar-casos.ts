// Relatório para o check do PR. Não atualiza nenhum resultado esperado.
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { type CasoRelatavel, relatarDiferencas } from "./relatorio-casos.ts";

const raiz = fileURLToPath(new URL("../../", import.meta.url));
const pasta = "packages/engine/test/fixtures/regressao/";
const base = process.env.BASE_CASOS ?? "origin/main";
const sha = execFileSync("git", ["rev-parse", "--verify", "--end-of-options", `${base}^{commit}`], {
  cwd: raiz,
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
}).trim();

function arquivoNaBase(nome: string): string | null {
  const caminho = `${pasta}${nome}`;
  const existe = execFileSync("git", ["ls-tree", "--name-only", sha, "--", caminho], {
    cwd: raiz,
    encoding: "utf8",
  }).trim();
  if (!existe) return null;
  return execFileSync("git", ["show", `${sha}:${caminho}`], { cwd: raiz, encoding: "utf8" });
}

const atuais = JSON.parse(readFileSync(join(raiz, pasta, "casos.json"), "utf8")) as CasoRelatavel[];
const antes = arquivoNaBase("casos.json");
let relatorio = relatarDiferencas(antes ? (JSON.parse(antes) as CasoRelatavel[]) : [], atuais);
const paletaAntes = arquivoNaBase("biblioteca.json");
const paletaAgora = readFileSync(join(raiz, pasta, "biblioteca.json"), "utf8");
if (!paletaAntes || !isDeepStrictEqual(JSON.parse(paletaAntes), JSON.parse(paletaAgora))) {
  relatorio +=
    "**As Cores de referência de entrada ou suas fontes também mudaram.** Confira o diff de `biblioteca.json`; a suíte compara as novas entradas com os resultados fixos.\n\n";
}
relatorio += `Base da comparação: \`${sha}\`.\n`;
process.stdout.write(relatorio);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, relatorio);
