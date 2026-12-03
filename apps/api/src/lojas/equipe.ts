// Equipe da Loja (RF-801, issue #27). A API conecta como dona das tabelas: quem pode mexer em qual
// Loja já foi decidido na rota (`exigirLojaDaSessao`, a mesma regra do RLS). Os e-mails vêm de
// `auth.users`, que o papel `authenticated` não lê.
import type { MembroDaEquipe } from "@tone/contracts";
import type { Sql } from "../banco.ts";

/** Membro como o banco guarda; `voce` é da rota, que sabe quem pede. */
export type Membro = Omit<MembroDaEquipe, "voce">;

export type RepositorioEquipe = {
  /** Lojistas da Loja, do mais antigo ao mais novo. */
  membros(loja: string): Promise<Membro[]>;
  /** Um Lojista da Loja, se está na equipe. */
  membro(loja: string, conta: string): Promise<Membro | null>;
  /** Id da conta com esse e-mail (já normalizado), se existe. */
  contaPorEmail(email: string): Promise<string | null>;
  /** Põe a conta na equipe da Loja. `false` se ela já estava. */
  adicionar(loja: string, conta: string): Promise<boolean>;
  /** Tira a conta da equipe da Loja (a conta continua existindo). `false` se ela não estava. */
  remover(loja: string, conta: string): Promise<boolean>;
};

type LinhaMembro = { id: string; email: string | null; desde: Date; ja_entrou: boolean };

const paraMembro = (m: LinhaMembro): Membro => ({
  id: m.id,
  email: m.email ?? "",
  desde: m.desde.toISOString(),
  ja_entrou: m.ja_entrou,
});

export function repositorioEquipe(sql: Sql): RepositorioEquipe {
  // Função: cada consulta leva o próprio fragmento.
  const selecionarMembros = () => sql`
    select u.id, u.email, ul.criado_em as desde, u.last_sign_in_at is not null as ja_entrou
    from public.usuarios_loja ul join auth.users u on u.id = ul.user_id`;

  return {
    async membros(loja) {
      return (
        await sql<LinhaMembro[]>`${selecionarMembros()} where ul.loja_id = ${loja} order by ul.criado_em, u.email`
      ).map(paraMembro);
    },

    async membro(loja, conta) {
      const [m] = await sql<LinhaMembro[]>`${selecionarMembros()} where ul.loja_id = ${loja} and ul.user_id = ${conta}`;
      return m ? paraMembro(m) : null;
    },

    async contaPorEmail(email) {
      const [conta] = await sql<{ id: string }[]>`
        select id from auth.users where lower(email) = ${email} order by created_at limit 1`;
      return conta?.id ?? null;
    },

    async adicionar(loja, conta) {
      const r = await sql`
        insert into public.usuarios_loja (user_id, loja_id) values (${conta}, ${loja}) on conflict do nothing`;
      return r.count === 1;
    },

    async remover(loja, conta) {
      const r = await sql`delete from public.usuarios_loja where loja_id = ${loja} and user_id = ${conta}`;
      return r.count === 1;
    },
  };
}
