// Contagens do catálogo de uma Loja para o Admin tone (#31): a Configuração mostra o que falta para
// publicar, e a importação compara antes e depois. Uma consulta só, para as duas.
import type { ResumoDoCatalogo } from "@tone/contracts";
import { exigirLinha, type Sql, type Transacao } from "../banco.ts";
import { tomComCor } from "../lojas/cor.ts";

/** Subconsulta SQL: quantos produtos da Loja de apelido `l` mapeados para uma Linha ativa (os que mostram o Botão). */
export const produtosNoAr = (q: Sql | Transacao) => q`
  (select count(*) from public.produtos_loja p join public.linhas li on li.id = p.linha_id and li.ativa
    where p.loja_id = l.id)::int`;

export async function resumoDoCatalogo(q: Sql | Transacao, loja: string): Promise<ResumoDoCatalogo> {
  return exigirLinha(
    await q<ResumoDoCatalogo[]>`
      select
        (select count(*) from public.linhas where loja_id = l.id)::int as linhas,
        (select count(*) from public.linhas where loja_id = l.id and ativa)::int as linhas_ativas,
        (select count(*) from public.tons t join public.linhas li on li.id = t.linha_id
          where li.loja_id = l.id)::int as tons,
        (select count(*) from public.tons t join public.linhas li on li.id = t.linha_id
          where li.loja_id = l.id and ${tomComCor(q)})::int as tons_com_cor,
        (select count(*) from public.produtos_loja where loja_id = l.id)::int as produtos,
        ${produtosNoAr(q)} as produtos_no_ar,
        (select count(*) from public.variantes_loja where loja_id = l.id)::int as variantes,
        (select count(*) from public.variantes_loja where loja_id = l.id and tom_id is not null)::int
          as variantes_mapeadas
      from public.lojas l where l.id = ${loja}`,
  );
}
