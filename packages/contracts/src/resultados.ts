// Contrato de Resultados do painel (RF-802, RF-805, ADR 0006, issue #28):
// `GET /v1/painel/resultados?loja=&de=&ate=`. Sessão do Supabase Auth (Lojista ou Admin tone).
//
// Número nulo = "amostra pequena": a célula junta menos de `MINIMO_POR_CELULA` Clientes (RF-805) e
// não mostra número nenhum, nem a taxa nem o intervalo.
import { z } from "zod";

/** Menos que isso numa célula, o painel mostra "amostra pequena" em vez do número (RF-805). */
export const MINIMO_POR_CELULA = 20;

/** Período mais longo que o painel pede de uma vez. */
export const MAX_DIAS_RESULTADOS = 366;

/** Período padrão quando o painel não diz: os últimos 30 dias, hoje incluído. */
export const DIAS_PADRAO_RESULTADOS = 30;

/** `?de=&ate=`: datas `AAAA-MM-DD` no fuso de São Paulo, `ate` incluído. Faltando, os últimos 30 dias. */
export const PeriodoResultados = z
  .object({ de: z.iso.date().optional(), ate: z.iso.date().optional() })
  .refine((p) => !p.de || !p.ate || p.de <= p.ate, { message: "de depois de ate", path: ["de"] });
export type PeriodoResultados = z.infer<typeof PeriodoResultados>;

/** Período já resolvido: `AAAA-MM-DD` em São Paulo, `ate` incluído. */
export type Periodo = { de: string; ate: string };

const DIA_MS = 86_400_000;

/** Hoje (`AAAA-MM-DD`) no fuso de São Paulo. */
function hojeEmSaoPaulo(agora: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(agora);
}

/** `AAAA-MM-DD` mais `dias` dias. */
export const somarDias = (data: string, dias: number) =>
  new Date(Date.parse(`${data}T00:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);

const diasEntre = (de: string, ate: string) =>
  (Date.parse(`${ate}T00:00:00Z`) - Date.parse(`${de}T00:00:00Z`)) / DIA_MS;

/**
 * O período pedido, com os padrões: sem `ate`, hoje; sem `de`, 30 dias até `ate`. `null` se `de`
 * fica depois de `ate` ou se passa de `MAX_DIAS_RESULTADOS`. A API e o painel usam a mesma regra.
 */
export function resolverPeriodo(p: PeriodoResultados, agora = new Date()): Periodo | null {
  const ate = p.ate ?? hojeEmSaoPaulo(agora);
  const de = p.de ?? somarDias(ate, 1 - DIAS_PADRAO_RESULTADOS);
  if (de > ate || diasEntre(de, ate) + 1 > MAX_DIAS_RESULTADOS) return null;
  return { de, ate };
}

/** Contagem, ou null em amostra pequena. */
const Celula = z.number().int().nonnegative().nullable();

const Taxa = z.object({ taxa: z.number(), baixo: z.number(), alto: z.number() });

const Diferenca = z.object({ diferenca: z.number(), baixo: z.number(), alto: z.number() });

/** Um lado da comparação (tone ou Grupo de controle). */
export const GrupoDosResultados = z.object({
  /** Visitantes que chegaram a uma PDP de base com Botão possível (`botao_elegivel`). */
  visitantes: Celula,
  /**
   * Fração desses Visitantes com Pedido a partir da primeira PDP de base no período, com IC de 95%
   * (Wilson). Taxa × Visitantes devolve as compradoras, então só sai com pelo menos 20 que compraram
   * e 20 que não compraram; a receita por Visitante segue a mesma regra.
   */
  conversao: Taxa.nullable(),
  /** Receita dos Pedidos desses Visitantes dividida por todos eles (quem não comprou conta zero). */
  receita_por_visitante: z.number().nullable(),
});
export type GrupoDosResultados = z.infer<typeof GrupoDosResultados>;

export const RespostaResultados = z.object({
  /** O período aplicado (o padrão, quando a requisição não disse). */
  periodo: z.object({ de: z.iso.date(), ate: z.iso.date() }),
  /** Moeda dos Pedidos (a mais comum no período; BRL sem Pedido). */
  moeda: z.string(),
  /** Funil do grupo tone; Visitantes distintos em cada passo, menos Pedidos e receita. */
  funil: z.object({
    /** Viram o Botão ou o Selo inline. */
    expostos: Celula,
    /** Abriram o Widget. */
    aberturas: Celula,
    /** Receberam uma Recomendação. */
    recomendacoes: Celula,
    /** Adicionaram ao carrinho pelo Widget. */
    carrinho: Celula,
    /** Pedidos atribuídos (CONTEXT.md). */
    pedidos_atribuidos: Celula,
    /** Soma do total dos Pedidos atribuídos. */
    receita: z.number().nullable(),
  }),
  tone: GrupoDosResultados,
  controle: GrupoDosResultados,
  uplift: z.object({
    /** Diferença de conversão tone − controle (pontos de fração) com IC de 95% (Newcombe). */
    conversao: Diferenca.extend({ relativo: z.number().nullable() }).nullable(),
    /** Diferença de receita por Visitante com IC de 95% (Welch). */
    receita_por_visitante: Diferenca.nullable(),
    /**
     * `suficiente`: os dois grupos já têm os Visitantes para ver um Uplift relativo de 20% na
     * conversão. `necessaria_por_grupo`: esse tamanho (null sem conversão no controle ainda).
     */
    amostra: z.object({ suficiente: z.boolean(), necessaria_por_grupo: z.number().int().nullable() }),
  }),
  /** Acerto de tom dos Pedidos atribuídos do período. */
  acerto_de_tom: z.object({ avaliados: Celula, fracao: z.number().nullable() }),
});
export type RespostaResultados = z.infer<typeof RespostaResultados>;
