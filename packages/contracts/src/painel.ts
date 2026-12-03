// Contratos das rotas do painel (RF-801, issue #27): `GET /v1/painel/lojas` e a equipe da Loja
// (`/v1/painel/equipe`). Autenticação pela sessão do Supabase Auth (Lojista ou Admin tone); a Loja
// vem de `?loja={slug}`, que pode faltar quando o Lojista só tem uma.
import { z } from "zod";
import { SlugLoja } from "./api.ts";

/** Estado da Loja (coluna `lojas.status`). */
export const StatusLoja = z.enum(["onboarding", "ativa", "pausada", "encerrada"]);
export type StatusLoja = z.infer<typeof StatusLoja>;

export const LojaDoPainel = z.object({ slug: SlugLoja, nome: z.string(), status: StatusLoja });
export type LojaDoPainel = z.infer<typeof LojaDoPainel>;

/**
 * `GET /v1/painel/lojas`: as Lojas que o usuário pode abrir, por nome. Lojista: as dele (pode ser
 * nenhuma). Admin tone: todas.
 */
export const RespostaLojasDoPainel = z.object({ admin: z.boolean(), lojas: z.array(LojaDoPainel) });
export type RespostaLojasDoPainel = z.infer<typeof RespostaLojasDoPainel>;

/**
 * `GET /v1/painel/loja?loja=`: a Loja aberta, para o cabeçalho do painel. `pode_trocar`: o usuário
 * abre outras Lojas (Admin tone, ou Lojista de mais de uma).
 */
export const RespostaLojaDoPainel = z.object({
  loja: LojaDoPainel,
  pode_trocar: z.boolean(),
  /** Admin tone (vê as seções de Configuração e Catálogo, #31). */
  admin: z.boolean(),
});
export type RespostaLojaDoPainel = z.infer<typeof RespostaLojaDoPainel>;

/** E-mail como o Supabase Auth guarda: sem espaços nas pontas e em minúsculas. */
export const EmailDaEquipe = z.string().trim().toLowerCase().pipe(z.email().max(254));

/** `POST /v1/painel/equipe`: convida alguém para a equipe da Loja. */
export const CorpoConvite = z.object({ email: EmailDaEquipe }).strict();
export type CorpoConvite = z.infer<typeof CorpoConvite>;

export const MembroDaEquipe = z.object({
  /** `auth.users.id`. */
  id: z.uuid(),
  email: z.string(),
  /** Quando entrou na equipe desta Loja (ISO 8601). */
  desde: z.iso.datetime(),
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
 * `POST /v1/painel/equipe` → 201 com o membro. A resposta é a mesma tenha a pessoa conta ou não (não
 * revela quem tem conta na tone); ela recebe um e-mail nos dois casos.
 */
export const RespostaConvite = z.object({ membro: MembroDaEquipe });
export type RespostaConvite = z.infer<typeof RespostaConvite>;
