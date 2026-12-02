// `window.tone.ordered(...)` (RF-502): a página de obrigado de Lojas sem webhook avisa o Pedido.
// Traduz o formato público (inglês, como os snippets de e-commerce) para `POST pedidos` da API.
import type { PedidoDoScript } from "@tone/contracts";

export type ItemDoPedido = { variantId?: string | number; sku?: string; qty: number; price: number };
export type PedidoDaPagina = { orderId: string | number; items: ItemDoPedido[]; currency?: string; total?: number };

/** Corpo de `POST /v1/lojas/{loja}/pedidos` (`PedidoDoScript`), ou `null` quando a entrada não serve. */
export function corpoDoPedido(
  p: PedidoDaPagina,
  visitante: string,
  cliente: string | undefined,
): (Omit<PedidoDoScript, "moeda"> & { moeda?: string }) | null {
  if (!p || p.orderId == null || !Array.isArray(p.items) || p.items.length === 0) return null;
  const itens = p.items.map((i) => ({
    variante: i.variantId == null ? undefined : String(i.variantId),
    sku: i.sku == null ? undefined : String(i.sku),
    qtd: Number(i.qty),
    preco: Number(i.price),
  }));
  if (itens.some((i) => (!i.variante && !i.sku) || !(i.qtd > 0) || !(i.preco >= 0))) return null;
  return {
    visitante,
    cliente,
    pedido: String(p.orderId),
    itens,
    // Sem moeda, a API assume BRL (`PedidoDoScript`).
    moeda: p.currency ? String(p.currency).toUpperCase() : undefined,
    total: p.total == null ? undefined : Number(p.total),
  };
}
