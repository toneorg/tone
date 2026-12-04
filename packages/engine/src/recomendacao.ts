// Recomendação: Âncora → Tom (RF-301, RF-303, RF-304). Determinístico: mesma entrada, mesma saída,
// qualquer que seja a ordem dos Tons na Linha.
// Matriz de compatibilidade de Subtom adaptada de toneorg/widget@542cd9e:core/match.ts.
import { corNaPele, deltaE2000 } from "./cor.ts";
import { type LadoDaComparacao, motivoDaAlternativa, porqueDaAncora, porqueSemTom } from "./porque.ts";
import type {
  AjusteDoPerfil,
  Ancora,
  Confianca,
  Lab,
  Linha,
  MotivoSemTom,
  Recomendacao,
  Subtom,
  Tom,
  TomComDistancia,
} from "./tipos.ts";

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

/** Da mais alta para a mais baixa; quem não cumpre nenhuma regra fica com Confiança baixa. */
const REGRAS_DE_CONFIANCA: readonly {
  nivel: Exclude<Confianca, "baixa">;
  maxDeltaE: number;
  minCorDeReferencia: number;
  minSubtom: number;
}[] = [
  { nivel: "alta", maxDeltaE: 2.5, minCorDeReferencia: 0.7, minSubtom: 1 },
  { nivel: "media", maxDeltaE: 5, minCorDeReferencia: 0.4, minSubtom: 0.6 },
];

export type OpcoesDaRecomendacao = {
  /** L* que a cor de swatch escurece na pele (padrão 9). */
  escurecimentoSwatch?: number;
  /** ΔE2000 acima do qual a Linha não tem Tom para ela (padrão 7). */
  limiteSemTom?: number;
  /** Correção do Perfil vinda das Perguntas de acerto: desloca o alvo a partir da Âncora. */
  ajuste?: AjusteDoPerfil;
};

type Candidato = TomComDistancia & { lado: LadoDaComparacao; compatibilidade: number; custo: number };

/** Desempate final de qualquer ordenação de Tons, para o resultado não depender da ordem de entrada. */
export const compararPorId = (x: Tom, y: Tom): number => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);

/** Ordem total e estável: custo, depois distância, depois id. */
function compararCandidatos(x: Candidato, y: Candidato): number {
  return x.custo - y.custo || x.deltaE - y.deltaE || compararPorId(x.tom, y.tom);
}

function confiancaDe(c: Candidato, ancora: Tom): Confianca {
  const corDeReferencia = Math.min(ancora.cor.confianca, c.tom.cor.confianca);
  const regra = REGRAS_DE_CONFIANCA.find(
    (r) => c.deltaE <= r.maxDeltaE && corDeReferencia >= r.minCorDeReferencia && c.compatibilidade >= r.minSubtom,
  );
  return regra?.nivel ?? "baixa";
}

function motivoSemTom(ancora: Lab, candidatos: Candidato[]): MotivoSemTom {
  const claridades = candidatos.map((c) => c.lado.lab.l);
  if (ancora.l < Math.min(...claridades)) return "ancora_mais_escura";
  if (ancora.l > Math.max(...claridades)) return "ancora_mais_clara";
  return "cor_distante";
}

/**
 * Recomenda o Tom da Linha mais próximo em cor (ΔE2000 sobre a cor na pele) da Âncora, pesando a
 * compatibilidade de Subtom. Sem tom quando até o Tom mais próximo passa do limite. Com `ajuste`, o
 * alvo é a Âncora deslocada em L* e, se for o caso, com outro Subtom; o porquê segue comparando com
 * a Âncora de verdade.
 */
export function recomendarPorAncora(ancora: Ancora, linha: Linha, opcoes: OpcoesDaRecomendacao = {}): Recomendacao {
  if (linha.tons.length === 0) throw new Error("linha_sem_tons");
  const { escurecimentoSwatch } = opcoes;
  const limite = opcoes.limiteSemTom ?? LIMITE_SEM_TOM_PADRAO;
  const ladoDaAncora = { lab: corNaPele(ancora.tom.cor, escurecimentoSwatch), subtom: ancora.tom.subtom };
  const nomeDaAncora = `${ancora.nomeDaLinha} ${ancora.tom.codigo}`;
  const alvo = {
    lab: { ...ladoDaAncora.lab, l: ladoDaAncora.lab.l + (opcoes.ajuste?.deltaL ?? 0) },
    subtom: opcoes.ajuste?.subtom ?? ladoDaAncora.subtom,
  };

  const candidatos: Candidato[] = linha.tons.map((tom) => {
    const lado = { lab: corNaPele(tom.cor, escurecimentoSwatch), subtom: tom.subtom };
    const deltaE = deltaE2000(alvo.lab, lado.lab);
    const compatibilidade = COMPATIBILIDADE_DE_SUBTOM[alvo.subtom][tom.subtom];
    return { tom, lado, deltaE, compatibilidade, custo: deltaE + PENALIDADE_DE_SUBTOM * (1 - compatibilidade) };
  });

  const dentro = candidatos.filter((c) => c.deltaE <= limite).sort(compararCandidatos);
  const [escolhido, ...resto] = dentro;
  if (!escolhido) {
    const porDistancia = (x: Candidato, y: Candidato) => x.deltaE - y.deltaE || compararCandidatos(x, y);
    const maisProximo = candidatos.reduce((melhor, c) => (porDistancia(c, melhor) < 0 ? c : melhor));
    const motivo = motivoSemTom(alvo.lab, candidatos);
    return {
      tipo: "sem_tom",
      motivo,
      porque: porqueSemTom(
        nomeDaAncora,
        motivo,
        alvo.lab.l !== ladoDaAncora.lab.l || alvo.subtom !== ladoDaAncora.subtom,
      ),
      maisProximo: { tom: maisProximo.tom, deltaE: maisProximo.deltaE },
    };
  }

  return {
    tipo: "tom",
    tom: escolhido.tom,
    deltaE: escolhido.deltaE,
    confianca: confiancaDe(escolhido, ancora.tom),
    porque: porqueDaAncora(nomeDaAncora, ladoDaAncora, escolhido.lado),
    alternativas: resto.slice(0, MAX_ALTERNATIVAS).map((c) => ({
      tom: c.tom,
      deltaE: c.deltaE,
      motivo: motivoDaAlternativa(c.lado, escolhido.lado),
    })),
  };
}
