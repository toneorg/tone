// Catálogo Shopify pela Admin API GraphQL, com o token do app instalado na Loja. Diferente do
// `/products.json`, traz o código de barras (EAN) de cada variante.
import { type Buscar, fetchEducado } from "../http/educado.ts";
import { ErroDeCatalogo, type FonteDeCatalogo, type Imagem, type ProdutoBruto } from "../tipos.ts";
import { centavos, ean, type Json, lerJson, lista, obj, texto, textoOuNulo } from "./comum.ts";
import { OPCAO_DE_COR } from "./shopify.ts";

export const VERSAO_ADMIN_PADRAO = "2025-10";
const POR_PAGINA = 50;
const MAX_PAGINAS = 100;

export const CONSULTA_PRODUTOS = `query Produtos($primeiros: Int!, $depois: String, $busca: String) {
  products(first: $primeiros, after: $depois, query: $busca) {
    pageInfo { hasNextPage endCursor }
    nodes {
      legacyResourceId title handle vendor productType onlineStoreUrl
      media(first: 50) { nodes { ... on MediaImage { image { url altText } } } }
      variants(first: 100) {
        nodes {
          legacyResourceId title sku barcode availableForSale price
          selectedOptions { name value }
          image { url altText }
        }
      }
    }
  }
}`;

export interface OpcoesShopifyAdmin {
  /** Domínio `.myshopify.com` da Loja. */
  loja: string;
  token: string;
  versao?: string;
  /** Filtro de busca da Admin API (`product_type:Base`, `title:*Cover*`). */
  busca?: string;
  /** Origem da vitrine, para as URLs de produto quando `onlineStoreUrl` vem vazio. */
  vitrine?: string;
  buscar?: Buscar;
  porPagina?: number;
}

const imagem = (bruta: unknown): Imagem | null => {
  const i = obj(bruta);
  const url = texto(i.url);
  return url ? { url, rotulo: texto(i.altText) } : null;
};

function produtoAdmin(bruto: unknown, vitrine: string): ProdutoBruto {
  const p = obj(bruto);
  const handle = texto(p.handle);
  const url = texto(p.onlineStoreUrl) || `${vitrine}/products/${handle}`;
  const variantes = lista(obj(p.variants).nodes).map(obj);
  const galeria = lista(obj(p.media).nodes)
    .map((m) => imagem(obj(m).image))
    .filter((i): i is Imagem => i !== null);
  return {
    externoId: texto(p.legacyResourceId),
    titulo: texto(p.title),
    handle,
    url,
    marca: textoOuNulo(p.vendor),
    tipo: texto(p.productType),
    variantes: variantes.map((v) => {
      const opcoes = lista(v.selectedOptions).map(obj);
      const cor = opcoes.find((o) => OPCAO_DE_COR.test(texto(o.name)));
      const propria = imagem(v.image);
      const id = texto(v.legacyResourceId);
      return {
        externoId: id,
        rotuloTom: texto(cor?.value) || texto(v.title),
        sku: textoOuNulo(v.sku),
        ean: ean(v.barcode),
        disponivel: v.availableForSale !== false,
        precoCentavos: centavos(v.price),
        url: `${url}?variant=${id}`,
        imagens: propria ? [propria] : variantes.length === 1 ? galeria : [],
        hexPublicado: null,
      };
    }),
  };
}

/** Lê o catálogo pela Admin API GraphQL, de página em página pelo cursor. */
export function shopifyAdmin(opcoes: OpcoesShopifyAdmin): FonteDeCatalogo {
  const buscar = opcoes.buscar ?? fetchEducado();
  const endpoint = `https://${opcoes.loja}/admin/api/${opcoes.versao ?? VERSAO_ADMIN_PADRAO}/graphql.json`;
  const vitrine = opcoes.vitrine ?? `https://${opcoes.loja}`;

  const pagina = async (depois: string | null): Promise<Json> => {
    const res = await buscar(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json", "x-shopify-access-token": opcoes.token },
      body: JSON.stringify({
        query: CONSULTA_PRODUTOS,
        variables: { primeiros: opcoes.porPagina ?? POR_PAGINA, depois, busca: opcoes.busca ?? null },
      }),
    });
    const corpo = obj(await lerJson(res, "admin api shopify"));
    const erros = lista(corpo.errors);
    if (erros.length > 0) {
      throw new ErroDeCatalogo(`admin api shopify: ${erros.map((e) => texto(obj(e).message)).join("; ")}`, null);
    }
    return obj(obj(corpo.data).products);
  };

  return {
    plataforma: "shopify",
    async ler() {
      const produtos: ProdutoBruto[] = [];
      let depois: string | null = null;
      for (let n = 0; n < MAX_PAGINAS; n++) {
        const conexao = await pagina(depois);
        for (const p of lista(conexao.nodes)) produtos.push(produtoAdmin(p, vitrine));
        const info = obj(conexao.pageInfo);
        if (info.hasNextPage !== true) break;
        depois = texto(info.endCursor);
      }
      return produtos;
    },
  };
}
