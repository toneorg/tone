// Tipos do motor de Recomendação. Ficam aqui, e não em @tone/contracts, porque são a forma
// interna do cálculo; a API traduz deles para os contratos públicos.
// Vocabulário de CONTEXT.md: Linha, Tom, Subtom, Profundidade, Cor de referência, Confiança, Sem tom.

export const SUBTONS = ["frio", "neutro", "quente", "oliva"] as const;
export type Subtom = (typeof SUBTONS)[number];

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

/** Uma base que a Cliente já usa: a Linha (pelo nome que ela reconhece) e o Tom. */
export type Ancora = { nomeDaLinha: string; tom: Tom };

export type TomComDistancia = { tom: Tom; deltaE: number };
export type Alternativa = TomComDistancia & { motivo: string };

export type MotivoSemTom = "ancora_mais_escura" | "ancora_mais_clara" | "cor_distante";

export type Recomendacao =
  | {
      tipo: "tom";
      tom: Tom;
      deltaE: number;
      confianca: Confianca;
      porque: string;
      alternativas: Alternativa[];
    }
  | {
      tipo: "sem_tom";
      motivo: MotivoSemTom;
      porque: string;
      /** O Tom de menor ΔE2000, para quem quiser ver o mais perto que a Linha chega. */
      maisProximo: TomComDistancia;
    };
