// Templates do porquê (ADR 0002: o texto sai de templates, nunca de LLM).
// Frases curtas, PT-BR, falando da base ("a sua Fit Me 220, que é um pouco mais clara").
import { matiz } from "./cor.ts";
import type { Lab, Subtom } from "./tipos.ts";

/** Diferença de L* abaixo da qual duas cores contam como igualmente claras. */
const MESMA_CLAREZA_L = 1.5;
/** A partir desta diferença de L*, sai o "um pouco". */
const BEM_MAIS_CLARA_L = 4;
/** Diferença de matiz, em graus, para dizer que uma cor é mais quente ou mais fria no mesmo Subtom. */
const MESMA_TEMPERATURA_GRAUS = 3;

/** Posição de cada Subtom no eixo frio → quente. Oliva fica fora do eixo. */
const CALOR: Record<Exclude<Subtom, "oliva">, number> = { frio: 0, neutro: 1, quente: 2 };

/** Um lado da comparação: a cor na pele e o Subtom curado. */
export type LadoDaComparacao = { lab: Lab; subtom: Subtom };

type Clareza = "igual" | "um_pouco_mais_clara" | "mais_clara" | "um_pouco_mais_escura" | "mais_escura";
type Temperatura =
  | { tipo: "igual" }
  | { tipo: "eixo"; sentido: "quente" | "fria"; forte: boolean }
  | { tipo: "oliva"; subtom: Subtom };

function clareza(de: LadoDaComparacao, para: LadoDaComparacao): Clareza {
  const dL = de.lab.l - para.lab.l;
  if (Math.abs(dL) < MESMA_CLAREZA_L) return "igual";
  const forte = Math.abs(dL) >= BEM_MAIS_CLARA_L;
  if (dL > 0) return forte ? "mais_clara" : "um_pouco_mais_clara";
  return forte ? "mais_escura" : "um_pouco_mais_escura";
}

function temperatura(de: LadoDaComparacao, para: LadoDaComparacao): Temperatura {
  if (de.subtom !== para.subtom) {
    if (de.subtom === "oliva" || para.subtom === "oliva") return { tipo: "oliva", subtom: de.subtom };
    const passo = CALOR[de.subtom] - CALOR[para.subtom];
    return { tipo: "eixo", sentido: passo > 0 ? "quente" : "fria", forte: Math.abs(passo) > 1 };
  }
  const dh = matiz(de.lab) - matiz(para.lab);
  if (Math.abs(dh) < MESMA_TEMPERATURA_GRAUS) return { tipo: "igual" };
  return { tipo: "eixo", sentido: dh > 0 ? "quente" : "fria", forte: false };
}

const TEXTO_CLAREZA: Record<Exclude<Clareza, "igual">, string> = {
  um_pouco_mais_clara: "um pouco mais clara",
  mais_clara: "mais clara",
  um_pouco_mais_escura: "um pouco mais escura",
  mais_escura: "mais escura",
};

/**
 * Porquê de uma Recomendação por Âncora: como a base que ela usa se compara ao Tom indicado.
 * Ex.: "Baseado na sua Fit Me 220, que é um pouco mais quente."
 */
export function porqueDaAncora(nomeDaAncora: string, ancora: LadoDaComparacao, tom: LadoDaComparacao): string {
  const c = clareza(ancora, tom);
  const t = temperatura(ancora, tom);
  const qualidades: string[] = [];
  if (c !== "igual") qualidades.push(TEXTO_CLAREZA[c]);
  if (t.tipo === "eixo") qualidades.push(`${t.forte ? "" : "um pouco "}mais ${t.sentido}`);

  const partes: string[] = [];
  if (qualidades.length > 0) partes.push(`é ${qualidades.join(" e ")}`);
  if (t.tipo === "oliva") partes.push(`tem subtom ${t.subtom}`);
  const comparacao = partes.length > 0 ? partes.join(" e ") : "tem praticamente a mesma cor";
  return `Baseado na sua ${nomeDaAncora}, que ${comparacao}.`;
}

/**
 * Motivo de uma alternativa, comparada ao Tom recomendado (RF-304: "se você prefere mais claro").
 */
export function motivoDaAlternativa(alternativa: LadoDaComparacao, recomendado: LadoDaComparacao): string {
  const c = clareza(alternativa, recomendado);
  if (c === "um_pouco_mais_clara" || c === "mais_clara") return "Se você prefere mais claro.";
  if (c === "um_pouco_mais_escura" || c === "mais_escura") return "Se você prefere mais escuro.";
  if (alternativa.subtom !== recomendado.subtom) return `Se você prefere um subtom ${alternativa.subtom}.`;
  const t = temperatura(alternativa, recomendado);
  if (t.tipo === "eixo") return `Se você prefere um pouco mais ${t.sentido === "quente" ? "quente" : "frio"}.`;
  return "Também pode servir.";
}

export type MotivoSemTom = "ancora_mais_escura" | "ancora_mais_clara" | "cor_distante";

/** Porquê do Sem tom (RF-303): dizer com clareza, sem forçar um Tom. */
export function porqueSemTom(nomeDaAncora: string, motivo: MotivoSemTom): string {
  const abertura = "Esta base não tem um tom para você.";
  switch (motivo) {
    case "ancora_mais_escura":
      return `${abertura} A sua ${nomeDaAncora} é mais escura que o tom mais escuro dela.`;
    case "ancora_mais_clara":
      return `${abertura} A sua ${nomeDaAncora} é mais clara que o tom mais claro dela.`;
    case "cor_distante":
      return `${abertura} Nenhum tom dela chega perto da cor da sua ${nomeDaAncora}.`;
  }
}
