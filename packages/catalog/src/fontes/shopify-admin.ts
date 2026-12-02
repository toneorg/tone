// Catálogo Shopify pela Admin API GraphQL, com o token do app instalado na Loja. Diferente do
// `/products.json`, traz o código de barras (EAN) de cada variante.
import { type Buscar, fetchEducado } from "../http/educado.ts";
import { ErroDeCatalogo, type FonteDeCatalogo, type Imagem, type ProdutoBruto } from "../tipos.ts";
import { centavos, ean, type Json, lerJson, lista, obj, texto, textoOuNulo } from "./comum.ts";
import { type ImagemDaGaleria, OPCAO_DE_COR, produtoBrutoShopify } from "./shopify-comum.ts";

export const VERSAO_ADMIN_PADRAO = "2025-10";
/**
 * O custo de uma consulta multiplica as conexões aninhadas: 5 produtos × (100 variantes + 10
 * mídias) fica perto de 560 pontos, abaixo do teto de 1000 por consulta.
 */
const POR_PAGINA = 5;
const MAX_PAGINAS = 2000;
const TENTATIVAS_THROTTLED = 5;

export const CONSULTA_PRODUTOS = `query Produtos($primeiros: Int!, $depois: String, $busca: String) {
  products(first: $primeiros, after: $depois, query: $busca) {
    pageInfo { hasNextPage endCursor }
    nodes {
      legacyResourceId title handle vendor productType onlineStoreUrl
      media(first: 10) { nodes { ... on MediaImage { image { url altText } } } }
      variants(first: 100) {
        pageInfo { hasNextPage }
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
  dormir?: (ms: number) => Promise<void>;
}

const imagem = (bruta: unknown): Imagem | null => {
  const i = obj(bruta);
  const url = texto(i.url);
  return url ? { url, rotulo: texto(i.altText) } : null;
};

function produtoAdmin(bruto: unknown, vitrine: string): ProdutoBruto {
  const p = obj(bruto);
  const handle = texto(p.handle);
  return produtoBrutoShopify({
    id: texto(p.legacyResourceId),
    titulo: texto(p.title),
    handle,
    url: texto(p.onlineStoreUrl) || `${vitrine}/products/${handle}`,
    marca: textoOuNulo(p.vendor),
    tipo: texto(p.productType),
    // A ordem das mídias é a da galeria.
    galeria: lista(obj(p.media).nodes).flatMap((m, posicao): ImagemDaGaleria[] => {
      const i = imagem(obj(m).image);
      return i ? [{ posicao, ...i }] : [];
    }),
    variantes: lista(obj(p.variants).nodes)
      .map(obj)
      .map((v) => {
        const cor = lista(v.selectedOptions)
          .map(obj)
          .find((o) => OPCAO_DE_COR.test(texto(o.name)));
        return {
          id: texto(v.legacyResourceId),
          rotuloTom: texto(cor?.value) || texto(v.title),
          sku: textoOuNulo(v.sku),
          ean: ean(v.barcode),
          disponivel: v.availableForSale !== false,
          precoCentavos: centavos(v.price),
          destaque: imagem(v.image),
        };
      }),
  });
}

/** Segundos até o balde de custo ter o que a consulta pede, pelo `throttleStatus` da resposta. */
function esperaDoThrottle(corpo: Json): number {
  const custo = obj(obj(corpo.extensions).cost);
  const estado = obj(custo.throttleStatus);
  const falta = Number(custo.requestedQueryCost) - Number(estado.currentlyAvailable);
  const taxa = Number(estado.restoreRate);
  return Number.isFinite(falta) && Number.isFinite(taxa) && taxa > 0 ? Math.max(1, Math.ceil(falta / taxa)) : 2;
}

/** Lê o catálogo pela Admin API GraphQL, de página em página pelo cursor. */
export function shopifyAdmin(opcoes: OpcoesShopifyAdmin): FonteDeCatalogo {
  const buscar = opcoes.buscar ?? fetchEducado();
  const dormir = opcoes.dormir ?? ((ms: number) => new Promise<void>((pronto) => setTimeout(pronto, ms)));
  const endpoint = `https://${opcoes.loja}/admin/api/${opcoes.versao ?? VERSAO_ADMIN_PADRAO}/graphql.json`;
  const vitrine = opcoes.vitrine ?? `https://${opcoes.loja}`;

  const pagina = async (depois: string | null): Promise<Json> => {
    for (let tentativa = 0; ; tentativa++) {
      const res = await buscar(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json", "x-shopify-access-token": opcoes.token },
        body: JSON.stringify({
          query: CONSULTA_PRODUTOS,
          variables: { primeiros: opcoes.porPagina ?? POR_PAGINA, depois, busca: opcoes.busca ?? null },
        }),
      });
      const corpo = obj(await lerJson(res, "admin api shopify"));
      const erros = lista(corpo.errors).map(obj);
      // O limite de custo vem como 200 com THROTTLED: espera o balde encher e pede de novo.
      const limitado = erros.some((e) => texto(obj(e.extensions).code) === "THROTTLED");
      if (limitado && tentativa < TENTATIVAS_THROTTLED) {
        await dormir(esperaDoThrottle(corpo) * 1000);
        continue;
      }
      if (erros.length > 0) {
        throw new ErroDeCatalogo(`admin api shopify: ${erros.map((e) => texto(e.message)).join("; ")}`, null);
      }
      return obj(obj(corpo.data).products);
    }
  };

  return {
    plataforma: "shopify",
    async ler() {
      const produtos: ProdutoBruto[] = [];
      const avisos: string[] = [];
      let depois: string | null = null;
      for (let n = 0; n < MAX_PAGINAS; n++) {
        const conexao = await pagina(depois);
        for (const bruto of lista(conexao.nodes)) {
          const produto = produtoAdmin(bruto, vitrine);
          produtos.push(produto);
          if (obj(obj(obj(bruto).variants).pageInfo).hasNextPage === true) {
            avisos.push(`${produto.titulo}: mais de 100 variantes, só as 100 primeiras foram lidas`);
          }
        }
        const info = obj(conexao.pageInfo);
        if (info.hasNextPage !== true) return { produtos, avisos };
        depois = texto(info.endCursor);
      }
      return { produtos, avisos: [...avisos, `parou no limite de ${MAX_PAGINAS} páginas`] };
    },
  };
}
