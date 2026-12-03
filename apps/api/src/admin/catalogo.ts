// Catálogo de uma Loja no painel do Admin tone (RF-902, issue #31): ler Linhas, Tons, produtos e
// Variantes, mapear produto → Linha e Variante → Tom, ligar e desligar Linhas. A gravação da
// importação fica em `gravar-importacao.ts`.
import type { RespostaCatalogo } from "@tone/contracts";
import { json, type Sql } from "../banco.ts";
import { tomComCor } from "../lojas/cor.ts";

/** Resultado de `mapearProduto`. */
export type DesfechoDoMapeamento = "ok" | "produto_nao_encontrado" | "linha_nao_encontrada" | "tom_fora_da_linha";

export type RepositorioCatalogo = {
  catalogo(loja: string): Promise<RespostaCatalogo>;
  mapearProduto(
    loja: string,
    produto: string,
    mapa: { linha: string | null; variantes: { id: string; tom: string | null }[] },
  ): Promise<DesfechoDoMapeamento>;
  /** `sem_cor`: ligar uma Linha sem Tom com Cor de referência. */
  ativarLinha(loja: string, linha: string, ativa: boolean): Promise<"ok" | "linha_nao_encontrada" | "sem_cor">;
};

export function repositorioCatalogo(sql: Sql): RepositorioCatalogo {
  return {
    async catalogo(loja) {
      const linhas = await sql<RespostaCatalogo["linhas"]>`
        select l.id, l.nome, m.nome as marca, l.ativa,
          coalesce((select json_agg(json_build_object('id', t.id, 'codigo', t.codigo, 'nome', t.nome,
              'com_cor', ${tomComCor(sql)}, 'hex', t.hex) order by t.posicao, t.codigo)
            from public.tons t where t.linha_id = l.id), '[]') as tons
        from public.linhas l join public.marcas m on m.id = l.marca_id
        where l.loja_id = ${loja}
        order by lower(l.nome), l.id`;
      const produtos = await sql<RespostaCatalogo["produtos"]>`
        select p.id, p.externo_id, p.handle, p.titulo, p.linha_id as linha,
          coalesce((select json_agg(json_build_object('id', v.id, 'externo_id', v.externo_id, 'sku', v.sku,
              'rotulo', v.rotulo, 'tom', v.tom_id, 'em_estoque', v.em_estoque) order by v.rotulo, v.externo_id)
            from public.variantes_loja v where v.loja_id = p.loja_id and v.produto_id = p.id), '[]') as variantes
        from public.produtos_loja p
        where p.loja_id = ${loja}
        order by p.linha_id is not null, lower(coalesce(p.titulo, p.handle, p.externo_id)), p.id`;
      return { linhas: [...linhas], produtos: [...produtos] };
    },

    async mapearProduto(loja, produto, mapa) {
      return sql.begin(async (tx) => {
        const [p] = await tx<{ id: string }[]>`
          select id from public.produtos_loja where loja_id = ${loja} and id = ${produto} for update`;
        if (!p) return "produto_nao_encontrado";
        if (mapa.linha) {
          const [l] = await tx`select 1 from public.linhas where loja_id = ${loja} and id = ${mapa.linha}`;
          if (!l) return "linha_nao_encontrada";
        }
        const tons = mapa.variantes.flatMap((v) => (v.tom ? [v.tom] : []));
        if (tons.length > 0) {
          const [{ fora } = { fora: 0 }] = await tx<{ fora: number }[]>`
            select count(*)::int as fora from unnest(${tons}::uuid[]) as x (id)
            where ${mapa.linha}::uuid is null
              or not exists (select 1 from public.tons t where t.id = x.id and t.linha_id = ${mapa.linha})`;
          if (fora > 0) return "tom_fora_da_linha";
        }
        await tx`update public.produtos_loja set linha_id = ${mapa.linha} where id = ${produto}`;
        // Sem Tom da Linha nova, a Variante não pode ficar com o Tom da Linha antiga.
        await tx`
          update public.variantes_loja v set tom_id = x.tom
          from jsonb_to_recordset(${json(tx, mapa.variantes)}) as x (id uuid, tom uuid)
          where v.loja_id = ${loja} and v.produto_id = ${produto} and v.id = x.id
            and v.tom_id is distinct from x.tom`;
        await tx`
          update public.variantes_loja v set tom_id = null
          where v.loja_id = ${loja} and v.produto_id = ${produto} and v.tom_id is not null
            and (${mapa.linha}::uuid is null
              or not exists (select 1 from public.tons t where t.id = v.tom_id and t.linha_id = ${mapa.linha}))`;
        return "ok";
      });
    },

    async ativarLinha(loja, linha, ativa) {
      const [l] = await sql<{ com_cor: boolean }[]>`
        select exists (select 1 from public.tons t where t.linha_id = l.id and ${tomComCor(sql)}) as com_cor
        from public.linhas l where l.loja_id = ${loja} and l.id = ${linha}`;
      if (!l) return "linha_nao_encontrada";
      if (ativa && !l.com_cor) return "sem_cor";
      await sql`update public.linhas set ativa = ${ativa} where loja_id = ${loja} and id = ${linha}`;
      return "ok";
    },
  };
}
