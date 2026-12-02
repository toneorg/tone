// Uma importação de ponta a ponta: escolhe a fonte pela URL, lê o catálogo e monta as Linhas.
import { feedGoogle } from "./fontes/feed-google.ts";
import { shopifyPublica } from "./fontes/shopify.ts";
import { shopifyAdmin } from "./fontes/shopify-admin.ts";
import { vtexBusca } from "./fontes/vtex.ts";
import { type Buscar, fetchEducado, STATUS_ROBOTS } from "./http/educado.ts";
import { montarLinhas, type OpcoesLinhas } from "./linhas.ts";
import { ErroDeCatalogo, type FonteDeCatalogo, type Importacao, type Plataforma } from "./tipos.ts";

export interface PedidoDeImportacao extends OpcoesLinhas {
  /** Loja, produto (`/products/{handle}`, `/{slug}/p`) ou feed XML. */
  url: string;
  /** Força a plataforma em vez de descobrir pela URL. */
  plataforma?: Plataforma;
  /** VTEX: texto livre da busca. */
  busca?: string;
  /** VTEX: categoria (`/1/4/`). */
  categoria?: string;
  /** Shopify: token da Admin API; a URL é então o domínio `.myshopify.com`. */
  token?: string;
  buscar?: Buscar;
  agora?: () => Date;
}

const PRODUTO_SHOPIFY = /\/products\/([^/?#]+?)(?:\.json)?\/?$/;
const PRODUTO_VTEX = /^\/([^/]+)\/p\/?$/;

/**
 * Uma loja Shopify responde `/products.json` com uma lista `products`. Um 404 ou outra resposta
 * diz que não é Shopify; uma recusa (403, 429, robots.txt) ou erro do servidor não diz nada, e
 * vira erro em vez de levar a importação para a plataforma errada.
 */
async function ehShopify(origem: string, buscar: Buscar): Promise<boolean> {
  const res = await buscar(`${origem}/products.json?limit=1`, { headers: { accept: "application/json" } });
  if (res.status === 403 || res.status === 429 || res.status === STATUS_ROBOTS || res.status >= 500) {
    throw new ErroDeCatalogo(
      `${origem} recusou o /products.json (${res.status}); tente mais tarde ou informe --plataforma`,
      res.status,
    );
  }
  if (!res.ok) return false;
  try {
    const corpo: unknown = await res.json();
    return Array.isArray((corpo as { products?: unknown })?.products);
  } catch {
    return false;
  }
}

/** A fonte que lê o que a URL aponta. Sem pista na URL, pergunta à loja se ela é Shopify. */
export async function escolherFonte(pedido: PedidoDeImportacao, buscar: Buscar): Promise<FonteDeCatalogo> {
  const alvo = new URL(pedido.url);
  if (pedido.plataforma === "feed" || /\.xml$/i.test(alvo.pathname)) return feedGoogle(pedido.url, { buscar });
  if (pedido.token) {
    return shopifyAdmin({ loja: alvo.host, token: pedido.token, vitrine: alvo.origin, busca: pedido.busca, buscar });
  }
  const handle = PRODUTO_SHOPIFY.exec(alvo.pathname)?.[1];
  if (handle && pedido.plataforma !== "vtex") return shopifyPublica(alvo.origin, { handle, buscar });
  const vtex = { buscar, busca: pedido.busca, categoria: pedido.categoria };
  const slug = PRODUTO_VTEX.exec(alvo.pathname)?.[1];
  if (slug && pedido.plataforma !== "shopify") return vtexBusca(alvo.origin, { ...vtex, produto: slug });
  if (pedido.plataforma === "vtex" || pedido.busca || pedido.categoria) return vtexBusca(alvo.origin, vtex);
  if (pedido.plataforma === "shopify" || (await ehShopify(alvo.origin, buscar))) {
    return shopifyPublica(alvo.origin, { buscar });
  }
  return vtexBusca(alvo.origin, vtex);
}

export async function importar(pedido: PedidoDeImportacao): Promise<Importacao> {
  const buscar = pedido.buscar ?? fetchEducado();
  const fonte = await escolherFonte(pedido, buscar);
  const produtos = await fonte.ler();
  const { linhas, ignorados } = montarLinhas(produtos, fonte.plataforma, pedido);
  return {
    fonte: pedido.url,
    plataforma: fonte.plataforma,
    lidoEm: (pedido.agora?.() ?? new Date()).toISOString(),
    produtosLidos: produtos.length,
    linhas,
    ignorados,
  };
}
