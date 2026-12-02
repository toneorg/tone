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
  "corpo_grande_demais",
  "limite_de_requisicoes",
  "erro_interno",
  "indisponivel",
]);
export type CodigoErro = z.infer<typeof CodigoErro>;

/** Corpo de toda resposta de erro. `request_id` é o mesmo do cabeçalho `X-Request-Id` e dos logs. */
export const RespostaErro = z.object({
  erro: CodigoErro,
  request_id: z.string(),
});
export type RespostaErro = z.infer<typeof RespostaErro>;
