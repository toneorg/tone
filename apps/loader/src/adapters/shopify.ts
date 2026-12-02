// Adapter Shopify (Online Store 2.0). Lê o produto de `ShopifyAnalytics.meta` (ou o handle da URL) e
// usa a Ajax API do tema: `/cart/add.js` e `/cart/update.js`. Os atributos de carrinho (`attributes`)
// viram `note_attributes` do pedido no webhook `orders/create` (RF-501).
// Adaptado de toneorg/widget@542cd9e:loader/src/adapters/shopify.ts.
import type { Adapter, ProdutoDaPagina, ResultadoDoCarrinho } from "./tipos.ts";

type Meta = {
  page?: { pageType?: string; resourceId?: number | string; customerId?: number | string };
  product?: { id?: number | string };
};

const meta = (): Meta | undefined =>
  (window as unknown as { ShopifyAnalytics?: { meta?: Meta } }).ShopifyAnalytics?.meta;

const postar = (caminho: string, corpo: unknown): Promise<Response> =>
  fetch(caminho, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(corpo),
  });

const HANDLE_NA_URL = /\/products\/([^/?#]+)/;

export function shopify(): Adapter {
  return {
    produto(): ProdutoDaPagina | null {
      const m = meta();
      const id = m?.product?.id ?? (m?.page?.pageType === "product" ? m.page.resourceId : undefined);
      if (id != null) return { id: String(id) };
      if (m?.page?.pageType && m.page.pageType !== "product") return null;
      const handle = HANDLE_NA_URL.exec(location.pathname)?.[1];
      return handle ? { handle: decodeURIComponent(handle) } : null;
    },

    cliente() {
      const id = meta()?.page?.customerId;
      return id == null ? undefined : String(id);
    },

    ancoraPadrao: 'form[action*="/cart/add"]',

    async adicionar(variante, quantidade, visitante, recomendacao): Promise<ResultadoDoCarrinho> {
      const add = await postar("/cart/add.js", {
        items: [
          {
            id: /^\d+$/.test(variante) ? Number(variante) : variante,
            quantity: quantidade,
            // Propriedade de linha com "_": a Shopify esconde no checkout, mas guarda no pedido.
            properties: { _tone_rec: recomendacao },
          },
        ],
      });
      // 422 é a resposta da Ajax API para "esgotado" / quantidade indisponível.
      if (add.status === 422) return { ok: false, erro: "sem_estoque" };
      if (!add.ok) return { ok: false, erro: "falha" };
      const update = await postar("/cart/update.js", { attributes: { _tone_vid: visitante, _tone_rec: recomendacao } });
      return update.ok ? { ok: true } : { ok: false, erro: "falha" };
    },

    async marcarVisitante(visitante) {
      await postar("/cart/update.js", { attributes: { _tone_vid: visitante } });
    },
  };
}
