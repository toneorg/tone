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

/**
 * Respostas do Quiz (RF-204), todas em palavras e todas com "não sei". Pergunta não respondida vale
 * como "não sei". Nunca guardam um rótulo de cor de pele (RF-402).
 */
export type RespostasDoQuiz = {
  sol?: "queima" | "queima_e_bronzeia" | "bronzeia" | "quase_nunca_queima" | "nao_sei";
  joias?: "prateadas" | "douradas" | "as_duas" | "nao_sei";
  tipoDePele?: "oleosa" | "mista" | "seca" | "normal" | "nao_sei";
  basesFicam?: "claras" | "escuras" | "alaranjadas" | "acinzentadas" | "nao_sei";
  cobertura?: "leve" | "media" | "alta" | "nao_sei";
};

export type MotivoSemTomDoQuiz = "linha_toda_mais_clara" | "linha_toda_mais_escura";

/** Recomendação pelo Quiz (RF-302): sempre dois Tons com Confiança baixa, ou Sem tom. */
export type RecomendacaoPorQuiz =
  | { tipo: "tons"; tons: [Tom, Tom]; confianca: "baixa"; porque: string }
  | { tipo: "sem_tom"; motivo: MotivoSemTomDoQuiz; porque: string };

/** Resposta da Pergunta de acerto (RF-604). */
export type RespostaDeAcerto =
  | { tipo: "ficou_certo" }
  | { tipo: "mais_clara" }
  | { tipo: "mais_escura" }
  | { tipo: "subtom_estranho"; como: "amarelado" | "rosado" | "acinzentado" }
  | { tipo: "ainda_nao_usei" };

/**
 * Correção acumulada pelas Perguntas de acerto (RF-606): quanto deslocar o alvo em L* (negativo é
 * mais escuro) e, se ela estranhou o Subtom, qual Subtom passar a buscar.
 */
export type AjusteDoPerfil = { deltaL: number; subtom: Subtom | null };

/** O que a tone lembra de uma Cliente numa Loja (RF-402): Âncora, Quiz e as correções. */
export type Perfil = {
  ancora: Ancora | null;
  quiz: RespostasDoQuiz | null;
  ajuste: AjusteDoPerfil;
};
