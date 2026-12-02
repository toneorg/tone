// Catálogo VTEX pela busca pública (`/api/catalog_system/pub/products/search`), sem credencial.
// Usada por Época, Océane e outras. Páginas de 50 produtos; a busca não passa de `_from` 2500.
// Origem: toneorg/widget@542cd9e:server/catalog/vtex.ts (nome do Tom pela variação, hex) e
// toneorg/extension@3169641:apps/server/src/catalog/vtex.ts (EAN, vendedor padrão, URL na origem).
import { type Buscar, fetchEducado } from "../http/educado.ts";
import { ErroDeCatalogo, type FonteDeCatalogo, type ProdutoBruto, type VarianteBruta } from "../tipos.ts";
import { buscarJson, centavos, ean, type Json, lista, obj, origemDe, texto, textoOuNulo } from "./comum.ts";

const POR_PAGINA = 50;
const MAX_FROM = 2500;

export interface OpcoesVtex {
  buscar?: Buscar;
  /** Texto livre (`ft`): "base vult". */
  busca?: string;
  /** Categoria na numeração da loja (`fq=C:/1/4/`). */
  categoria?: string;
  /** Lê só este produto pelo `linkText` (o trecho antes de `/p` na URL). */
  produto?: string;
  /** Teto de produtos lidos de uma busca, para não varrer o catálogo inteiro sem querer. */
  maxProdutos?: number;
}

const hexDe = (item: Json): string | null => {
  const bruto = texto(lista(item.hexadecimal)[0]).replace(/^#/, "");
  return /^[0-9a-f]{6}$/i.test(bruto) ? `#${bruto.toLowerCase()}` : null;
};

/** O nome do Tom de um SKU: o valor da primeira variação que não é hex ("cor sku": "225N"). */
function rotuloTom(item: Json): string {
  for (const variacao of lista(item.variations).map(texto)) {
    if (/^hex/i.test(variacao)) continue;
    const valor = texto(lista(item[variacao])[0]);
    if (valor) return valor;
  }
  return texto(item.name);
}

function variante(item: Json, urlProduto: string): VarianteBruta {
  const vendedores = lista(item.sellers).map(obj);
  const vendedor = vendedores.find((v) => v.sellerDefault === true) ?? vendedores[0] ?? {};
  const oferta = obj(vendedor.commertialOffer);
  const refId = lista(item.referenceId)
    .map(obj)
    .find((r) => texto(r.Key) === "RefId");
  const id = texto(item.itemId);
  return {
    externoId: id,
    rotuloTom: rotuloTom(item),
    sku: textoOuNulo(refId?.Value) ?? id,
    ean: ean(item.ean),
    disponivel: oferta.IsAvailable === true && Number(oferta.AvailableQuantity ?? 1) > 0,
    precoCentavos: centavos(oferta.Price),
    url: `${urlProduto}?skuId=${id}`,
    imagens: lista(item.images)
      .map(obj)
      .flatMap((i) => {
        const url = texto(i.imageUrl);
        return url ? [{ url, rotulo: texto(i.imageText) || texto(i.imageLabel) }] : [];
      }),
    hexPublicado: hexDe(item),
  };
}

export function produtoVtex(bruto: unknown, origem: string): ProdutoBruto {
  const p = obj(bruto);
  const handle = texto(p.linkText);
  const url = `${origem}/${handle}/p`;
  return {
    externoId: texto(p.productId),
    titulo: texto(p.productName),
    handle,
    url,
    marca: textoOuNulo(p.brand),
    tipo: texto(lista(p.categories)[0]),
    variantes: lista(p.items).map((i) => variante(obj(i), url)),
  };
}

async function lerProdutos(buscar: Buscar, url: string, contexto: string): Promise<unknown[]> {
  const corpo = await buscarJson(buscar, url, contexto);
  if (!Array.isArray(corpo)) throw new ErroDeCatalogo(`${contexto}: a resposta não é uma lista de produtos`, null);
  return corpo;
}

/** Lê produtos de uma loja VTEX: um produto, uma busca ou uma categoria. */
export function vtexBusca(urlDaLoja: string, opcoes: OpcoesVtex = {}): FonteDeCatalogo {
  const origem = origemDe(urlDaLoja);
  const buscar = opcoes.buscar ?? fetchEducado();
  const base = `${origem}/api/catalog_system/pub/products/search`;
  const maxProdutos = Math.min(opcoes.maxProdutos ?? MAX_FROM, MAX_FROM);

  return {
    plataforma: "vtex",
    async ler() {
      if (opcoes.produto) {
        const url = `${base}/${encodeURIComponent(opcoes.produto)}/p`;
        const lidos = await lerProdutos(buscar, url, "produto vtex");
        return { produtos: lidos.map((p) => produtoVtex(p, origem)), avisos: [] };
      }
      const filtro = new URLSearchParams();
      if (opcoes.busca) filtro.set("ft", opcoes.busca);
      if (opcoes.categoria) filtro.set("fq", `C:${opcoes.categoria}`);
      const produtos: ProdutoBruto[] = [];
      for (let de = 0; de < maxProdutos; de += POR_PAGINA) {
        const pagina = new URLSearchParams(filtro);
        pagina.set("_from", String(de));
        pagina.set("_to", String(de + POR_PAGINA - 1));
        const lote = await lerProdutos(buscar, `${base}?${pagina}`, "busca vtex");
        for (const p of lote) produtos.push(produtoVtex(p, origem));
        if (lote.length < POR_PAGINA) return { produtos, avisos: [] };
      }
      return { produtos, avisos: [`parou em ${maxProdutos} produtos; estreite com --busca ou --categoria`] };
    },
  };
}
