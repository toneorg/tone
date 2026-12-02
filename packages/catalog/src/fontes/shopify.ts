// Catálogo Shopify pelo `/products.json` público, sem credencial.
// Origem: toneorg/widget@542cd9e:server/catalog/shopify.ts (paginação, imagens por variante).
import { type Buscar, fetchEducado } from "../http/educado.ts";
import type { FonteDeCatalogo, Imagem, ProdutoBruto, VarianteBruta } from "../tipos.ts";
import { centavos, type Json, lerJson, lista, obj, origemDe, texto, textoOuNulo } from "./comum.ts";

const POR_PAGINA = 250;
const MAX_PAGINAS = 40;

/** Nome de opção que diz a cor da variante. */
export const OPCAO_DE_COR = /\b(cor|cores|color|colou?r|tom|tons|tonalidade|shade)\b/i;

export interface OpcoesShopifyPublica {
  buscar?: Buscar;
  /** Lê só este produto (`/products/{handle}.json`): um pedido em vez do catálogo inteiro. */
  handle?: string;
  porPagina?: number;
  maxPaginas?: number;
}

interface ImagemShopify {
  id: unknown;
  position: number;
  src: string;
  alt: string;
  variantIds: string[];
}

function imagemShopify(bruta: unknown): ImagemShopify | null {
  const i = obj(bruta);
  const src = texto(i.src);
  if (!src) return null;
  return {
    id: i.id,
    position: Number(i.position) || 0,
    src: src.startsWith("//") ? `https:${src}` : src,
    alt: texto(i.alt),
    variantIds: lista(i.variant_ids).map(texto),
  };
}

const paraImagem = (i: ImagemShopify): Imagem => ({ url: i.src, rotulo: i.alt });

/**
 * As imagens de cada variante. A que a loja liga à variante vem primeiro; depois as da galeria
 * que a seguem até a imagem da próxima variante (lojas como a Vizzela publicam a galeria de cada
 * Tom em sequência: 1046-1 ligada à "Cor 01", 1046-2…1046-8 soltas, 1047-1 ligada à "Cor 02").
 * Um produto com uma variante só fica com todas as imagens.
 */
function imagensPorVariante(produto: Json, variantes: Json[]): Map<string, Imagem[]> {
  const galeria = lista(produto.images)
    .map(imagemShopify)
    .filter((i): i is ImagemShopify => i !== null)
    .sort((a, b) => a.position - b.position);
  const resultado = new Map<string, Imagem[]>();
  if (variantes.length === 1) {
    resultado.set(texto(variantes[0]?.id), galeria.map(paraImagem));
    return resultado;
  }
  const ligadas = galeria.filter((i) => i.variantIds.length > 0);
  for (const v of variantes) {
    const id = texto(v.id);
    const destaque = imagemShopify(v.featured_image);
    const propria = destaque ? (galeria.find((i) => i.src === destaque.src) ?? destaque) : null;
    const imagens: ImagemShopify[] = propria ? [propria] : [];
    if (propria) {
      const proxima = ligadas.find((i) => i.position > propria.position && !i.variantIds.includes(id));
      for (const i of galeria) {
        const naSequencia = i.position > propria.position && (!proxima || i.position < proxima.position);
        if (naSequencia && i.variantIds.length === 0) imagens.push(i);
      }
    }
    for (const i of ligadas) if (i.variantIds.includes(id) && !imagens.includes(i)) imagens.push(i);
    // A galeria às vezes vem sem alt; o da imagem de destaque da variante vale para ela.
    const comRotulo = imagens.map((i) => (i === propria && destaque ? { ...i, alt: i.alt || destaque.alt } : i));
    resultado.set(id, comRotulo.map(paraImagem));
  }
  return resultado;
}

/** Qual das opções (option1..3) diz a cor; nulo quando nenhuma diz. */
function indiceDaCor(produto: Json): number | null {
  const indice = lista(produto.options).findIndex((o) => OPCAO_DE_COR.test(texto(obj(o).name)));
  return indice >= 0 ? indice + 1 : null;
}

export function produtoShopify(bruto: unknown, origem: string): ProdutoBruto {
  const p = obj(bruto);
  const handle = texto(p.handle);
  const url = `${origem}/products/${handle}`;
  const variantes = lista(p.variants).map(obj);
  const imagens = imagensPorVariante(p, variantes);
  const cor = indiceDaCor(p);
  return {
    externoId: texto(p.id),
    titulo: texto(p.title),
    handle,
    url,
    marca: textoOuNulo(p.vendor),
    tipo: texto(p.product_type),
    variantes: variantes.map(
      (v): VarianteBruta => ({
        externoId: texto(v.id),
        rotuloTom: (cor ? texto(v[`option${cor}`]) : "") || texto(v.title),
        sku: textoOuNulo(v.sku),
        // `/products.json` não traz o código de barras; a Admin API traz (shopify-admin.ts).
        ean: null,
        disponivel: v.available !== false,
        precoCentavos: centavos(v.price),
        url: `${url}?variant=${texto(v.id)}`,
        imagens: imagens.get(texto(v.id)) ?? [],
        hexPublicado: null,
      }),
    ),
  };
}

/** Lê o catálogo de uma loja Shopify (ou um produto dela) pelo JSON público da vitrine. */
export function shopifyPublica(urlDaLoja: string, opcoes: OpcoesShopifyPublica = {}): FonteDeCatalogo {
  const origem = origemDe(urlDaLoja);
  const buscar = opcoes.buscar ?? fetchEducado();
  const porPagina = opcoes.porPagina ?? POR_PAGINA;
  const maxPaginas = opcoes.maxPaginas ?? MAX_PAGINAS;
  const cabecalhos = { headers: { accept: "application/json" } };

  return {
    plataforma: "shopify",
    async ler() {
      if (opcoes.handle) {
        const url = `${origem}/products/${encodeURIComponent(opcoes.handle)}.json`;
        const corpo = obj(await lerJson(await buscar(url, cabecalhos), "produto shopify"));
        return [produtoShopify(corpo.product, origem)];
      }
      const produtos: ProdutoBruto[] = [];
      for (let pagina = 1; pagina <= maxPaginas; pagina++) {
        const url = `${origem}/products.json?limit=${porPagina}&page=${pagina}`;
        const doLote = lista(obj(await lerJson(await buscar(url, cabecalhos), "catálogo shopify")).products);
        for (const p of doLote) produtos.push(produtoShopify(p, origem));
        if (doLote.length < porPagina) break;
      }
      return produtos;
    },
  };
}
