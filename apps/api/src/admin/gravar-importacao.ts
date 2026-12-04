// Gravação da importação de catálogo pelo Admin tone (RF-902, issue #31): o plano de `importacao.ts`
// vira Linhas da Loja, Tons, produtos → Linha e Variantes → Tom, numa transação.
//
// Regra: gravar de novo nunca desfaz o trabalho do Admin tone. Linha nova nasce inativa (produto
// mapeado para Linha inativa não mostra Botão, `runtime/dados.ts`), para a Loja não exibir uma Linha
// sem Curadoria de cor. Tom que já existe só ganha o que faltava (nome, EAN, Profundidade, Subtom,
// swatch, cor do catálogo); produto e Variante que já existem atualizam título, handle, SKU, rótulo e
// estoque, mas nunca a Linha e o Tom (mapeados, desmapeados ou não): o mapeamento automático vale só
// para o que é novo, e o resto é do Admin tone.
import type { RespostaImportacaoDeCatalogo } from "@tone/contracts";
import { json, type Sql, type Transacao } from "../banco.ts";
import type { PlanoDeImportacao } from "./importacao.ts";
import { resumoDoCatalogo } from "./resumo.ts";

export type ImportacaoGravada = Pick<RespostaImportacaoDeCatalogo, "linhas" | "tons" | "produtos" | "variantes">;

export type RepositorioImportacao = {
  gravar(loja: string, plano: PlanoDeImportacao): Promise<ImportacaoGravada>;
};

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
    insert into public.produtos_loja (loja_id, externo_id, handle, titulo, imagem_url, linha_id)
    select ${loja}, v.externo_id, v.handle, v.titulo, v.imagem_url, l.id
    from jsonb_to_recordset(${json(tx, plano.produtos)}) as v (externo_id text, handle text, titulo text,
      imagem_url text, marca text, linha text)
    left join public.marcas m on lower(m.nome) = lower(v.marca)
    left join public.linhas l on l.loja_id = ${loja} and l.marca_id = m.id and l.nome = v.linha
    on conflict (loja_id, externo_id) do update set
      handle = excluded.handle,
      titulo = excluded.titulo,
      imagem_url = excluded.imagem_url
    where (produtos_loja.handle, produtos_loja.titulo, produtos_loja.imagem_url)
      is distinct from (excluded.handle, excluded.titulo, excluded.imagem_url)`;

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

export function repositorioImportacao(sql: Sql): RepositorioImportacao {
  return {
    async gravar(loja, plano) {
      return sql.begin(async (tx) => {
        const antes = await resumoDoCatalogo(tx, loja);
        await gravar(tx, loja, plano);
        const depois = await resumoDoCatalogo(tx, loja);
        const contagem = (k: keyof ImportacaoGravada) => ({ total: depois[k], novos: depois[k] - antes[k] });
        return {
          linhas: contagem("linhas"),
          tons: contagem("tons"),
          produtos: contagem("produtos"),
          variantes: contagem("variantes"),
        };
      });
    },
  };
}
