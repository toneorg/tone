// Contratos das rotas do painel (RF-801, issue #27): `GET /v1/painel/lojas` e a equipe da Loja
// (`/v1/painel/equipe`). Autenticação pela sessão do Supabase Auth (Lojista ou Admin tone); a Loja
// vem de `?loja={slug}`, que pode faltar quando o Lojista só tem uma.
import { z } from "zod";

/** Estado da Loja (coluna `lojas.status`). */
export const StatusLoja = z.enum(["onboarding", "ativa", "pausada", "encerrada"]);
export type StatusLoja = z.infer<typeof StatusLoja>;

export const LojaDoPainel = z.object({ slug: z.string(), nome: z.string(), status: StatusLoja });
export type LojaDoPainel = z.infer<typeof LojaDoPainel>;

/**
 * `GET /v1/painel/lojas`: as Lojas que o usuário pode abrir, por nome. Lojista: as dele (pode ser
 * nenhuma). Admin tone: todas.
 */
export const RespostaLojasDoPainel = z.object({ admin: z.boolean(), lojas: z.array(LojaDoPainel) });
export type RespostaLojasDoPainel = z.infer<typeof RespostaLojasDoPainel>;

/** E-mail como o Supabase Auth guarda: sem espaços nas pontas e em minúsculas. */
export const EmailDaEquipe = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** `POST /v1/painel/equipe`: convida alguém para a equipe da Loja. */
export const CorpoConvite = z.object({ email: EmailDaEquipe }).strict();
export type CorpoConvite = z.infer<typeof CorpoConvite>;

export const MembroDaEquipe = z.object({
  /** `auth.users.id`. */
  id: z.string(),
  email: z.string(),
  /** Quando entrou na equipe desta Loja (ISO 8601). */
  desde: z.string(),
  /** Já entrou no painel alguma vez (aceitou o convite). */
  ja_entrou: z.boolean(),
  /** É quem está pedindo. */
  voce: z.boolean(),
});
export type MembroDaEquipe = z.infer<typeof MembroDaEquipe>;

/** `GET /v1/painel/equipe`: os Lojistas da Loja, do mais antigo ao mais novo. */
export const RespostaEquipe = z.object({ membros: z.array(MembroDaEquipe) });
export type RespostaEquipe = z.infer<typeof RespostaEquipe>;

/**
 * `POST /v1/painel/equipe` → 201 com o membro. `convite_enviado`: a pessoa ainda não tinha conta e
 * recebeu o e-mail de convite; `false` quando já tinha (ela entra direto, com o mesmo e-mail).
 */
export const RespostaConvite = z.object({ membro: MembroDaEquipe, convite_enviado: z.boolean() });
export type RespostaConvite = z.infer<typeof RespostaConvite>;
