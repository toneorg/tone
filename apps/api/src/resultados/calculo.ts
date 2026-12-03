// Resultados do painel a partir das contagens (RF-802, RF-805, issue #28): mínimo de Clientes por
// célula, conversão com IC, Uplift e o aviso de amostra insuficiente. Puro, sem banco. O período
// (padrões e teto) é `resolverPeriodo`, de `@tone/contracts`, o mesmo que o painel usa.
import {
  type GrupoDosResultados,
  MINIMO_POR_CELULA,
  type Periodo,
  type RespostaResultados,
  somarDias,
} from "@tone/contracts";
import { upliftDeConversao, upliftDeMedia, visitantesNecessariosPorGrupo, wilson } from "@tone/engine";
import type { ContagemDoGrupo, ContagensResultados, Intervalo } from "./repositorio.ts";

/**
 * `[início de de, início do dia seguinte a ate)` em São Paulo. O Brasil não tem horário de verão
 * desde 2019, então o fuso é sempre −03:00.
 */
export function intervaloDoPeriodo({ de, ate }: Periodo): Intervalo {
  return { inicio: `${de}T00:00:00-03:00`, fim: `${somarDias(ate, 1)}T00:00:00-03:00` };
}

const basta = (clientes: number) => clientes >= MINIMO_POR_CELULA;

/** A contagem, se a célula junta Clientes suficientes (RF-805); senão null ("amostra pequena"). */
const celula = (valor: number, clientes = valor) => (basta(clientes) ? valor : null);

/**
 * Conversão e receita do grupo podem sair: com o número de Visitantes à mostra, taxa e média
 * devolveriam quantas compraram e quanto gastaram, então as duas partes precisam do mínimo.
 */
const comparavel = (g: ContagemDoGrupo) => basta(g.compradores) && basta(g.visitantes - g.compradores);

function lado(g: ContagemDoGrupo): GrupoDosResultados {
  const visitantes = celula(g.visitantes);
  if (!comparavel(g)) return { visitantes, conversao: null, receita_por_visitante: null };
  const w = wilson(g.compradores, g.visitantes);
  return {
    visitantes,
    conversao: w && { taxa: w.taxa, baixo: w.baixo, alto: w.alto },
    receita_por_visitante: g.media,
  };
}

function uplift({ tone, controle }: ContagensResultados["grupos"]): RespostaResultados["uplift"] {
  const necessaria = comparavel(controle)
    ? visitantesNecessariosPorGrupo(controle.compradores / controle.visitantes)
    : null;
  const suficiente = necessaria !== null && tone.visitantes >= necessaria && controle.visitantes >= necessaria;
  const amostra = { suficiente, necessaria_por_grupo: necessaria };
  if (!comparavel(tone) || !comparavel(controle)) return { conversao: null, receita_por_visitante: null, amostra };

  const conversao = upliftDeConversao(
    { sucessos: tone.compradores, n: tone.visitantes },
    { sucessos: controle.compradores, n: controle.visitantes },
  );
  const media = (g: ContagemDoGrupo) => ({ n: g.visitantes, media: g.media, variancia: g.variancia });
  return {
    conversao: conversao && {
      diferenca: conversao.diferenca,
      baixo: conversao.baixo,
      alto: conversao.alto,
      relativo: conversao.relativo,
    },
    receita_por_visitante: upliftDeMedia(media(tone), media(controle)),
    amostra,
  };
}

export function montarResultados(periodo: Periodo, c: ContagensResultados): RespostaResultados {
  const f = c.funil;
  const atribuidos = celula(f.pedidos_atribuidos, f.clientes_atribuidos);
  const avaliados = celula(c.acerto.avaliados, c.acerto.clientes);
  return {
    periodo,
    moeda: c.moeda,
    funil: {
      expostos: celula(f.expostos),
      aberturas: celula(f.aberturas),
      recomendacoes: celula(f.recomendacoes),
      carrinho: celula(f.carrinho),
      pedidos_atribuidos: atribuidos,
      receita: atribuidos === null ? null : f.receita,
    },
    tone: lado(c.grupos.tone),
    controle: lado(c.grupos.controle),
    uplift: uplift(c.grupos),
    acerto_de_tom: { avaliados, fracao: avaliados === null ? null : c.acerto.fracao },
  };
}
