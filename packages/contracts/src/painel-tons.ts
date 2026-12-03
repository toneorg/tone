// Contratos da seção "Tons e âncoras" do painel (RF-803, issue #29): `GET /v1/painel/tons` e
// `GET /v1/painel/ancoras`. Mesma sessão e mesma `?loja=` das outras rotas do painel (`painel.ts`).
//
// Toda contagem é de Clientes (Visitantes distintos) nos últimos `DIAS_TONS_E_ANCORAS` dias. Célula
// com menos de `MINIMO_POR_CELULA` (resultados.ts) Clientes não mostra número (RF-805): vem `null`, e a tela
// diz "amostra pequena". Nada aqui fala de pele: a cor que aparece é a Cor de referência do Tom (swatch).
import { z } from "zod";
import { MINIMO_POR_CELULA } from "./resultados.ts";

/** Janela das duas rotas, em dias até agora. */
export const DIAS_TONS_E_ANCORAS = 30;

/** Clientes numa célula; `null` = amostra pequena (menos de 20). */
export const ClientesNaCelula = z.number().int().min(MINIMO_POR_CELULA).nullable();
export type ClientesNaCelula = z.infer<typeof ClientesNaCelula>;

/**
 * Fração de 0 a 1; `null` quando o total ou a parte (se não for zero) é amostra pequena: 3 de 100
 * Clientes daria o número que a RF-805 esconde.
 */
const FracaoNaCelula = z.number().min(0).max(1).nullable();

export const PeriodoDoPainel = z.object({ de: z.iso.datetime(), ate: z.iso.datetime() });
export type PeriodoDoPainel = z.infer<typeof PeriodoDoPainel>;

/** Um Tom como o painel mostra: código, nome e a cor do swatch (pode faltar). */
export const TomDoPainel = z.object({
  id: z.uuid(),
  codigo: z.string(),
  nome: z.string().nullable(),
  hex: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .nullable(),
});
export type TomDoPainel = z.infer<typeof TomDoPainel>;

export const TomMaisRecomendado = TomDoPainel.extend({ clientes: ClientesNaCelula });
export type TomMaisRecomendado = z.infer<typeof TomMaisRecomendado>;

export const LinhaNosTons = z.object({
  id: z.uuid(),
  nome: z.string(),
  /** Clientes com alguma Recomendação nesta Linha (com Tom ou Sem tom). */
  clientes: ClientesNaCelula,
  /** Fração das Clientes da Linha que receberam Sem tom. */
  fracao_sem_tom: FracaoNaCelula,
  /**
   * Tons recomendados (Tom principal), do mais para o menos recomendado; os de amostra pequena vão
   * no fim, na ordem da Linha. No máximo `MAX_TONS_POR_LINHA`.
   */
  tons: z.array(TomMaisRecomendado),
});
export type LinhaNosTons = z.infer<typeof LinhaNosTons>;

export const MAX_TONS_POR_LINHA = 10;

export const RupturaDoPainel = TomDoPainel.extend({
  linha: z.string(),
  /** Clientes que receberam este Tom como recomendado enquanto ele estava sem estoque (RF-305). */
  clientes: ClientesNaCelula,
  /** Alguma Variante do Tom tem estoque agora. */
  em_estoque_agora: z.boolean(),
});
export type RupturaDoPainel = z.infer<typeof RupturaDoPainel>;

export const MAX_RUPTURAS = 20;

/**
 * `GET /v1/painel/tons?loja=`: Tons mais recomendados por Linha, rupturas e fração de Sem tom.
 * Linhas da Loja com Recomendação no período, por nome.
 */
export const RespostaTonsDoPainel = z.object({
  periodo: PeriodoDoPainel,
  /** Clientes com alguma Recomendação na Loja. */
  clientes: ClientesNaCelula,
  /** Fração das Clientes que receberam Sem tom em alguma Linha. */
  fracao_sem_tom: FracaoNaCelula,
  linhas: z.array(LinhaNosTons),
  /** No máximo `MAX_RUPTURAS`, na mesma ordem dos Tons (amostra pequena no fim). */
  rupturas: z.array(RupturaDoPainel),
});
export type RespostaTonsDoPainel = z.infer<typeof RespostaTonsDoPainel>;

export const MarcaCitada = z.object({ nome: z.string(), clientes: ClientesNaCelula });
export type MarcaCitada = z.infer<typeof MarcaCitada>;

export const LinhaCitada = z.object({ marca: z.string(), nome: z.string(), clientes: ClientesNaCelula });
export type LinhaCitada = z.infer<typeof LinhaCitada>;

export const MAX_CITADAS = 10;

/**
 * `GET /v1/painel/ancoras?loja=`: marcas e Linhas mais citadas como Âncora, da mais para a menos
 * citada (as de amostra pequena no fim, por nome). No máximo `MAX_CITADAS` de cada.
 */
export const RespostaAncorasDoPainel = z.object({
  periodo: PeriodoDoPainel,
  /** Clientes que citaram uma Âncora (as do Quiz não entram). */
  clientes: ClientesNaCelula,
  marcas: z.array(MarcaCitada),
  linhas: z.array(LinhaCitada),
});
export type RespostaAncorasDoPainel = z.infer<typeof RespostaAncorasDoPainel>;
