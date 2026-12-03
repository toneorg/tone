// Quem pode agir por uma Loja nas rotas autenticadas (issue #26; o painel, #27, usa o mesmo):
// - sistema da Loja, pelo token de API (private.tokens_api);
// - Lojista (`usuarios_loja`) da própria Loja ou Admin tone (`admins_tone`) de qualquer uma, pela
//   sessão do Supabase. É a mesma regra das funções `private.lojas_do_usuario()` e
//   `private.eh_admin()` que o RLS usa.
import type { LojaDoPainel, RespostaLojaDoPainel, RespostaLojasDoPainel } from "@tone/contracts";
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
  /** Lojas que o usuário abre no painel (Admin tone: todas; Lojista: as dele), por nome. */
  lojasDoPainel(usuario: string): Promise<RespostaLojasDoPainel>;
  /** Uma Loja já autorizada, para o cabeçalho do painel; `pode_trocar` se o usuário abre outras. */
  lojaDoPainel(usuario: string, loja: string): Promise<RespostaLojaDoPainel>;
  /** Se o usuário é Admin tone (`admins_tone`). */
  ehAdmin(usuario: string): Promise<boolean>;
  /** Cria um token para a Loja e devolve o token em claro (só desta vez). `null`: Loja não existe. */
  criarToken(slug: string, nome: string): Promise<string | null>;
};

export function repositorioAcesso(sql: Sql): RepositorioAcesso {
  const ehAdmin = async (usuario: string) => {
    const [{ admin } = { admin: false }] = await sql<{ admin: boolean }[]>`
      select exists (select 1 from public.admins_tone where user_id = ${usuario}) as admin`;
    return admin;
  };

  return {
    ehAdmin,

    async lojaDoToken(hash) {
      const [loja] = await sql<LojaAutorizada[]>`
        select l.id, l.slug from private.tokens_api t join public.lojas l on l.id = t.loja_id
        where t.hash = ${hash} and t.revogado_em is null`;
      return loja ?? null;
    },

    async lojaDoUsuario(usuario, slug) {
      const admin = await ehAdmin(usuario);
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

    async lojasDoPainel(usuario) {
      const admin = await ehAdmin(usuario);
      const lojas = await sql<LojaDoPainel[]>`
        select l.slug, l.nome, l.status from public.lojas l
        where ${admin} or l.id in (select loja_id from public.usuarios_loja where user_id = ${usuario})
        order by lower(l.nome), l.slug`;
      return { admin, lojas: [...lojas] };
    },

    async lojaDoPainel(usuario, loja) {
      const [linha] = await sql<(LojaDoPainel & { admin: boolean; outras: boolean })[]>`
        select l.slug, l.nome, l.status,
          exists (select 1 from public.admins_tone where user_id = ${usuario}) as admin,
          exists (select 1 from public.usuarios_loja where user_id = ${usuario} and loja_id <> l.id) as outras
        from public.lojas l where l.id = ${loja}`;
      if (!linha) throw new Error("loja_autorizada_sumiu");
      const { admin, outras, ...dados } = linha;
      return { loja: dados, pode_trocar: admin || outras, admin };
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
