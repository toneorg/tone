// Catálogo Shopify pelo `/products.json` público, sem credencial.
// Origem: toneorg/widget@542cd9e:server/catalog/shopify.ts (paginação, imagens por variante).
import { type Buscar, fetchEducado } from "../http/educado.ts";
import type { FonteDeCatalogo, Imagem, ProdutoBruto } from "../tipos.ts";
import { buscarJson, centavos, type Json, lista, obj, origemDe, texto, textoOuNulo } from "./comum.ts";
import { type ImagemDaGaleria, OPCAO_DE_COR, produtoBrutoShopify } from "./shopify-comum.ts";

const POR_PAGINA = 250;
const MAX_PAGINAS = 40;

export interface OpcoesShopifyPublica {
  buscar?: Buscar;
  /** Lê só este produto (`/products/{handle}.json`): um pedido em vez do catálogo inteiro. */
  handle?: string;
  porPagina?: number;
  maxPaginas?: number;
}

const urlAbsoluta = (src: string) => (src.startsWith("//") ? `https:${src}` : src);

function imagemDaGaleria(bruta: unknown): ImagemDaGaleria | null {
  const i = obj(bruta);
  const url = texto(i.src);
  return url ? { posicao: Number(i.position) || 0, url: urlAbsoluta(url), rotulo: texto(i.alt) } : null;
}

function destaque(bruta: unknown): Imagem | null {
  const i = obj(bruta);
  const url = texto(i.src);
  return url ? { url: urlAbsoluta(url), rotulo: texto(i.alt) } : null;
}

/** Qual das opções (option1..3) diz a cor; nulo quando nenhuma diz. */
function indiceDaCor(produto: Json): number | null {
  const indice = lista(produto.options).findIndex((o) => OPCAO_DE_COR.test(texto(obj(o).name)));
  return indice >= 0 ? indice + 1 : null;
}

export function produtoShopify(bruto: unknown, origem: string): ProdutoBruto {
  const p = obj(bruto);
  const handle = texto(p.handle);
  const cor = indiceDaCor(p);
  return produtoBrutoShopify({
    id: texto(p.id),
    titulo: texto(p.title),
    handle,
    url: `${origem}/products/${handle}`,
    marca: textoOuNulo(p.vendor),
    tipo: texto(p.product_type),
    galeria: lista(p.images)
      .map(imagemDaGaleria)
      .filter((i): i is ImagemDaGaleria => i !== null),
    variantes: lista(p.variants)
      .map(obj)
      .map((v) => ({
        id: texto(v.id),
        rotuloTom: (cor ? texto(v[`option${cor}`]) : "") || texto(v.title),
        sku: textoOuNulo(v.sku),
        // `/products.json` não traz o código de barras; a Admin API traz (shopify-admin.ts).
        ean: null,
        disponivel: v.available !== false,
        precoCentavos: centavos(v.price),
        destaque: destaque(v.featured_image),
      })),
  });
}

/** Lê o catálogo de uma loja Shopify (ou um produto dela) pelo JSON público da vitrine. */
export function shopifyPublica(urlDaLoja: string, opcoes: OpcoesShopifyPublica = {}): FonteDeCatalogo {
  const origem = origemDe(urlDaLoja);
  const buscar = opcoes.buscar ?? fetchEducado();
  const porPagina = opcoes.porPagina ?? POR_PAGINA;
  const maxPaginas = opcoes.maxPaginas ?? MAX_PAGINAS;

  return {
    plataforma: "shopify",
    async ler() {
      if (opcoes.handle) {
        const url = `${origem}/products/${encodeURIComponent(opcoes.handle)}.json`;
        const corpo = obj(await buscarJson(buscar, url, "produto shopify"));
        return { produtos: [produtoShopify(corpo.product, origem)], avisos: [] };
      }
      const produtos: ProdutoBruto[] = [];
      for (let pagina = 1; pagina <= maxPaginas; pagina++) {
        const url = `${origem}/products.json?limit=${porPagina}&page=${pagina}`;
        const lote = lista(obj(await buscarJson(buscar, url, "catálogo shopify")).products);
        for (const p of lote) produtos.push(produtoShopify(p, origem));
        if (lote.length < porPagina) return { produtos, avisos: [] };
      }
      return { produtos, avisos: [`parou no limite de ${maxPaginas} páginas de ${porPagina} produtos`] };
    },
  };
}
