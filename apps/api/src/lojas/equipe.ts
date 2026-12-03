// Lojas do painel e equipe da Loja (RF-801, issue #27). A API conecta como dona das tabelas: quem
// pode ver o quê já foi decidido na rota (`repositorioAcesso`, a mesma regra do RLS). Os e-mails vêm
// de `auth.users`, que só a API lê.
import type { LojaDoPainel, MembroDaEquipe } from "@tone/contracts";
import type { Sql } from "../banco.ts";

export type RepositorioEquipe = {
  /** Lojas que o usuário abre no painel: Admin tone, todas; Lojista, as dele. Por nome. */
  lojasDoPainel(usuario: string): Promise<{ admin: boolean; lojas: LojaDoPainel[] }>;
  /** Lojistas da Loja, do mais antigo ao mais novo; `voce` marca `usuario`. */
  membros(loja: string, usuario: string): Promise<MembroDaEquipe[]>;
  /** Id da conta com esse e-mail (já normalizado), se existe. */
  contaPorEmail(email: string): Promise<string | null>;
  /** Põe a conta na equipe da Loja. `false` se ela já estava. */
  adicionar(loja: string, conta: string): Promise<boolean>;
  /** Tira a conta da equipe da Loja (a conta continua existindo). `false` se ela não estava. */
  remover(loja: string, conta: string): Promise<boolean>;
};

type LinhaMembro = { id: string; email: string | null; desde: Date; ja_entrou: boolean };

export function repositorioEquipe(sql: Sql): RepositorioEquipe {
  return {
    async lojasDoPainel(usuario) {
      const [{ admin } = { admin: false }] = await sql<{ admin: boolean }[]>`
        select exists (select 1 from public.admins_tone where user_id = ${usuario}) as admin`;
      const lojas = await sql<LojaDoPainel[]>`
        select l.slug, l.nome, l.status from public.lojas l
        where ${admin} or l.id in (select loja_id from public.usuarios_loja where user_id = ${usuario})
        order by lower(l.nome), l.slug`;
      return { admin, lojas: [...lojas] };
    },

    async membros(loja, usuario) {
      const linhas = await sql<LinhaMembro[]>`
        select u.id, u.email, ul.criado_em as desde, u.last_sign_in_at is not null as ja_entrou
        from public.usuarios_loja ul join auth.users u on u.id = ul.user_id
        where ul.loja_id = ${loja}
        order by ul.criado_em, u.email`;
      return linhas.map((m) => ({
        id: m.id,
        email: m.email ?? "",
        desde: m.desde.toISOString(),
        ja_entrou: m.ja_entrou,
        voce: m.id === usuario,
      }));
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
