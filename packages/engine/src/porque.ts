// Templates do porquê (ADR 0002: o texto sai de templates, nunca de LLM).
// Frases curtas, PT-BR, falando da base ("a sua Fit Me 220, que é um pouco mais clara").
import { matiz } from "./cor.ts";
import type { DistribuicaoDeSubtom, Lab, MotivoSemTom, MotivoSemTomDoQuiz, Subtom, Tom } from "./tipos.ts";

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

type Clareza = { tipo: "igual" } | { tipo: "diferente"; sentido: "clara" | "escura"; forte: boolean };
type Temperatura =
  | { tipo: "igual" }
  | { tipo: "eixo"; sentido: "quente" | "fria"; forte: boolean }
  | { tipo: "oliva"; subtom: Subtom };

function clareza(de: LadoDaComparacao, para: LadoDaComparacao): Clareza {
  const dL = de.lab.l - para.lab.l;
  if (Math.abs(dL) < MESMA_CLAREZA_L) return { tipo: "igual" };
  return { tipo: "diferente", sentido: dL > 0 ? "clara" : "escura", forte: Math.abs(dL) >= BEM_MAIS_CLARA_L };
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

const intensidade = (forte: boolean, qualidade: string) => `${forte ? "" : "um pouco "}mais ${qualidade}`;

/**
 * Porquê de uma Recomendação por Âncora: como a base que ela usa se compara ao Tom indicado.
 * Ex.: "Baseado na sua Fit Me 220, que é um pouco mais quente."
 */
export function porqueDaAncora(nomeDaAncora: string, ancora: LadoDaComparacao, tom: LadoDaComparacao): string {
  const c = clareza(ancora, tom);
  const t = temperatura(ancora, tom);
  const qualidades: string[] = [];
  if (c.tipo === "diferente") qualidades.push(intensidade(c.forte, c.sentido));
  if (t.tipo === "eixo") qualidades.push(intensidade(t.forte, t.sentido));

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
  if (c.tipo === "diferente") return `Se você prefere mais ${c.sentido === "clara" ? "claro" : "escuro"}.`;
  if (alternativa.subtom !== recomendado.subtom) return `Se você prefere um subtom ${alternativa.subtom}.`;
  const t = temperatura(alternativa, recomendado);
  if (t.tipo === "eixo") return `Se você prefere um pouco mais ${t.sentido === "quente" ? "quente" : "frio"}.`;
  return "Também pode servir.";
}

/** Porquê do Sem tom (RF-303): dizer com clareza, sem forçar um Tom. */
export function porqueSemTom(nomeDaAncora: string, motivo: MotivoSemTom, perfilCorrigido = false): string {
  if (perfilCorrigido) {
    return "Considerando o que você contou depois da compra, esta base não tem um tom próximo o suficiente para você.";
  }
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

/** Subtom citado no porquê do Quiz quando os dois Tons o têm e ele é claramente o mais provável. */
const MIN_SUBTOM_NO_PORQUE = 0.45;

/** Porquê dos 2 Tons do Quiz (RF-302). */
export function porqueDoQuiz(a: Tom, b: Tom, subtons: DistribuicaoDeSubtom): string {
  const base = `Pelas suas respostas, o ${a.codigo} e o ${b.codigo} são os mais prováveis nesta base`;
  const mesmo = a.subtom === b.subtom && subtons[a.subtom] >= MIN_SUBTOM_NO_PORQUE;
  return mesmo ? `${base}, os dois de subtom ${a.subtom}.` : `${base}.`;
}

const PORQUE_SEM_TOM_DO_QUIZ: Record<MotivoSemTomDoQuiz, string> = {
  linha_toda_mais_clara: "Pelas suas respostas, esta base não tem um tom para você: os tons dela são mais claros.",
  linha_toda_mais_escura: "Pelas suas respostas, esta base não tem um tom para você: os tons dela são mais escuros.",
  linha_com_um_tom: "Esta base tem um tom só, e pelas suas respostas não dá para garantir que ele é o seu.",
};

export const porqueSemTomDoQuiz = (motivo: MotivoSemTomDoQuiz): string => PORQUE_SEM_TOM_DO_QUIZ[motivo];
