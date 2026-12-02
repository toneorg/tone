// Recomendação do runtime público (RF-301 a RF-307): monta o Perfil a partir da entrada, chama o
// motor (puro, sem LLM, ADR 0002), procura outra Linha em Sem tom, grava e devolve no formato de
// @tone/contracts. Sem I/O próprio além de `DadosRuntime`.
import type {
  CodigoErro,
  PedidoDeRecomendacao,
  RespostaRecomendacao,
  RespostaVisitante,
  ResultadoDaRecomendacao,
  SeloInline,
} from "@tone/contracts";
import { AJUSTE_NULO, type Perfil, type RecomendacaoDoPerfil, recomendarParaPerfil } from "@tone/engine";
import type { LojaPublica } from "../lojas/repositorio.ts";
import type { AncoraNaLoja, DadosRuntime, LinhaDaLoja, PerfilSalvo, TomNaLoja } from "./dados.ts";
import { ajusteDasCorrecoes, recomendacaoParaBanco } from "./mapeadores.ts";

export type Falha = { erro: CodigoErro; status: 404 };
const falha = (erro: CodigoErro): Falha => ({ erro, status: 404 });

/** O Perfil do motor a partir do que está salvo; `null` se a Âncora sumiu e não há Quiz. */
async function perfilDoMotor(
  dados: DadosRuntime,
  lojaId: string,
  salvo: PerfilSalvo,
): Promise<{ perfil: Perfil; ancora: AncoraNaLoja | null } | null> {
  const ancora = salvo.ancoraTomId ? await dados.ancora(lojaId, salvo.ancoraTomId) : null;
  if (!ancora && !salvo.quiz) return null;
  return {
    perfil: { ancora: ancora?.motor ?? null, quiz: salvo.quiz, ajuste: ajusteDasCorrecoes(salvo.correcoes) },
    ancora,
  };
}

/** Os Tons que a Recomendação indica, o principal primeiro; vazio em Sem tom. */
function tonsIndicados(r: RecomendacaoDoPerfil): string[] {
  const rec = r.recomendacao;
  if (rec.tipo === "sem_tom") return [];
  return rec.tipo === "tom" ? [rec.tom.id] : rec.tons.map((t) => t.id);
}

/** Recomenda numa Linha; Linha sem Tom com Cor de referência não tem o que recomendar. */
function recomendarNaLinha(perfil: Perfil, linha: LinhaDaLoja): RecomendacaoDoPerfil | null {
  return linha.motor.tons.length > 0 ? recomendarParaPerfil(perfil, linha.motor) : null;
}

/**
 * Outra Linha da Loja que tem Tom para ela (RF-303): pela Âncora, a de menor ΔE2000; pelo Quiz, a
 * primeira por nome.
 */
async function outraLinha(dados: DadosRuntime, lojaId: string, perfil: Perfil, atual: string) {
  const candidatas = (await dados.linhasDaLoja(lojaId, { exceto: atual }))
    .map((linha) => ({ linha, r: recomendarNaLinha(perfil, linha) }))
    .flatMap(({ linha, r }) => {
      if (!r || r.recomendacao.tipo === "sem_tom") return [];
      return [{ linha, distancia: r.recomendacao.tipo === "tom" ? r.recomendacao.deltaE : 0 }];
    })
    .sort((x, y) => x.distancia - y.distancia);
  return candidatas[0]?.linha.publica ?? null;
}

function tomDaResposta(linha: LinhaDaLoja, id: string): TomNaLoja {
  const tom = linha.tons.get(id);
  if (!tom) throw new Error("tom_fora_da_linha");
  return tom;
}

async function resultado(
  dados: DadosRuntime,
  lojaId: string,
  perfil: Perfil,
  linha: LinhaDaLoja,
  r: RecomendacaoDoPerfil,
): Promise<ResultadoDaRecomendacao> {
  const rec = r.recomendacao;
  if (rec.tipo === "sem_tom") {
    return {
      tipo: "sem_tom",
      porque: rec.porque,
      outra_linha: await outraLinha(dados, lojaId, perfil, linha.motor.id),
    };
  }
  if (rec.tipo === "tons") {
    const [a, b] = rec.tons;
    return {
      tipo: "tons",
      tons: [tomDaResposta(linha, a.id), tomDaResposta(linha, b.id)],
      confianca: rec.confianca,
      porque: rec.porque,
    };
  }
  return {
    tipo: "tom",
    tom: tomDaResposta(linha, rec.tom.id),
    confianca: rec.confianca,
    porque: rec.porque,
    alternativas: rec.alternativas.map((a) => ({ tom: tomDaResposta(linha, a.tom.id), motivo: a.motivo })),
  };
}

/** `POST /v1/lojas/{loja}/recomendacoes`. */
export async function recomendar(
  dados: DadosRuntime,
  loja: LojaPublica,
  pedido: PedidoDeRecomendacao,
): Promise<RespostaRecomendacao | Falha> {
  const linha = await dados.linhaDaLoja(loja.id, pedido.linha);
  if (!linha || linha.motor.tons.length === 0) return falha("linha_nao_encontrada");

  const { entrada, consentimento } = pedido;
  let perfil: Perfil;
  let ancoraTomId: string | null = null;
  let acaoNoPerfil: Parameters<DadosRuntime["registrarRecomendacao"]>[1]["perfil"] = { acao: "nada" };
  if (entrada.tipo === "ancora") {
    const ancora = await dados.ancora(loja.id, entrada.tom);
    if (!ancora) return falha("ancora_nao_encontrada");
    perfil = { ancora: ancora.motor, quiz: null, ajuste: AJUSTE_NULO };
    // Sem consentimento, nem a Âncora citada fica guardada (RF-201).
    if (consentimento) {
      ancoraTomId = entrada.tom;
      acaoNoPerfil = { acao: "gravar", ancoraTomId: entrada.tom, quiz: null };
    }
  } else if (entrada.tipo === "quiz") {
    perfil = { ancora: null, quiz: entrada.respostas, ajuste: AJUSTE_NULO };
    if (consentimento) acaoNoPerfil = { acao: "gravar", ancoraTomId: null, quiz: entrada.respostas };
  } else {
    // Perfil salvo só existe com consentimento dado antes; usar é renovar a retenção.
    const salvo = await dados.perfil(loja.id, pedido.visitante);
    const doMotor = salvo && (await perfilDoMotor(dados, loja.id, salvo));
    if (!salvo || !doMotor) return falha("perfil_nao_encontrado");
    perfil = doMotor.perfil;
    ancoraTomId = salvo.ancoraTomId;
    acaoNoPerfil = { acao: "renovar", visitante: salvo.visitanteId };
  }

  const r = recomendarParaPerfil(perfil, linha.motor);
  const [principal] = tonsIndicados(r);
  // O resultado sai antes de gravar: falha ao montá-lo não deixa Recomendação cobrada para trás.
  const corpo = await resultado(dados, loja.id, perfil, linha, r);
  const gravada = await dados.registrarRecomendacao(loja, {
    ...recomendacaoParaBanco(r),
    visitante: pedido.visitante,
    cliente: pedido.cliente,
    linha: linha.motor.id,
    ancoraTomId: r.via === "ancora" ? ancoraTomId : null,
    ruptura: principal !== undefined && !tomDaResposta(linha, principal).em_estoque,
    perfil: acaoNoPerfil,
  });

  return {
    id: gravada.id,
    via: r.via,
    resultado: corpo,
    perfil_salvo: acaoNoPerfil.acao !== "nada",
  };
}

/** Os Tons do Selo inline numa Linha (RF-403), calculados na hora; `null` em Sem tom. */
export async function seloDoPerfil(
  dados: DadosRuntime,
  lojaId: string,
  perfil: Perfil,
  linhaId: string,
): Promise<SeloInline | null> {
  const linha = await dados.linhaDaLoja(lojaId, linhaId);
  const r = linha && recomendarNaLinha(perfil, linha);
  if (!linha || !r) return null;
  const tons = tonsIndicados(r).map((id) => {
    const { variante: _v, em_estoque: _e, ...publico } = tomDaResposta(linha, id);
    return publico;
  });
  return tons.length > 0 ? { tons } : null;
}

/** `GET /v1/lojas/{loja}/perfil`: Perfil em vigor (renovado pelo uso) e, com Linha, o Selo inline. */
export async function lerPerfil(dados: DadosRuntime, lojaId: string, quem: { visitante: string; linha?: string }) {
  const salvo = await dados.perfil(lojaId, quem.visitante);
  if (!salvo) return null;
  const doMotor = await perfilDoMotor(dados, lojaId, salvo);
  if (!doMotor) return null;
  const { perfil, ancora } = doMotor;
  const [selo] = await Promise.all([
    quem.linha ? seloDoPerfil(dados, lojaId, perfil, quem.linha) : null,
    dados.renovarPerfil(lojaId, salvo.visitanteId),
  ]);
  return {
    ancora: ancora ? { linha: ancora.linha, tom: ancora.tom } : null,
    quiz: salvo.quiz,
    selo,
  };
}

/**
 * `GET /v1/lojas/{loja}/visitante`: na PDP de um produto mapeado, o grupo gravado do Visitante (a
 * API decide, ADR 0006) e o Selo inline. O Grupo de controle nunca recebe Selo, nem o Perfil é lido
 * para ele. `null` quando o produto não tem Linha mapeada: nada é gravado. Mostrar o Selo é uso do
 * Perfil: renova a retenção de 180 dias, como `GET perfil` (RF-402).
 */
export async function lerVisitante(
  dados: DadosRuntime,
  loja: LojaPublica,
  q: { visitante: string; handle?: string; id?: string },
): Promise<RespostaVisitante | null> {
  const linha = await dados.linhaDoProduto(loja.id, q);
  if (!linha) return null;
  const grupo = await dados.grupoDoVisitante(loja, q.visitante);
  if (grupo === "controle") return { grupo, selo: null };
  const perfil = await lerPerfil(dados, loja.id, { visitante: q.visitante, linha });
  return { grupo, selo: perfil?.selo ?? null };
}
