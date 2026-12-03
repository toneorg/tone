// Contratos da Curadoria de cor e da Biblioteca de âncoras (RF-903, RF-904, issue #32), rotas do
// Admin tone em `/v1/painel/admin/curadoria` (mesma sessão do painel; Lojista recebe 403):
//
//   GET /biblioteca                → `RespostaLinhasDaCuradoria` (Linhas sem Loja)
//   GET /linhas?loja=              → `RespostaLinhasDaCuradoria` (Linhas da Loja)
//   GET /linhas/{id}               → `RespostaLinhaDaCuradoria` (a tela por Linha)
//   PUT /tons/{id}       CorpoTom  → `RespostaLinhaDaCuradoria` (a Linha com os alertas refeitos)
//                                   409 `linha_sem_cor`: tirar a última cor de uma Linha ligada
//   PUT /linhas/{id}     {ativa}   → `RespostaLinhaDaCuradoria` (só Linha da Biblioteca)
//
// Nada aqui é cor de pele: a cor é a Cor de referência do Tom (swatch), e a Profundidade é a ordem
// do Tom dentro da Linha.
import { ORIGENS_DA_COR, SUBTONS } from "@tone/engine";
import { z } from "zod";

// O `Subtom` de index.ts daria import circular (index reexporta este arquivo).
const Subtom = z.enum(SUBTONS);

export const OrigemDaCor = z.enum(ORIGENS_DA_COR);
export type OrigemDaCor = z.infer<typeof OrigemDaCor>;

export const HexDaCor = z.string().regex(/^#[0-9a-f]{6}$/);

/**
 * Por que o Admin tone deve olhar um Tom: sem Cor de referência (o motor não o recomenda), sem
 * Profundidade (vale a posição na Linha), sem Subtom (vale neutro) ou com L* fora da ordem da
 * Profundidade (o mais fundo mais claro que um mais raso, além da tolerância do erro da foto).
 */
export const AlertaDoTom = z.enum(["sem_cor", "sem_profundidade", "sem_subtom", "l_fora_da_ordem"]);
export type AlertaDoTom = z.infer<typeof AlertaDoTom>;

/** Cor de referência como o banco guarda (ADR 0004): Lab D65, o hex, a origem e a confiança (0–1). */
export const CorDaCuradoria = z.object({
  hex: HexDaCor,
  lab: z.object({ l: z.number(), a: z.number(), b: z.number() }),
  origem: OrigemDaCor,
  confianca: z.number().min(0).max(1),
});
export type CorDaCuradoria = z.infer<typeof CorDaCuradoria>;

export const TomDaCuradoria = z.object({
  id: z.uuid(),
  codigo: z.string(),
  nome: z.string().nullable(),
  ean: z.string().nullable(),
  posicao: z.number().int(),
  profundidade: z.number().min(0).max(1).nullable(),
  subtom: Subtom.nullable(),
  cor: CorDaCuradoria.nullable(),
  swatch_url: z.string().nullable(),
  /** Variantes da Loja mapeadas para o Tom (0 na Biblioteca). */
  variantes: z.number().int().min(0),
  alertas: z.array(AlertaDoTom),
});
export type TomDaCuradoria = z.infer<typeof TomDaCuradoria>;

export const LinhaDaCuradoria = z.object({
  id: z.uuid(),
  marca: z.string(),
  nome: z.string(),
  ativa: z.boolean(),
  /** `null`: Linha da Biblioteca de âncoras. */
  loja: z.object({ slug: z.string(), nome: z.string() }).nullable(),
});
export type LinhaDaCuradoria = z.infer<typeof LinhaDaCuradoria>;

export const RespostaLinhaDaCuradoria = z.object({
  linha: LinhaDaCuradoria,
  /** Na ordem da Linha (posição, depois código). */
  tons: z.array(TomDaCuradoria),
});
export type RespostaLinhaDaCuradoria = z.infer<typeof RespostaLinhaDaCuradoria>;

export const ResumoDaLinhaNaCuradoria = LinhaDaCuradoria.omit({ loja: true }).extend({
  tons: z.number().int().min(0),
  sem_cor: z.number().int().min(0),
  /** Tons com algum alerta (inclusive sem cor). */
  com_alerta: z.number().int().min(0),
});
export type ResumoDaLinhaNaCuradoria = z.infer<typeof ResumoDaLinhaNaCuradoria>;

export const RespostaLinhasDaCuradoria = z.object({
  /** Por marca e nome. */
  linhas: z.array(ResumoDaLinhaNaCuradoria),
});
export type RespostaLinhasDaCuradoria = z.infer<typeof RespostaLinhasDaCuradoria>;

/** URL de imagem de swatch: só https (o painel baixa a imagem para tirar a cor). */
export const UrlDoSwatch = z.url({ protocol: /^https$/ }).max(2048);

/**
 * O que a Curadoria de cor grava num Tom, inteiro (o que faltar vira nulo). O Lab sai do hex na
 * API; com o mesmo hex que já estava, fica o Lab guardado (o da mediana do swatch, mais fino que o
 * hex arredondado).
 */
export const CorpoTomDaCuradoria = z.object({
  nome: z.string().trim().max(80).nullable(),
  ean: z
    .string()
    .regex(/^[0-9]{8,14}$/)
    .nullable(),
  profundidade: z.number().min(0).max(1).nullable(),
  subtom: Subtom.nullable(),
  cor: CorDaCuradoria.omit({ lab: true }).nullable(),
  swatch_url: UrlDoSwatch.nullable(),
});
export type CorpoTomDaCuradoria = z.infer<typeof CorpoTomDaCuradoria>;

export const CorpoLinhaDaCuradoria = z.object({ ativa: z.boolean() });
export type CorpoLinhaDaCuradoria = z.infer<typeof CorpoLinhaDaCuradoria>;
