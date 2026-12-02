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
  /** Shopify: token da Admin API. Só é usado quando a URL é o domínio `.myshopify.com` da Loja. */
  token?: string;
  buscar?: Buscar;
  agora?: () => Date;
}

const PRODUTO_SHOPIFY = /\/products\/([^/?#]+?)(?:\.json)?\/?$/;
const PRODUTO_VTEX = /^\/([^/]+)\/p\/?$/;
const RECUSAS = new Set([401, 403, 429, STATUS_ROBOTS]);

/** O token só vai para o domínio da própria Admin API da Shopify, nunca para outro host. */
export const ehDominioAdmin = (url: URL): boolean => url.hostname.endsWith(".myshopify.com");

/**
 * Uma loja Shopify responde `/products.json` com uma lista `products`. Um 404 ou outra resposta
 * diz que não é Shopify; uma recusa (401, 403, 429, robots.txt) ou erro do servidor não diz nada,
 * e vira erro em vez de levar a importação para a plataforma errada.
 */
async function ehShopify(origem: string, buscar: Buscar): Promise<boolean> {
  const res = await buscar(`${origem}/products.json?limit=1`, { headers: { accept: "application/json" } });
  if (RECUSAS.has(res.status) || res.status >= 500) {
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

/** A plataforma: a informada; senão o que a URL diz; senão pergunta à loja se ela é Shopify. */
async function resolverPlataforma(pedido: PedidoDeImportacao, alvo: URL, buscar: Buscar): Promise<Plataforma> {
  if (pedido.plataforma) return pedido.plataforma;
  if (/\.xml$/i.test(alvo.pathname)) return "feed";
  if (PRODUTO_SHOPIFY.test(alvo.pathname) || (pedido.token && ehDominioAdmin(alvo))) return "shopify";
  if (PRODUTO_VTEX.test(alvo.pathname) || pedido.busca || pedido.categoria) return "vtex";
  return (await ehShopify(alvo.origin, buscar)) ? "shopify" : "vtex";
}

/** A fonte que lê o que a URL aponta. */
export async function escolherFonte(pedido: PedidoDeImportacao, buscar: Buscar): Promise<FonteDeCatalogo> {
  const alvo = new URL(pedido.url);
  switch (await resolverPlataforma(pedido, alvo, buscar)) {
    case "feed":
      return feedGoogle(pedido.url, { buscar });
    case "shopify": {
      if (pedido.token && ehDominioAdmin(alvo)) {
        return shopifyAdmin({ loja: alvo.host, token: pedido.token, buscar });
      }
      const handle = PRODUTO_SHOPIFY.exec(alvo.pathname)?.[1];
      return shopifyPublica(alvo.origin, { handle, buscar });
    }
    case "vtex": {
      const produto = PRODUTO_VTEX.exec(alvo.pathname)?.[1];
      return vtexBusca(alvo.origin, { buscar, produto, busca: pedido.busca, categoria: pedido.categoria });
    }
  }
}

export async function importar(pedido: PedidoDeImportacao): Promise<Importacao> {
  const buscar = pedido.buscar ?? fetchEducado();
  const fonte = await escolherFonte(pedido, buscar);
  const { produtos, avisos } = await fonte.ler();
  const { linhas, ignorados } = montarLinhas(produtos, fonte.plataforma, pedido);
  return {
    fonte: pedido.url,
    plataforma: fonte.plataforma,
    lidoEm: (pedido.agora?.() ?? new Date()).toISOString(),
    produtosLidos: produtos.length,
    linhas,
    ignorados,
    avisos,
  };
}
