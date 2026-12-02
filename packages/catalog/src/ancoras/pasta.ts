// Os arquivos da semente em data/ancoras: ler e gravar Linhas, o índice e refazer posição e
// suspeitas sem ir à rede. Coleta, conferência, SQL e Pudding usam daqui.
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { LINHAS_PARA_COLETAR } from "./fontes.ts";
import { ARQUIVO_INDICE, type IndiceDaSemente, indiceDe, type LinhaDaSemente, reordenar } from "./semente.ts";

export const PASTA_PADRAO = resolve(import.meta.dirname, "../../../../data/ancoras");

/** JSON como a semente grava: duas casas de recuo e quebra de linha no fim. */
export const json = (valor: unknown): string => `${JSON.stringify(valor, null, 2)}\n`;

/** A Linha de um arquivo, ou nula quando ele não existe. O conteúdo é conferido por `problemasDaLinha`. */
export function lerLinha(caminho: string): LinhaDaSemente | null {
  return existsSync(caminho) ? (JSON.parse(readFileSync(caminho, "utf8")) as LinhaDaSemente) : null;
}

const arquivosDeLinha = (pasta: string): string[] =>
  readdirSync(pasta).filter((a) => a.endsWith(".json") && a !== ARQUIVO_INDICE);

export interface SementeLida {
  indice: IndiceDaSemente;
  linhas: LinhaDaSemente[];
  /** Arquivos .json da pasta que o índice não lista. */
  foraDoIndice: string[];
}

/** Lê a semente de uma pasta: o índice, cada Linha que ele lista e o que sobra na pasta. */
export function lerSemente(pasta: string): SementeLida {
  const indice = JSON.parse(readFileSync(join(pasta, ARQUIVO_INDICE), "utf8")) as IndiceDaSemente;
  const linhas = indice.linhas.flatMap((e) => lerLinha(join(pasta, e.arquivo)) ?? []);
  const listados = new Set(indice.linhas.map((e) => e.arquivo));
  return { indice, linhas, foraDoIndice: arquivosDeLinha(pasta).filter((a) => !listados.has(a)) };
}

/** Reescreve o índice com todas as Linhas da pasta, na ordem de fontes.ts e depois por slug. */
export function escreverIndice(pasta: string): void {
  const ordem = new Map(LINHAS_PARA_COLETAR.map((l, i) => [l.slug, i]));
  const posicao = (slug: string) => ordem.get(slug) ?? Number.MAX_SAFE_INTEGER;
  const linhas = arquivosDeLinha(pasta)
    .flatMap((a) => lerLinha(join(pasta, a)) ?? [])
    .sort((x, y) => posicao(x.slug) - posicao(y.slug) || x.slug.localeCompare(y.slug));
  writeFileSync(join(pasta, ARQUIVO_INDICE), json(indiceDe(linhas)));
}

/** Refaz posição e suspeitas de cada Linha (depois de editar um Tom à mão) e o índice, sem ir à rede. */
export function refazerSemente(pasta: string): void {
  for (const arquivo of arquivosDeLinha(pasta)) {
    const caminho = join(pasta, arquivo);
    const linha = lerLinha(caminho);
    if (linha) writeFileSync(caminho, json(reordenar(linha)));
  }
  escreverIndice(pasta);
}
