// Contratos da Pergunta de acerto (RF-601 a RF-606, docs/arquitetura.md, "Pergunta de acerto"): o
// que o cartão do loader (#25) pede e manda em `/v1/lojas/{loja}/acerto…`. A API valida a entrada
// com estes esquemas; a saída segue os mesmos tipos.
//
// Fluxo do cartão: a cada página, `GET acerto/pendente`; com 200, mostra o cartão e manda
// `acao: "exibida"`; um toque numa resposta manda `acao: "respondida"`; o X manda `acao: "fechada"`.
// 404 `acerto_nao_encontrado` (o caso comum) não mostra nada e vem com cache privado de 1 hora.
import { RESPOSTAS_DE_ACERTO_NO_BANCO, type RespostaDeAcertoNoBanco } from "@tone/engine";
import { z } from "zod";
import { IdCliente, IdVisitante, LinhaPublica, TomPublico } from "./runtime.ts";

/**
 * As respostas de um toque (RF-604), na ordem do cartão. O Tom "mais claro" ou "mais escuro" é o
 * Tom comprado comparado à pele dela: `mais_claro` = "Mais clara que minha pele".
 * - `certo`: Ficou certo
 * - `mais_claro`: Mais clara que minha pele
 * - `mais_escuro`: Mais escura que minha pele
 * - `subtom_amarelado` / `subtom_rosado` / `subtom_acinzentado`: Subtom estranho
 * - `ainda_nao_usei`: Ainda não usei (a pergunta volta em 7 dias, dentro da janela)
 */
export const OPCOES_DE_ACERTO = Object.keys(RESPOSTAS_DE_ACERTO_NO_BANCO) as [
  RespostaDeAcertoNoBanco,
  ...RespostaDeAcertoNoBanco[],
];
export const OpcaoDeAcerto = z.enum(OPCOES_DE_ACERTO);
export type OpcaoDeAcerto = z.infer<typeof OpcaoDeAcerto>;

// ── GET /v1/lojas/{loja}/acerto/pendente?visitante=&cliente= ─────────────────

/**
 * Quem pergunta. `cliente` (id da cliente logada) é aceito e ainda não acha Pedido: o id cru é
 * adivinhável e mostraria o Tom que outra pessoa comprou. Achar pela cliente logada (RF-602) espera
 * o id assinado pela Loja, como o Perfil. Hoje vale o Visitante do Pedido (`_tone_vid` ou cookie).
 */
export const ConsultaAcertoPendente = z.object({ visitante: IdVisitante, cliente: IdCliente.optional() });
export type ConsultaAcertoPendente = z.infer<typeof ConsultaAcertoPendente>;

/**
 * A Pergunta de acerto pendente, no máximo uma: o item do Pedido atribuído com a Linha e o Tom que
 * ela comprou. O cartão diz "Como ficou a {linha.nome} no tom {tom.codigo}?" com a foto do Tom
 * (`tom.swatch_url`, senão `tom.hex`). Grupo de controle nunca recebe.
 */
export const RespostaAcertoPendente = z.object({
  /** Id do item do Pedido: vai em `POST acerto`. */
  item: z.uuid(),
  linha: LinhaPublica,
  tom: TomPublico,
});
export type RespostaAcertoPendente = z.infer<typeof RespostaAcertoPendente>;

// ── POST /v1/lojas/{loja}/acerto ─────────────────────────────────────────────

const AcaoBase = z.object({ visitante: IdVisitante, cliente: IdCliente.optional(), item: z.uuid() });

/**
 * O que aconteceu com o cartão → 204. Item que não está pendente para este Visitante → 404
 * `acerto_nao_encontrado`. Aceita `text/plain` (sendBeacon).
 * - `exibida`: o cartão apareceu. Conta uma exibição (máximo 2 por Pedido); outra em menos de 12 h é
 *   a mesma visita e não conta, e o cartão segue pendente nas páginas dessa visita.
 * - `fechada`: ela fechou o cartão; o Pedido não pergunta mais (RF-605).
 * - `respondida`: grava a resposta, corrige o Perfil, grava a evidência Âncora→Tom (RF-606).
 */
export const AcaoNoAcerto = z.discriminatedUnion("acao", [
  AcaoBase.extend({ acao: z.literal("exibida") }),
  AcaoBase.extend({ acao: z.literal("fechada") }),
  AcaoBase.extend({ acao: z.literal("respondida"), resposta: OpcaoDeAcerto }),
]);
export type AcaoNoAcerto = z.infer<typeof AcaoNoAcerto>;
