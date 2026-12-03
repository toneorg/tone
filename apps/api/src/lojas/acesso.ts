// Quem pode agir por uma Loja nas rotas autenticadas (issue #26; o painel, #27, usa o mesmo):
// - sistema da Loja, pelo token de API (private.tokens_api);
// - Lojista (`usuarios_loja`) da própria Loja ou Admin tone (`admins_tone`) de qualquer uma, pela
//   sessão do Supabase. É a mesma regra das funções `private.lojas_do_usuario()` e
//   `private.eh_admin()` que o RLS usa.
import type { Sql } from "../banco.ts";
import { gerarTokenDeApi } from "../seguranca/token-api.ts";

export type LojaAutorizada = { id: string; slug: string };

/** `ambigua`: o usuário tem mais de uma Loja (ou é Admin tone) e não disse qual. */
export type AcessoDoUsuario = LojaAutorizada | "sem_acesso" | "ambigua";

export type RepositorioAcesso = {
  /** Loja do token não revogado com esse hash. */
  lojaDoToken(hash: string): Promise<LojaAutorizada | null>;
  /** Loja `slug` se o usuário é Lojista dela ou Admin tone; sem `slug`, a única Loja do Lojista. */
  lojaDoUsuario(usuario: string, slug: string | undefined): Promise<AcessoDoUsuario>;
  /** Cria um token para a Loja e devolve o token em claro (só desta vez). `null`: Loja não existe. */
  criarToken(slug: string, nome: string): Promise<string | null>;
};

export function repositorioAcesso(sql: Sql): RepositorioAcesso {
  return {
    async lojaDoToken(hash) {
      const [loja] = await sql<LojaAutorizada[]>`
        select l.id, l.slug from private.tokens_api t join public.lojas l on l.id = t.loja_id
        where t.hash = ${hash} and t.revogado_em is null`;
      return loja ?? null;
    },

    async lojaDoUsuario(usuario, slug) {
      const [{ admin } = { admin: false }] = await sql<{ admin: boolean }[]>`
        select exists (select 1 from public.admins_tone where user_id = ${usuario}) as admin`;
      const lojas = await sql<LojaAutorizada[]>`
        select l.id, l.slug from public.lojas l
        where ${slug ?? null}::text is null and l.id in (select loja_id from public.usuarios_loja where user_id = ${usuario})
          or l.slug = ${slug ?? null} and (${admin} or l.id in (select loja_id from public.usuarios_loja where user_id = ${usuario}))
        limit 2`;
      const [unica] = lojas;
      if (slug) return unica ?? "sem_acesso";
      if (admin || lojas.length > 1) return "ambigua";
      return unica ?? "sem_acesso";
    },

    async criarToken(slug, nome) {
      const { token, prefixo, hash } = gerarTokenDeApi();
      const r = await sql`
        insert into private.tokens_api (loja_id, nome, prefixo, hash)
        select id, ${nome}, ${prefixo}, ${hash} from public.lojas where slug = ${slug}`;
      return r.count === 1 ? token : null;
    },
  };
}
