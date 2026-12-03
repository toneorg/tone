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
import { exigirLinha, type Sql } from "../banco.ts";
import { seletoresDaLoja } from "../lojas/aparencia.ts";
import { produtosNoAr, resumoDoCatalogo } from "./resumo.ts";

export type ConfigComContexto = {
  config: ConfigDaLoja;
  shopify: InstalacaoShopify | null;
  catalogo: ResumoDoCatalogo;
};

export type RepositorioLojasDoAdmin = {
  listar(): Promise<RespostaLojasDoAdmin>;
  criar(corpo: CorpoNovaLoja): Promise<"ok" | "slug_em_uso">;
  /** Nome da Loja (a marca padrão da importação, quando o catálogo não diz). */
  nome(loja: string): Promise<string>;
  config(loja: string): Promise<ConfigComContexto>;
  /** `sem_produto_no_ar`: publicar (status ativa) sem produto mapeado para Linha ativa. */
  salvarConfig(loja: string, config: ConfigDaLoja): Promise<"ok" | "sem_produto_no_ar">;
  /** Shop da instalação do app Shopify ativa, para a importação pela Admin API. */
  shopInstalado(loja: string): Promise<string | null>;
};

/** Violação de `unique` no Postgres. */
const UNICO = "23505";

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
        return "ok";
      } catch (e) {
        if ((e as { code?: string }).code === UNICO) return "slug_em_uso";
        throw e;
      }
    },

    async nome(loja) {
      return exigirLinha(await sql<{ nome: string }[]>`select nome from public.lojas where id = ${loja}`).nome;
    },

    async config(loja) {
      const l = exigirLinha(
        await sql<
          (Omit<ConfigDaLoja, "seletores"> & {
            seletores: unknown;
            shop: string | null;
            instalado: boolean;
            reautorizar: boolean;
          })[]
        >`
          select l.nome, l.dominios, l.plataforma, l.controle_pct, l.faixa, l.faixa_teto, l.seletores, l.status,
            s.shop, coalesce(s.desinstalado_em is null and s.token_cifrado <> '', false) as instalado,
            coalesce(s.reautorizar_desde is not null, false) as reautorizar
          from public.lojas l left join public.lojas_shopify s on s.loja_id = l.id
          where l.id = ${loja}`,
      );
      const { shop, instalado, reautorizar, seletores, ...config } = l;
      return {
        config: { ...config, seletores: seletoresDaLoja(seletores) },
        shopify: shop ? { shop, instalado, reautorizar } : null,
        catalogo: await resumoDoCatalogo(sql, loja),
      };
    },

    async salvarConfig(loja, c) {
      return sql.begin(async (tx) => {
        if (c.status === "ativa" && (await resumoDoCatalogo(tx, loja)).produtos_no_ar === 0) {
          return "sem_produto_no_ar";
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
