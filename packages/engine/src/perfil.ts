// Perfil: correção pela Pergunta de acerto (RF-606) e Recomendação a partir do Perfil.

import { recomendarPorQuiz } from "./quiz.ts";
import { type OpcoesDaRecomendacao, recomendarPorAncora } from "./recomendacao.ts";
import type { AjusteDoPerfil, Linha, Perfil, RecomendacaoDoPerfil, RespostaDeAcerto, Subtom, Tom } from "./tipos.ts";

export const AJUSTE_NULO: AjusteDoPerfil = { deltaL: 0, subtom: null };

// Valores iniciais, a calibrar com as próprias Perguntas de acerto.

/** Quanto cada "mais clara"/"mais escura" desloca o alvo, em L*. Perto do passo entre Tons vizinhos. */
export const PASSO_DE_CORRECAO_L = 3;
/** Teto do deslocamento acumulado, para respostas repetidas não levarem o alvo para longe da Âncora. */
export const MAX_CORRECAO_L = 9;

/** Um passo para o frio, ou para o quente, a partir do Subtom do Tom que ela comprou. */
const MAIS_FRIO: Record<Subtom, Subtom> = { quente: "neutro", neutro: "frio", frio: "frio", oliva: "neutro" };
const MAIS_QUENTE: Record<Subtom, Subtom> = { frio: "neutro", neutro: "quente", quente: "quente", oliva: "quente" };

const limitar = (x: number) => Math.max(-MAX_CORRECAO_L, Math.min(MAX_CORRECAO_L, x));

/**
 * Corrige o Perfil com a resposta da Pergunta de acerto sobre o Tom que ela comprou por Recomendação.
 * "Mais clara que minha pele" desloca a estimativa para mais escuro; "mais escura", para mais claro;
 * Subtom estranho passa a buscar um Subtom um passo para o outro lado (amarelado → mais frio; rosado
 * ou acinzentado → mais quente). "Ficou certo" e "ainda não usei" não mudam o Perfil.
 */
export function corrigirPerfil(perfil: Perfil, resposta: RespostaDeAcerto, tomComprado: Tom): Perfil {
  const { ajuste } = perfil;
  switch (resposta.tipo) {
    case "mais_clara":
      return { ...perfil, ajuste: { ...ajuste, deltaL: limitar(ajuste.deltaL - PASSO_DE_CORRECAO_L) } };
    case "mais_escura":
      return { ...perfil, ajuste: { ...ajuste, deltaL: limitar(ajuste.deltaL + PASSO_DE_CORRECAO_L) } };
    case "subtom_estranho": {
      const passo = resposta.como === "amarelado" ? MAIS_FRIO : MAIS_QUENTE;
      return { ...perfil, ajuste: { ...ajuste, subtom: passo[tomComprado.subtom] } };
    }
    case "ficou_certo":
    case "ainda_nao_usei":
      return perfil;
  }
}

/**
 * Valores da coluna `acertos.resposta` (supabase/migrations/*_pedidos_e_acerto.sql) para cada
 * resposta da Pergunta de acerto. O banco guarda texto plano; o motor, a união com o "como" do
 * Subtom. Um só lugar faz a tradução, para a API não inventar a sua.
 */
export const RESPOSTAS_DE_ACERTO_NO_BANCO = {
  certo: { tipo: "ficou_certo" },
  mais_claro: { tipo: "mais_clara" },
  mais_escuro: { tipo: "mais_escura" },
  subtom_amarelado: { tipo: "subtom_estranho", como: "amarelado" },
  subtom_rosado: { tipo: "subtom_estranho", como: "rosado" },
  subtom_acinzentado: { tipo: "subtom_estranho", como: "acinzentado" },
  ainda_nao_usei: { tipo: "ainda_nao_usei" },
} as const satisfies Record<string, RespostaDeAcerto>;

export type RespostaDeAcertoNoBanco = keyof typeof RESPOSTAS_DE_ACERTO_NO_BANCO;

/** A resposta guardada em `acertos.resposta`, ou nula quando o texto não é uma resposta conhecida. */
export function respostaDeAcertoDoBanco(valor: string): RespostaDeAcerto | null {
  return Object.hasOwn(RESPOSTAS_DE_ACERTO_NO_BANCO, valor)
    ? RESPOSTAS_DE_ACERTO_NO_BANCO[valor as RespostaDeAcertoNoBanco]
    : null;
}

/** O valor de `acertos.resposta` para uma resposta da Pergunta de acerto. */
export function respostaDeAcertoParaBanco(resposta: RespostaDeAcerto): RespostaDeAcertoNoBanco {
  switch (resposta.tipo) {
    case "ficou_certo":
      return "certo";
    case "mais_clara":
      return "mais_claro";
    case "mais_escura":
      return "mais_escuro";
    case "subtom_estranho":
      return `subtom_${resposta.como}`;
    case "ainda_nao_usei":
      return "ainda_nao_usei";
  }
}

/** Recomendação para um Perfil: pela Âncora quando houver, senão pelo Quiz; sempre com o ajuste. */
export function recomendarParaPerfil(
  perfil: Perfil,
  linha: Linha,
  opcoes: Omit<OpcoesDaRecomendacao, "ajuste"> = {},
): RecomendacaoDoPerfil {
  const comAjuste = { ...opcoes, ajuste: perfil.ajuste };
  if (perfil.ancora) return { via: "ancora", recomendacao: recomendarPorAncora(perfil.ancora, linha, comAjuste) };
  if (perfil.quiz) return { via: "quiz", recomendacao: recomendarPorQuiz(perfil.quiz, linha, comAjuste) };
  throw new Error("perfil_sem_ancora_nem_quiz");
}
