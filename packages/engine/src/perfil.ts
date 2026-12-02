// Perfil: correção pela Pergunta de acerto (RF-606) e Recomendação a partir do Perfil.
import { type OpcoesDoMatch, recomendarPorAncora } from "./match.ts";
import { recomendarPorQuiz } from "./quiz.ts";
import type {
  AjusteDoPerfil,
  Linha,
  Perfil,
  Recomendacao,
  RecomendacaoPorQuiz,
  RespostaDeAcerto,
  Subtom,
  Tom,
} from "./tipos.ts";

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

/** Recomendação para um Perfil: pela Âncora quando houver, senão pelo Quiz; sempre com o ajuste. */
export function recomendarParaPerfil(
  perfil: Perfil,
  linha: Linha,
  opcoes: Omit<OpcoesDoMatch, "ajuste"> = {},
): Recomendacao | RecomendacaoPorQuiz {
  if (perfil.ancora) return recomendarPorAncora(perfil.ancora, linha, { ...opcoes, ajuste: perfil.ajuste });
  if (perfil.quiz) {
    return recomendarPorQuiz(perfil.quiz, linha, {
      escurecimentoSwatch: opcoes.escurecimentoSwatch,
      ajuste: perfil.ajuste,
    });
  }
  throw new Error("perfil_sem_ancora_nem_quiz");
}
