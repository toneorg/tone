// pnpm ancoras:validar [--indice]
// Confere a semente de data/ancoras (todo Tom com origem e fonte, L* acompanhando a Profundidade ou
// marcado, índice em dia) e resume cada Linha. Com --indice, refaz antes posição, suspeitas e o
// índice (depois de editar um Tom à mão, por exemplo). O mesmo confere roda no `pnpm test`.
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { lerSemente, PASTA_PADRAO, refazerSemente } from "./pasta.ts";
import { problemasDaSemente } from "./semente.ts";

function principal(): void {
  if (process.argv.includes("--indice")) refazerSemente(PASTA_PADRAO);
  const semente = lerSemente(PASTA_PADRAO);
  for (const e of semente.indice.linhas) {
    console.error(
      `${e.slug}: ${e.tons} Tons, ${e.comEan} com EAN, ${e.suspeitos} suspeitos, ${e.coleta} (${e.lojas.join(", ")})`,
    );
  }
  const problemas = problemasDaSemente(semente);
  const tons = semente.indice.linhas.reduce((n, e) => n + e.tons, 0);
  if (problemas.length) {
    console.error(`\n${problemas.length} problemas:\n${problemas.join("\n")}`);
    process.exitCode = 1;
  } else console.error(`\nsemente ok: ${semente.linhas.length} Linhas, ${tons} Tons`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) principal();
