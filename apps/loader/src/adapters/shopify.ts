// Adapter Shopify (Online Store 2.0). Lê o produto de `ShopifyAnalytics.meta` (ou o handle da URL) e
// usa a Ajax API do tema: `/cart/add.js` e `/cart/update.js`, sob `Shopify.routes.root` (lojas com
// idioma ou mercado no caminho). Os atributos de carrinho (`attributes`) viram `note_attributes` do
// pedido no webhook `orders/create` (RF-501).
// Adaptado de toneorg/widget@542cd9e:loader/src/adapters/shopify.ts.
import type { Adapter, ProdutoDaPagina, ResultadoDoCarrinho } from "./tipos.ts";

type Meta = {
  page?: { pageType?: string; resourceId?: number | string; customerId?: number | string };
  product?: { id?: number | string };
};

type JanelaShopify = {
  ShopifyAnalytics?: { meta?: Meta };
  Shopify?: { routes?: { root?: string } };
  /** Posto pelo app embed da tone (`apps/shopify`), com o `customer.id` do Liquid. */
  toneShopify?: { cliente?: number | string | null };
};
const janela = () => window as unknown as JanelaShopify;
const meta = (): Meta | undefined => janela().ShopifyAnalytics?.meta;

/** `Shopify.routes.root` com barra no fim: lojas com idioma ou mercado no caminho (`/en/`). */
const raiz = (): string => {
  const r = janela().Shopify?.routes?.root ?? "/";
  return r.endsWith("/") ? r : `${r}/`;
};

const postar = (caminho: string, corpo: unknown): Promise<Response> => {
  return fetch(`${raiz()}${caminho}`, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(corpo),
  });
};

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
      const id = janela().toneShopify?.cliente ?? meta()?.page?.customerId;
      return id == null ? undefined : String(id);
    },

    // O cookie `cart` da Shopify muda quando o checkout fecha um carrinho e abre outro.
    idDoCarrinho: () => /(?:^|;\s*)cart=([^;]*)/.exec(document.cookie)?.[1] ?? "",

    ancoraPadrao: 'form[action*="/cart/add"]',

    url: (d) =>
      d.tipo === "carrinho"
        ? `${raiz()}cart`
        : /^[\w.-]{1,255}$/.test(d.handle)
          ? `${raiz()}products/${d.handle}`
          : null,

    async adicionar(pedido, visitante): Promise<ResultadoDoCarrinho> {
      const { variante, quantidade, recomendacao } = pedido;
      const add = await postar("cart/add.js", {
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
      // A Variante já entrou: os atributos são melhor esforço (a propriedade da linha já leva o
      // `_tone_rec`), para o Widget não oferecer tentar de novo e duplicar o item.
      await postar("cart/update.js", { attributes: { _tone_vid: visitante, _tone_rec: recomendacao } }).catch(
        () => undefined,
      );
      return { ok: true };
    },

    async marcarVisitante(visitante) {
      await postar("cart/update.js", { attributes: { _tone_vid: visitante } });
    },
  };
}
