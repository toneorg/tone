// Tipos do motor de Recomendação. Ficam aqui, e não em @tone/contracts, porque são a forma
// interna do cálculo; a API traduz deles para os contratos públicos.
// Vocabulário de CONTEXT.md: Linha, Tom, Subtom, Profundidade, Cor de referência, Confiança, Sem tom.

export type Subtom = "frio" | "neutro" | "quente" | "oliva";
export const SUBTONS: readonly Subtom[] = ["frio", "neutro", "quente", "oliva"];

export type Confianca = "alta" | "media" | "baixa";

/** CIELAB, iluminante D65, observador 2°. */
export type Lab = { l: number; a: number; b: number };

/**
 * De onde veio a Cor de referência (ADR 0004). No MVP é sempre o swatch publicado; a medição por
 * colorímetro entra depois sem mudar o modelo.
 */
export type OrigemDaCor = "swatch" | "medicao";

/** A cor que a tone guarda para um Tom, com origem e confiança (0 a 1). */
export type CorDeReferencia = {
  lab: Lab;
  origem: OrigemDaCor;
  confianca: number;
};

export type Tom = {
  id: string;
  /** Código impresso na embalagem (ex.: "220", "MM04A"). */
  codigo: string;
  nome: string;
  /** Profundidade dentro da Linha, de 0 (mais clara) a 1 (mais escura). */
  profundidade: number;
  subtom: Subtom;
  cor: CorDeReferencia;
};

export type Linha = {
  id: string;
  /** Como a Cliente reconhece a Linha, com a marca (ex.: "Fit Me Matte"). */
  nome: string;
  tons: Tom[];
};
