// Itens do Pedido com atribuição (RF-501, RF-502), num lugar só para o Pedido do script
// (`registrarPedido`) e o da Shopify (shopify/pedidos.ts) seguirem a mesma regra.
//
// Um item é atribuído quando a Variante é de um Tom recomendado ao Visitante (Tom ou alternativa).
// Vale primeiro a Recomendação que o item cita (`_tone_rec`), mesmo fora da janela; sem ela, a mais
// recente dentro da janela de atribuição antes do pedido.
import type { Transacao } from "../banco.ts";

/** Janela em que um Pedido conta como atribuído à Recomendação do mesmo Visitante. Valor inicial, a confirmar com a 1ª Loja. */
export const JANELA_DE_ATRIBUICAO = "30 days";

/** Folga para relógios diferentes entre a plataforma da Loja e o banco: Recomendação "depois" do pedido por isso ainda conta. */
const FOLGA_DO_RELOGIO = "5 minutes";

export type ItemParaGravar = {
  variante: string | null;
  sku: string | null;
  qtd: number;
  preco: number;
  /** Recomendação citada pelo item (`_tone_rec`), quando há. */
  recomendacao: string | null;
};

/**
 * Grava os itens, achando a Variante do catálogo pelo id externo (ou pelo SKU sem id) e a
 * Recomendação que atribui. `pedidoEm` é a hora do pedido (nula = agora). Devolve quantos itens
 * ficaram atribuídos.
 */
export async function gravarItensAtribuidos(
  tx: Transacao,
  p: { lojaId: string; pedidoId: string; visitante: string | null; pedidoEm: string | null; itens: ItemParaGravar[] },
): Promise<number> {
  const em = p.pedidoEm ? tx`${p.pedidoEm}::timestamptz` : tx`now()`;
  const gravados = await tx<{ recomendacao_id: string | null }[]>`
    insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
    select ${p.lojaId}, ${p.pedidoId}, coalesce(v.externo_id, i.variante, i.sku), v.id, i.qtd, i.preco,
      (select r.id from public.recomendacoes r
        where r.loja_id = ${p.lojaId} and r.visitante_id = ${p.visitante} and not r.sem_tom
          and r.criado_em <= ${em} + ${FOLGA_DO_RELOGIO}::interval
          and (r.id = i.recomendacao or r.criado_em > ${em} - ${JANELA_DE_ATRIBUICAO}::interval)
          and (r.tom_id = v.tom_id or v.tom_id = any (r.alternativas))
        order by r.id = i.recomendacao desc nulls last, r.criado_em desc limit 1)
    from jsonb_to_recordset(${tx.json(p.itens)}::jsonb)
      as i(variante text, sku text, qtd int, preco numeric, recomendacao uuid)
    left join lateral (
      select x.id, x.externo_id, x.tom_id from public.variantes_loja x
      where x.loja_id = ${p.lojaId}
        and (x.externo_id = i.variante or (i.variante is null and x.sku = i.sku))
      order by x.externo_id limit 1
    ) v on true
    returning recomendacao_id`;
  return gravados.filter((g) => g.recomendacao_id).length;
}

/** Itens atribuídos de um Pedido já gravado (resposta de reenvio, sem regravar nada). */
export async function contarAtribuidos(tx: Transacao, lojaId: string, pedidoId: string): Promise<number> {
  const [n] = await tx<{ atribuidos: number }[]>`
    select count(*)::int as atribuidos from public.pedido_itens
    where loja_id = ${lojaId} and pedido_id = ${pedidoId} and recomendacao_id is not null`;
  return n?.atribuidos ?? 0;
}
