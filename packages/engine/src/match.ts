// Match Âncora → Tom (RF-301, RF-303, RF-304). Determinístico: mesma entrada, mesma saída,
// qualquer que seja a ordem dos Tons na Linha.
// Matriz de compatibilidade de Subtom adaptada de toneorg/widget@542cd9e:core/match.ts.
import { corNaPele, deltaE2000, ESCURECIMENTO_SWATCH_PADRAO } from "./cor.ts";
import { type MotivoSemTom, motivoDaAlternativa, porqueDaAncora, porqueSemTom } from "./porque.ts";
import type { Confianca, Lab, Linha, Subtom, Tom } from "./tipos.ts";

// Valores iniciais, a recalibrar com Perguntas de acerto e Devoluções por tom (ADR 0004).

/** Quanto o Subtom de um Tom (coluna) serve a quem usa uma Âncora de outro Subtom (linha), de 0 a 1. */
export const COMPATIBILIDADE_DE_SUBTOM: Record<Subtom, Record<Subtom, number>> = {
  frio: { frio: 1, neutro: 0.65, quente: 0.25, oliva: 0.3 },
  neutro: { frio: 0.65, neutro: 1, quente: 0.65, oliva: 0.7 },
  quente: { frio: 0.25, neutro: 0.65, quente: 1, oliva: 0.6 },
  oliva: { frio: 0.3, neutro: 0.7, quente: 0.6, oliva: 1 },
};

/** ΔE2000 somado ao custo de um Tom de Subtom totalmente incompatível (compatibilidade 0). */
const PENALIDADE_DE_SUBTOM = 4;

/**
 * Acima deste ΔE2000 entre a Âncora e o Tom mais próximo, nenhum Tom serve: Sem tom. Tons vizinhos
 * numa Linha ficam a 2–4 de ΔE2000, e a cor por imagem erra de 3 a 6 (ADR 0004).
 */
export const LIMITE_SEM_TOM_PADRAO = 7;

const MAX_ALTERNATIVAS = 2;

const CONFIANCA = {
  alta: { maxDeltaE: 2.5, minCorDeReferencia: 0.7, minSubtom: 1 },
  media: { maxDeltaE: 5, minCorDeReferencia: 0.4, minSubtom: 0.6 },
} as const;

/** Uma base que a Cliente já usa: a Linha (pelo nome que ela reconhece) e o Tom. */
export type Ancora = { nomeDaLinha: string; tom: Tom };

export type OpcoesDoMatch = {
  /** L* que a cor de swatch escurece na pele (padrão 9). */
  escurecimentoSwatch?: number;
  /** ΔE2000 acima do qual a Linha não tem Tom para ela (padrão 7). */
  limiteSemTom?: number;
};

export type TomComDistancia = { tom: Tom; deltaE: number };
export type Alternativa = TomComDistancia & { motivo: string };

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

type Candidato = TomComDistancia & { lab: Lab; compatibilidade: number; custo: number };

/** Ordem total e estável: custo, depois distância, depois id. */
function compararCandidatos(x: Candidato, y: Candidato): number {
  return x.custo - y.custo || x.deltaE - y.deltaE || (x.tom.id < y.tom.id ? -1 : x.tom.id > y.tom.id ? 1 : 0);
}

function confiancaDe(c: Candidato, ancora: Tom): Confianca {
  const corDeReferencia = Math.min(ancora.cor.confianca, c.tom.cor.confianca);
  for (const nivel of ["alta", "media"] as const) {
    const regra = CONFIANCA[nivel];
    if (
      c.deltaE <= regra.maxDeltaE &&
      corDeReferencia >= regra.minCorDeReferencia &&
      c.compatibilidade >= regra.minSubtom
    ) {
      return nivel;
    }
  }
  return "baixa";
}

function motivoSemTom(ancora: Lab, candidatos: Candidato[]): MotivoSemTom {
  const claridades = candidatos.map((c) => c.lab.l);
  if (ancora.l < Math.min(...claridades)) return "ancora_mais_escura";
  if (ancora.l > Math.max(...claridades)) return "ancora_mais_clara";
  return "cor_distante";
}

/**
 * Recomenda o Tom da Linha mais próximo em cor (ΔE2000 sobre a cor na pele) da Âncora, pesando a
 * compatibilidade de Subtom. Sem tom quando até o Tom mais próximo passa do limite.
 */
export function recomendarPorAncora(ancora: Ancora, linha: Linha, opcoes: OpcoesDoMatch = {}): Recomendacao {
  if (linha.tons.length === 0) throw new Error("linha_sem_tons");
  const escurecimento = opcoes.escurecimentoSwatch ?? ESCURECIMENTO_SWATCH_PADRAO;
  const limite = opcoes.limiteSemTom ?? LIMITE_SEM_TOM_PADRAO;
  const labDaAncora = corNaPele(ancora.tom.cor, escurecimento);
  const nomeDaAncora = `${ancora.nomeDaLinha} ${ancora.tom.codigo}`;

  const candidatos: Candidato[] = linha.tons.map((tom) => {
    const lab = corNaPele(tom.cor, escurecimento);
    const deltaE = deltaE2000(labDaAncora, lab);
    const compatibilidade = COMPATIBILIDADE_DE_SUBTOM[ancora.tom.subtom][tom.subtom];
    return { tom, lab, deltaE, compatibilidade, custo: deltaE + PENALIDADE_DE_SUBTOM * (1 - compatibilidade) };
  });

  const dentro = candidatos.filter((c) => c.deltaE <= limite).sort(compararCandidatos);
  const [escolhido, ...resto] = dentro;
  if (!escolhido) {
    const porDistancia = (x: Candidato, y: Candidato) => x.deltaE - y.deltaE || compararCandidatos(x, y);
    const maisProximo = candidatos.reduce((melhor, c) => (porDistancia(c, melhor) < 0 ? c : melhor));
    const motivo = motivoSemTom(labDaAncora, candidatos);
    return {
      tipo: "sem_tom",
      motivo,
      porque: porqueSemTom(nomeDaAncora, motivo),
      maisProximo: { tom: maisProximo.tom, deltaE: maisProximo.deltaE },
    };
  }

  const ladoDoEscolhido = { lab: escolhido.lab, subtom: escolhido.tom.subtom };
  return {
    tipo: "tom",
    tom: escolhido.tom,
    deltaE: escolhido.deltaE,
    confianca: confiancaDe(escolhido, ancora.tom),
    porque: porqueDaAncora(nomeDaAncora, { lab: labDaAncora, subtom: ancora.tom.subtom }, ladoDoEscolhido),
    alternativas: resto.slice(0, MAX_ALTERNATIVAS).map((c) => ({
      tom: c.tom,
      deltaE: c.deltaE,
      motivo: motivoDaAlternativa({ lab: c.lab, subtom: c.tom.subtom }, ladoDoEscolhido),
    })),
  };
}
