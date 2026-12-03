// Catálogo de uma Loja no painel do Admin tone (RF-902, issue #31): gravar a importação, ler Linhas,
// Tons, produtos e Variantes, mapear produto → Linha e Variante → Tom, ligar e desligar Linhas.
//
// Regra da importação: gravar de novo nunca desfaz o trabalho do Admin tone. Linha nova nasce inativa
// (produto mapeado para Linha inativa não mostra Botão, `runtime/dados.ts`), para a Loja não exibir
// uma Linha sem Curadoria de cor. Tom que já existe só ganha o que faltava (nome, EAN, Profundidade,
// Subtom, swatch, cor do catálogo); produto e Variante que já existem atualizam título, handle, SKU,
// rótulo e estoque, mas nunca a Linha e o Tom (mapeados, desmapeados ou não): o mapeamento automático
// vale só para o que é novo, e o resto é do Admin tone.
import type { RespostaCatalogo, RespostaImportacaoDeCatalogo } from "@tone/contracts";
import type { Sql, Transacao } from "../banco.ts";
import type { PlanoDeImportacao } from "./importacao.ts";

type Totais = { linhas: number; tons: number; produtos: number; variantes: number };

/** Resultado de `mapearProduto`. */
export type DesfechoDoMapeamento = "ok" | "produto_nao_encontrado" | "linha_nao_encontrada" | "tom_fora_da_linha";

export type RepositorioCatalogo = {
  gravarImportacao(
    loja: string,
    plano: PlanoDeImportacao,
  ): Promise<Omit<RespostaImportacaoDeCatalogo, "produtos_lidos" | "avisos" | "ignorados">>;
  catalogo(loja: string): Promise<RespostaCatalogo>;
  mapearProduto(
    loja: string,
    produto: string,
    mapa: { linha: string | null; variantes: { id: string; tom: string | null }[] },
  ): Promise<DesfechoDoMapeamento>;
  /** `null`: Linha não é da Loja; `sem_cor`: ligar uma Linha sem Tom com Cor de referência. */
  ativarLinha(loja: string, linha: string, ativa: boolean): Promise<"ok" | "sem_cor" | null>;
};

async function totais(tx: Transacao, loja: string): Promise<Totais> {
  const [t] = await tx<Totais[]>`
    select
      (select count(*) from public.linhas where loja_id = ${loja})::int as linhas,
      (select count(*) from public.tons t join public.linhas l on l.id = t.linha_id where l.loja_id = ${loja})::int as tons,
      (select count(*) from public.produtos_loja where loja_id = ${loja})::int as produtos,
      (select count(*) from public.variantes_loja where loja_id = ${loja})::int as variantes`;
  if (!t) throw new Error("totais_sem_linha");
  return t;
}

/** Valor como parâmetro jsonb (o driver serializa; `JSON.stringify` + `::jsonb` gravaria uma string JSON). */
const json = (tx: Transacao, valor: unknown) => tx.json(valor as Parameters<Transacao["json"]>[0]);

async function gravar(tx: Transacao, loja: string, plano: PlanoDeImportacao) {
  const marcas = [...new Set([...plano.linhas.map((l) => l.marca), ...plano.produtos.map((p) => p.marca)])];
  await tx`
    insert into public.marcas (nome) select m from jsonb_array_elements_text(${json(tx, marcas)}) as m
    on conflict ((lower(nome))) do nothing`;

  await tx`
    insert into public.linhas (marca_id, nome, loja_id, ativa)
    select m.id, v.nome, ${loja}, false
    from jsonb_to_recordset(${json(tx, plano.linhas)}) as v (marca text, nome text)
    join public.marcas m on lower(m.nome) = lower(v.marca)
    on conflict (loja_id, marca_id, nome) do nothing`;

  const tons = plano.linhas.flatMap((l) => l.tons.map((t) => ({ ...t, marca: l.marca, linha: l.nome })));
  await tx`
    insert into public.tons (linha_id, codigo, nome, ean, posicao, profundidade, subtom,
      lab_l, lab_a, lab_b, hex, cor_origem, cor_confianca, swatch_url)
    select l.id, v.codigo, v.nome, v.ean, v.posicao, v.profundidade, v.subtom,
      v.lab_l, v.lab_a, v.lab_b, v.hex, case when v.lab_l is null then null else 'catalogo' end, v.cor_confianca,
      v.swatch_url
    from jsonb_to_recordset(${json(tx, tons)}) as v (marca text, linha text, codigo text, nome text, ean text,
      posicao integer, profundidade numeric, subtom text, lab_l real, lab_a real, lab_b real, hex text,
      cor_confianca numeric, swatch_url text)
    join public.marcas m on lower(m.nome) = lower(v.marca)
    join public.linhas l on l.loja_id = ${loja} and l.marca_id = m.id and l.nome = v.linha
    on conflict (linha_id, codigo) do update set
      nome = coalesce(tons.nome, excluded.nome),
      ean = coalesce(tons.ean, excluded.ean),
      profundidade = coalesce(tons.profundidade, excluded.profundidade),
      subtom = coalesce(tons.subtom, excluded.subtom),
      swatch_url = coalesce(tons.swatch_url, excluded.swatch_url),
      lab_l = coalesce(tons.lab_l, excluded.lab_l),
      lab_a = case when tons.lab_l is null then excluded.lab_a else tons.lab_a end,
      lab_b = case when tons.lab_l is null then excluded.lab_b else tons.lab_b end,
      hex = case when tons.lab_l is null then excluded.hex else tons.hex end,
      cor_origem = case when tons.lab_l is null then excluded.cor_origem else tons.cor_origem end,
      cor_confianca = case when tons.lab_l is null then excluded.cor_confianca else tons.cor_confianca end
    where (tons.nome, tons.ean, tons.profundidade, tons.subtom, tons.swatch_url, tons.lab_l) is distinct from
      (coalesce(tons.nome, excluded.nome), coalesce(tons.ean, excluded.ean),
       coalesce(tons.profundidade, excluded.profundidade), coalesce(tons.subtom, excluded.subtom),
       coalesce(tons.swatch_url, excluded.swatch_url), coalesce(tons.lab_l, excluded.lab_l))`;

  await tx`
    insert into public.produtos_loja (loja_id, externo_id, handle, titulo, linha_id)
    select ${loja}, v.externo_id, v.handle, v.titulo, l.id
    from jsonb_to_recordset(${json(tx, plano.produtos)}) as v (externo_id text, handle text, titulo text,
      marca text, linha text)
    left join public.marcas m on lower(m.nome) = lower(v.marca)
    left join public.linhas l on l.loja_id = ${loja} and l.marca_id = m.id and l.nome = v.linha
    on conflict (loja_id, externo_id) do update set
      handle = excluded.handle,
      titulo = excluded.titulo
    where (produtos_loja.handle, produtos_loja.titulo) is distinct from (excluded.handle, excluded.titulo)`;

  // O Tom sai da Linha que o produto tem agora (a do mapeamento, se o Admin tone trocou), pelo código.
  await tx`
    insert into public.variantes_loja (loja_id, externo_id, sku, rotulo, produto_id, tom_id, em_estoque)
    select ${loja}, v.externo_id, v.sku, v.rotulo, p.id, t.id, v.em_estoque
    from jsonb_to_recordset(${json(tx, plano.variantes)}) as v (externo_id text, produto_externo_id text,
      sku text, rotulo text, em_estoque boolean, codigo text)
    join public.produtos_loja p on p.loja_id = ${loja} and p.externo_id = v.produto_externo_id
    left join public.tons t on t.linha_id = p.linha_id and t.codigo = v.codigo
    on conflict (loja_id, externo_id) do update set
      sku = excluded.sku,
      rotulo = excluded.rotulo,
      produto_id = excluded.produto_id,
      em_estoque = excluded.em_estoque,
      tom_id = case when variantes_loja.produto_id = excluded.produto_id then variantes_loja.tom_id else excluded.tom_id end
    where (variantes_loja.sku, variantes_loja.rotulo, variantes_loja.produto_id, variantes_loja.em_estoque) is distinct from
      (excluded.sku, excluded.rotulo, excluded.produto_id, excluded.em_estoque)`;
}

export function repositorioCatalogo(sql: Sql): RepositorioCatalogo {
  return {
    async gravarImportacao(loja, plano) {
      return sql.begin(async (tx) => {
        const antes = await totais(tx, loja);
        await gravar(tx, loja, plano);
        const depois = await totais(tx, loja);
        const contagem = (k: keyof Totais) => ({ total: depois[k], novos: depois[k] - antes[k] });
        return {
          linhas: contagem("linhas"),
          tons: contagem("tons"),
          produtos: contagem("produtos"),
          variantes: contagem("variantes"),
        };
      });
    },

    async catalogo(loja) {
      const linhas = await sql<RespostaCatalogo["linhas"]>`
        select l.id, l.nome, m.nome as marca, l.ativa,
          coalesce((select json_agg(json_build_object('id', t.id, 'codigo', t.codigo, 'nome', t.nome,
              'com_cor', t.lab_l is not null, 'hex', t.hex) order by t.posicao, t.codigo)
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
        select exists (select 1 from public.tons t where t.linha_id = l.id and t.lab_l is not null) as com_cor
        from public.linhas l where l.loja_id = ${loja} and l.id = ${linha}`;
      if (!l) return null;
      if (ativa && !l.com_cor) return "sem_cor";
      await sql`update public.linhas set ativa = ${ativa} where loja_id = ${loja} and id = ${linha}`;
      return "ok";
    },
  };
}
