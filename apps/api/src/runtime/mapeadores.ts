// Tradução entre as linhas do banco e os tipos do motor (@tone/engine), num lugar só (#47, item 5):
// `tons` → `Tom`, `perfis.correcoes` → `AjusteDoPerfil`, Recomendação → `recomendacoes`.
// Sem I/O: as consultas ficam em dados.ts.
import type { TomPublico } from "@tone/contracts";
import {
  AJUSTE_NULO,
  type AjusteDoPerfil,
  type Confianca,
  corrigirPerfil,
  type Linha,
  ORIGENS_DA_COR,
  type OrigemDaCor,
  type Perfil,
  type RecomendacaoDoPerfil,
  type RespostaDeAcerto,
  type RespostaDeAcertoNoBanco,
  respostaDeAcertoDoBanco,
  respostaDeAcertoParaBanco,
  SUBTONS,
  type Subtom,
  type Tom,
} from "@tone/engine";

/** Uma linha de `public.tons` como as consultas do runtime devolvem (json, números já como número). */
export type TomDoBanco = {
  id: string;
  codigo: string;
  nome: string | null;
  posicao: number;
  profundidade: number | null;
  subtom: string | null;
  lab_l: number | null;
  lab_a: number | null;
  lab_b: number | null;
  hex: string | null;
  cor_origem: string | null;
  cor_confianca: number | null;
  swatch_url: string | null;
};

/**
 * Subtom de um Tom ainda sem Subtom curado. Neutro é o que menos pesa para um lado na matriz de
 * compatibilidade; a Curadoria de cor completa o valor certo.
 */
export const SUBTOM_SEM_CURADORIA: Subtom = "neutro";

const ehSubtom = (v: string | null): v is Subtom => SUBTONS.includes(v as Subtom);
/** O Subtom curado do Tom, ou o de quem ainda não passou pela Curadoria de cor. */
export const subtomDoBanco = (v: string | null): Subtom => (ehSubtom(v) ? v : SUBTOM_SEM_CURADORIA);
const ehOrigem = (v: string | null): v is OrigemDaCor => ORIGENS_DA_COR.includes(v as OrigemDaCor);

/**
 * O Tom como o motor o usa, ou `null` quando ele ainda não tem Cor de referência (antes da Curadoria
 * de cor): sem cor, o motor não tem como comparar, e o Tom fica fora do cálculo.
 * Sem Profundidade curada, vale `profundidadePorPosicao`; sem confiança da cor, 0 (Confiança baixa).
 */
export function tomDoBanco(t: TomDoBanco, profundidadePorPosicao = 0): Tom | null {
  if (t.lab_l === null || t.lab_a === null || t.lab_b === null || !ehOrigem(t.cor_origem)) return null;
  return {
    id: t.id,
    codigo: t.codigo,
    nome: t.nome ?? t.codigo,
    profundidade: t.profundidade ?? profundidadePorPosicao,
    subtom: subtomDoBanco(t.subtom),
    cor: { lab: { l: t.lab_l, a: t.lab_a, b: t.lab_b }, origem: t.cor_origem, confianca: t.cor_confianca ?? 0 },
  };
}

/** A Linha do motor: só os Tons com Cor de referência, na ordem da Linha. */
export function linhaDoBanco(linha: { id: string; nome: string }, tons: readonly TomDoBanco[]): Linha {
  const ultima = Math.max(1, ...tons.map((t) => t.posicao));
  return {
    id: linha.id,
    nome: linha.nome,
    tons: tons.map((t) => tomDoBanco(t, t.posicao / ultima)).filter((t): t is Tom => t !== null),
  };
}

export function tomPublico(t: TomDoBanco): TomPublico {
  return { id: t.id, codigo: t.codigo, nome: t.nome, hex: t.hex, swatch_url: t.swatch_url };
}

// ── Correções do Perfil ──────────────────────────────────────────────────────

/**
 * Um item de `perfis.correcoes`: a resposta da Pergunta de acerto e o Subtom do Tom que ela comprou,
 * que é o que `corrigirPerfil` precisa para saber para que lado mover o Subtom.
 */
export type CorrecaoNoBanco = { resposta: RespostaDeAcertoNoBanco; subtom: Subtom; em: string };

/** Grava uma resposta da Pergunta de acerto como item de `perfis.correcoes` (rota de acerto). */
export function correcaoParaBanco(
  resposta: RespostaDeAcerto,
  tomComprado: Pick<Tom, "subtom">,
  em: Date,
): CorrecaoNoBanco {
  return { resposta: respostaDeAcertoParaBanco(resposta), subtom: tomComprado.subtom, em: em.toISOString() };
}

/**
 * O ajuste do Perfil a partir de `perfis.correcoes`, aplicando as respostas na ordem em que vieram.
 * Item malformado é ignorado: o jsonb não tem esquema no banco.
 */
export function ajusteDasCorrecoes(correcoes: unknown): AjusteDoPerfil {
  if (!Array.isArray(correcoes)) return AJUSTE_NULO;
  let perfil: Perfil = { ancora: null, quiz: null, ajuste: AJUSTE_NULO };
  for (const item of correcoes) {
    const c = item as Partial<CorrecaoNoBanco> | null;
    const resposta = typeof c?.resposta === "string" ? respostaDeAcertoDoBanco(c.resposta) : null;
    if (!resposta || !ehSubtom(c?.subtom ?? null)) continue;
    // Para corrigir, o motor só lê o Subtom do Tom comprado.
    perfil = corrigirPerfil(perfil, resposta, { subtom: c?.subtom } as Tom);
  }
  return perfil.ajuste;
}

// ── Recomendação → `recomendacoes` ───────────────────────────────────────────

/** As colunas de `recomendacoes` que vêm do resultado do motor. */
export type RecomendacaoNoBanco = {
  entrada: "ancora" | "quiz";
  tom_id: string | null;
  alternativas: string[];
  confianca: Confianca | null;
  sem_tom: boolean;
};

/**
 * Pelo Quiz, os 2 Tons vão como Tom e uma alternativa, com Confiança baixa; Sem tom não guarda Tom
 * nem Confiança (check `recomendacoes_tom_ou_sem_tom`).
 */
export function recomendacaoParaBanco(r: RecomendacaoDoPerfil): RecomendacaoNoBanco {
  const semTom = { entrada: r.via, tom_id: null, alternativas: [], confianca: null, sem_tom: true };
  if (r.via === "ancora") {
    const rec = r.recomendacao;
    if (rec.tipo === "sem_tom") return semTom;
    return {
      entrada: "ancora",
      tom_id: rec.tom.id,
      alternativas: rec.alternativas.map((a) => a.tom.id),
      confianca: rec.confianca,
      sem_tom: false,
    };
  }
  const rec = r.recomendacao;
  if (rec.tipo === "sem_tom") return semTom;
  const [primeiro, segundo] = rec.tons;
  return { entrada: "quiz", tom_id: primeiro.id, alternativas: [segundo.id], confianca: rec.confianca, sem_tom: false };
}
