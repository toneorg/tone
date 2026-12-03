// Lojas no painel do Admin tone (RF-901, issue #31): lista com resumo, criação e a configuração do
// script (domínios, plataforma, Grupo de controle, Faixa, seletores, status). Toda soma entre Lojas
// deixa a Loja de demonstração (`SLUG_DEMO`) de fora (docs/decisoes.md, "Loja de demonstração").
import {
  type ConfigDaLoja,
  type CorpoNovaLoja,
  type InstalacaoShopify,
  type LojaDoAdmin,
  type RespostaLojasDoAdmin,
  type ResumoDoCatalogo,
  SLUG_DEMO,
  StatusLoja,
} from "@tone/contracts";
import type { Sql, Transacao } from "../banco.ts";

export type ConfigComContexto = {
  config: ConfigDaLoja;
  shopify: InstalacaoShopify | null;
  catalogo: ResumoDoCatalogo;
};

export type RepositorioLojasDoAdmin = {
  listar(): Promise<RespostaLojasDoAdmin>;
  /** `null`: o slug já existe. */
  criar(corpo: CorpoNovaLoja): Promise<string | null>;
  config(loja: string): Promise<ConfigComContexto>;
  /** `sem_produto_no_ar`: publicar (status ativa) sem produto mapeado para Linha ativa. */
  salvarConfig(loja: string, config: ConfigDaLoja): Promise<"ok" | "sem_produto_no_ar">;
  /** Shop da instalação do app Shopify ativa, para a importação pela Admin API. */
  shopInstalado(loja: string): Promise<string | null>;
};

/** Produtos da Loja `l` mapeados para uma Linha ativa (os que mostram o Botão). */
const produtosNoAr = (q: Sql | Transacao) => q`
  (select count(*) from public.produtos_loja p join public.linhas li on li.id = p.linha_id and li.ativa
    where p.loja_id = l.id)::int`;

/** Violação de `unique` no Postgres. */
const UNICO = "23505";

const seletoresDoBanco = (s: Record<string, unknown>): ConfigDaLoja["seletores"] => {
  const texto = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
  const posicao = s.posicao === "antes" || s.posicao === "depois" ? s.posicao : undefined;
  return Object.fromEntries(
    Object.entries({ botao: texto(s.botao), posicao, produto: texto(s.produto) }).filter(([, v]) => v !== undefined),
  );
};

/** Sem as chaves vazias: o loader usa o padrão dele para o que falta. */
const seletoresParaGravar = (s: ConfigDaLoja["seletores"]) =>
  Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v === "string" && v.trim() !== ""));

export function repositorioLojasDoAdmin(sql: Sql): RepositorioLojasDoAdmin {
  return {
    async listar() {
      const lojas = await sql<Omit<LojaDoAdmin, "demo">[]>`
        select l.slug, l.nome, l.status, l.plataforma, l.controle_pct, l.faixa, ${produtosNoAr(sql)} as produtos_no_ar
        from public.lojas l
        order by lower(l.nome), l.slug`;
      const resumo = Object.fromEntries(StatusLoja.options.map((s) => [s, 0])) as RespostaLojasDoAdmin["resumo"];
      const comDemo = lojas.map((l) => ({ ...l, demo: l.slug === SLUG_DEMO }));
      for (const l of comDemo) if (!l.demo) resumo[l.status] += 1;
      return { lojas: comDemo, resumo };
    },

    async criar(c) {
      try {
        await sql`
          insert into public.lojas (slug, nome, dominios, plataforma, controle_pct, faixa, faixa_teto, seletores)
          values (${c.slug}, ${c.nome}, ${[...new Set(c.dominios)]}, ${c.plataforma}, ${c.controle_pct}, ${c.faixa},
            ${c.faixa_teto}, ${sql.json(seletoresParaGravar(c.seletores))})`;
        return c.slug;
      } catch (e) {
        if ((e as { code?: string }).code === UNICO) return null;
        throw e;
      }
    },

    async config(loja) {
      const [l] = await sql<
        (Omit<ConfigDaLoja, "seletores"> & {
          seletores: Record<string, unknown>;
          shop: string | null;
          instalado: boolean;
          reautorizar: boolean;
          catalogo: ResumoDoCatalogo;
        })[]
      >`
        select l.nome, l.dominios, l.plataforma, l.controle_pct, l.faixa, l.faixa_teto, l.seletores, l.status,
          s.shop, coalesce(s.desinstalado_em is null and s.token_cifrado <> '', false) as instalado,
          coalesce(s.reautorizar_desde is not null, false) as reautorizar,
          json_build_object(
            'linhas', (select count(*) from public.linhas where loja_id = l.id),
            'linhas_ativas', (select count(*) from public.linhas where loja_id = l.id and ativa),
            'tons', (select count(*) from public.tons t join public.linhas li on li.id = t.linha_id
              where li.loja_id = l.id),
            'tons_com_cor', (select count(*) from public.tons t join public.linhas li on li.id = t.linha_id
              where li.loja_id = l.id and t.lab_l is not null),
            'produtos', (select count(*) from public.produtos_loja where loja_id = l.id),
            'produtos_no_ar', ${produtosNoAr(sql)},
            'variantes', (select count(*) from public.variantes_loja where loja_id = l.id),
            'variantes_mapeadas', (select count(*) from public.variantes_loja where loja_id = l.id and tom_id is not null)
          ) as catalogo
        from public.lojas l left join public.lojas_shopify s on s.loja_id = l.id
        where l.id = ${loja}`;
      if (!l) throw new Error("loja_autorizada_sumiu");
      const { shop, instalado, reautorizar, catalogo, seletores, ...config } = l;
      return {
        config: { ...config, seletores: seletoresDoBanco(seletores) },
        shopify: shop ? { shop, instalado, reautorizar } : null,
        catalogo,
      };
    },

    async salvarConfig(loja, c) {
      return sql.begin(async (tx) => {
        if (c.status === "ativa") {
          const [{ no_ar } = { no_ar: 0 }] = await tx<{ no_ar: number }[]>`
            select ${produtosNoAr(tx)} as no_ar from public.lojas l where l.id = ${loja}`;
          if (no_ar === 0) return "sem_produto_no_ar";
        }
        await tx`
          update public.lojas set nome = ${c.nome}, dominios = ${[...new Set(c.dominios)]}, plataforma = ${c.plataforma},
            controle_pct = ${c.controle_pct}, faixa = ${c.faixa}, faixa_teto = ${c.faixa_teto},
            seletores = ${tx.json(seletoresParaGravar(c.seletores))}, status = ${c.status}
          where id = ${loja}`;
        return "ok";
      });
    },

    async shopInstalado(loja) {
      const [s] = await sql<{ shop: string }[]>`
        select shop from public.lojas_shopify
        where loja_id = ${loja} and desinstalado_em is null and token_cifrado <> '' and reautorizar_desde is null`;
      return s?.shop ?? null;
    },
  };
}
