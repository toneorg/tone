// Contratos HTTP comuns a todas as rotas de apps/api (docs/arquitetura.md, "Rotas da API").
import { z } from "zod";

/** Slug da Loja na URL (`/l/{loja}.js`, `/v1/lojas/{loja}/…`). Mesma regra da coluna `lojas.slug`. */
export const SlugLoja = z.string().regex(/^[a-z0-9][a-z0-9-]{1,62}$/);
export type SlugLoja = z.infer<typeof SlugLoja>;

/** `GET /health`: `ok` (200) quando a API e o banco respondem, `indisponivel` (503) quando não. */
export const RespostaSaude = z.object({
  status: z.enum(["ok", "indisponivel"]),
  /** Commit em produção, ou `dev`. */
  versao: z.string(),
});
export type RespostaSaude = z.infer<typeof RespostaSaude>;

/** Códigos de erro da API. O corpo nunca traz mensagem interna, pilha ou SQL. */
export const CodigoErro = z.enum([
  "requisicao_invalida",
  "nao_autorizado",
  "proibido",
  "origem_nao_permitida",
  "nao_encontrado",
  "loja_nao_encontrada",
  /** Produto sem Linha mapeada (ou Linha inativa): o loader não mostra o Botão. */
  "produto_nao_encontrado",
  /** Linha que não é da Loja, inativa ou sem Tom curado. */
  "linha_nao_encontrada",
  /** Tom da Âncora fora da Biblioteca de âncoras e da Loja, ou sem Cor de referência. */
  "ancora_nao_encontrada",
  /** Sem Perfil salvo (sem consentimento, apagado ou vencido). */
  "perfil_nao_encontrado",
  /** Nenhuma Pergunta de acerto pendente para o Visitante (ou o item não está pendente). */
  "acerto_nao_encontrado",
  /** Devolução por tom de um pedido que a tone não tem nesta Loja. */
  "pedido_nao_encontrado",
  /** Devolução por tom de uma variante ou SKU que não está no pedido. */
  "item_nao_encontrado",
  /** CSV de Devoluções sem cabeçalho reconhecido, vazio ou com linhas demais. */
  "csv_invalido",
  /** Convite para quem já está na equipe da Loja. */
  "ja_na_equipe",
  /** O Lojista tentou tirar a si mesmo da equipe (pediria outro para fazer, e não fica sem acesso por engano). */
  "nao_pode_remover_a_si",
  /** A API não tem a chave do Supabase Auth para criar a conta de quem é convidado. */
  "convite_indisponivel",
  /** Admin tone: já existe uma Loja com esse slug. */
  "slug_em_uso",
  /** Admin tone: publicar (status ativa) uma Loja sem nenhum produto mapeado para Linha ativa. */
  "loja_sem_produto_no_ar",
  /** Admin tone: ligar uma Linha sem nenhum Tom com Cor de referência. */
  "linha_sem_cor",
  /** Admin tone: importar pela Admin API de uma Loja sem o app Shopify instalado (ou que precisa reautorizar). */
  "shopify_nao_instalado",
  /** Admin tone: a loja recusou, não respondeu ou não devolveu um catálogo que a tone lê. */
  "catalogo_indisponivel",
  "corpo_grande_demais",
  "limite_de_requisicoes",
  "erro_interno",
]);
export type CodigoErro = z.infer<typeof CodigoErro>;

/** Corpo de toda resposta de erro. `request_id` é o mesmo do cabeçalho `X-Request-Id` e dos logs. */
export const RespostaErro = z.object({
  erro: CodigoErro,
  request_id: z.string(),
});
export type RespostaErro = z.infer<typeof RespostaErro>;
