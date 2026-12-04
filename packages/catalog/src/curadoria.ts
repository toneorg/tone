// Prepara uma Linha importada para a Curadoria de cor (RF-903): Profundidade e Subtom pelo código,
// Cor de referência pela imagem (opcional, porque baixa imagens) e alerta de L* fora da ordem.
import type { Subtom } from "@tone/engine";
import { type LeitorDeCodigo, leitorDaMarca, normalizarCodigos } from "./codigo.ts";
import { foraDaOrdem, TOLERANCIA_L } from "./cor/coerencia.ts";
import { type CorDeReferencia, corDoTom, type OpcoesDeCor } from "./cor/referencia.ts";
import type { Importacao, LinhaPublicada, TomPublicado } from "./tipos.ts";

/**
 * Por que o Admin tone deve olhar um Tom antes de aprovar. `codigo_repetido`: dois rótulos da Linha
 * dão o mesmo código ("01 - Bege", "01 - Bege Claro"), e o banco só aceita um Tom por código na Linha.
 */
export type Suspeita = "sem_profundidade" | "sem_cor" | "l_fora_da_ordem" | "codigo_repetido";

export interface TomParaCuradoria extends TomPublicado {
  profundidade: number | null;
  subtom: Subtom | null;
  cor: CorDeReferencia | null;
  /** Vazio quando nada chama atenção. */
  suspeitas: Suspeita[];
}

export interface LinhaParaCuradoria extends Omit<LinhaPublicada, "tons"> {
  tons: TomParaCuradoria[];
}

/** Uma Importacao com as Linhas já preparadas para a Curadoria de cor. */
export interface ImportacaoParaCuradoria extends Omit<Importacao, "linhas"> {
  linhas: LinhaParaCuradoria[];
  /** Se a Cor de referência foi buscada nas imagens. */
  comCor: boolean;
}

export interface OpcoesDeCuradoria {
  /** Baixa as imagens e extrai a Cor de referência; sem isto, só a normalização de código. */
  cor?: OpcoesDeCor;
  /** Folga de L* para a conferência de ordem (padrão `TOLERANCIA_L`). */
  tolerancia?: number;
  /** Lê o código no lugar do leitor da marca (ex.: a ordem em que a loja da marca lista os Tons). */
  leitor?: LeitorDeCodigo;
}

export async function prepararLinha(
  linha: LinhaPublicada,
  opcoes: OpcoesDeCuradoria = {},
): Promise<LinhaParaCuradoria> {
  const normalizados = normalizarCodigos(linha.tons, opcoes.leitor ?? leitorDaMarca(linha.marca, linha.nome));
  const tons: TomParaCuradoria[] = [];
  // Um Tom de cada vez: o fetch educado já espaça os pedidos, e assim a ordem do log é a da Linha.
  for (const tom of normalizados) {
    const cor = opcoes.cor ? await corDoTom(tom, opcoes.cor) : null;
    const suspeitas: Suspeita[] = [];
    if (tom.profundidade === null) suspeitas.push("sem_profundidade");
    if (opcoes.cor && !cor) suspeitas.push("sem_cor");
    tons.push({ ...tom, cor, suspeitas });
  }

  const conferiveis = tons.flatMap(({ codigo, profundidade, cor }) =>
    profundidade !== null && cor ? [{ codigo, profundidade, l: cor.lab.l }] : [],
  );
  const fora = foraDaOrdem(conferiveis, opcoes.tolerancia ?? TOLERANCIA_L);
  for (const tom of tons) if (fora.has(tom.codigo)) tom.suspeitas.push("l_fora_da_ordem");
  const vezes = new Map<string, number>();
  for (const { codigo } of tons) vezes.set(codigo, (vezes.get(codigo) ?? 0) + 1);
  for (const tom of tons) if ((vezes.get(tom.codigo) ?? 0) > 1) tom.suspeitas.push("codigo_repetido");
  return { ...linha, tons };
}

/** Prepara cada Linha da importação, uma de cada vez. */
export async function prepararImportacao(
  importacao: Importacao,
  opcoes: OpcoesDeCuradoria = {},
): Promise<ImportacaoParaCuradoria> {
  const linhas: LinhaParaCuradoria[] = [];
  for (const linha of importacao.linhas) linhas.push(await prepararLinha(linha, opcoes));
  return { ...importacao, linhas, comCor: opcoes.cor !== undefined };
}
