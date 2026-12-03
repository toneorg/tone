// Importação do CSV de Devoluções por tom (RF-701): lê o arquivo, grava as linhas válidas e monta o
// relatório por linha (erros de formato, os do banco e as linhas repetidas do mesmo item).
import type { ErroDaLinha, RespostaImportacao } from "@tone/contracts";
import { lerCsvDeDevolucoes } from "./csv.ts";
import type { RepositorioDevolucoes } from "./repositorio.ts";

/** Relatório em ordem de linha; `null` quando o arquivo não é um CSV de Devoluções (400 `csv_invalido`). */
export async function importarCsv(
  repo: RepositorioDevolucoes,
  lojaId: string,
  texto: string,
): Promise<RespostaImportacao | null> {
  const csv = lerCsvDeDevolucoes(texto);
  if (!csv.ok) return null;
  const erros: ErroDaLinha[] = [...csv.erros];
  const resultados = await repo.registrar(lojaId, csv.linhas, "csv");

  // Cada linha válida com o resultado dela (mesma ordem).
  const pares = csv.linhas.map((l, i) => ({ linha: l.linha, r: resultados[i] }));
  const ultimaDoItem = new Map<string, number>();
  for (const { linha, r } of pares) if (r?.ok) ultimaDoItem.set(r.id, linha);
  let novas = 0;
  let atualizadas = 0;
  let comEvidencia = 0;
  for (const { linha, r } of pares) {
    if (!r) throw new Error("devolucao_sem_resultado");
    if (!r.ok) erros.push({ linha, erro: r.erro });
    else if (ultimaDoItem.get(r.id) !== linha) erros.push({ linha, erro: "item_repetido" });
    else {
      if (r.nova) novas++;
      else atualizadas++;
      if (r.evidencia) comEvidencia++;
    }
  }
  erros.sort((a, b) => a.linha - b.linha);
  return { linhas: csv.linhas.length + csv.erros.length, novas, atualizadas, com_evidencia: comEvidencia, erros };
}
