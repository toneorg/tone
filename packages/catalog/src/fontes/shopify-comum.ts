// O que as duas fontes Shopify (vitrine e Admin API) têm em comum: a opção de cor, as imagens de
// cada variante e o formato do produto bruto.
import type { Imagem, ProdutoBruto } from "../tipos.ts";

/** Nome de opção que diz a cor da variante. */
export const OPCAO_DE_COR = /\b(cor|cores|color|colou?r|tom|tons|tonalidade|shade)\b/i;

/** Uma imagem da galeria do produto, na ordem da galeria. */
export interface ImagemDaGaleria {
  posicao: number;
  url: string;
  rotulo: string;
}

export interface VarianteShopify {
  id: string;
  rotuloTom: string;
  sku: string | null;
  ean: string | null;
  disponivel: boolean;
  precoCentavos: number | null;
  /** A imagem que a loja liga à variante. */
  destaque: Imagem | null;
}

export interface ProdutoShopify {
  id: string;
  titulo: string;
  handle: string;
  url: string;
  marca: string | null;
  tipo: string;
  galeria: ImagemDaGaleria[];
  variantes: VarianteShopify[];
}

const semQuery = (url: string): string => url.replace(/[?#].*$/, "");

/**
 * As imagens de cada variante. A que a loja liga à variante vem primeiro; depois as da galeria
 * que a seguem até a imagem de destaque de outra variante (lojas como a Vizzela publicam a galeria
 * de cada Tom em sequência: 1046-1 ligada à "Cor 01", 1046-2…1046-8 soltas, 1047-1 da "Cor 02").
 * Um produto com uma variante só fica com a galeria inteira.
 */
export function imagensPorVariante(galeria: ImagemDaGaleria[], variantes: VarianteShopify[]): Map<string, Imagem[]> {
  const ordem = [...galeria].sort((a, b) => a.posicao - b.posicao);
  const resultado = new Map<string, Imagem[]>();
  const paraImagem = (i: ImagemDaGaleria): Imagem => ({ url: i.url, rotulo: i.rotulo });
  if (variantes.length === 1 && variantes[0]) {
    resultado.set(variantes[0].id, ordem.map(paraImagem));
    return resultado;
  }
  const naGaleria = (destaque: Imagem | null) =>
    destaque ? ordem.find((i) => semQuery(i.url) === semQuery(destaque.url)) : undefined;
  const posicoesDeDestaque = variantes.map((v) => ({ id: v.id, posicao: naGaleria(v.destaque)?.posicao }));

  for (const v of variantes) {
    if (!v.destaque) {
      resultado.set(v.id, []);
      continue;
    }
    // A galeria às vezes vem sem alt; o da imagem de destaque da variante vale para ela.
    const imagens: Imagem[] = [
      { url: v.destaque.url, rotulo: v.destaque.rotulo || naGaleria(v.destaque)?.rotulo || "" },
    ];
    const inicio = naGaleria(v.destaque)?.posicao;
    if (inicio !== undefined) {
      const fins = posicoesDeDestaque.flatMap((p) =>
        p.id !== v.id && p.posicao !== undefined && p.posicao > inicio ? [p.posicao] : [],
      );
      const fim = fins.length ? Math.min(...fins) : Number.POSITIVE_INFINITY;
      for (const i of ordem) if (i.posicao > inicio && i.posicao < fim) imagens.push(paraImagem(i));
    }
    resultado.set(v.id, imagens);
  }
  return resultado;
}

/** O produto bruto a partir do que as duas fontes Shopify leem. */
export function produtoBrutoShopify(p: ProdutoShopify): ProdutoBruto {
  const imagens = imagensPorVariante(p.galeria, p.variantes);
  const capa = [...p.galeria].sort((a, b) => a.posicao - b.posicao)[0]?.url ?? "";
  return {
    externoId: p.id,
    titulo: p.titulo,
    handle: p.handle,
    url: p.url,
    marca: p.marca,
    tipo: p.tipo,
    imagem: /^https:\/\//.test(capa) ? capa : null,
    variantes: p.variantes.map((v) => ({
      externoId: v.id,
      rotuloTom: v.rotuloTom,
      sku: v.sku,
      ean: v.ean,
      disponivel: v.disponivel,
      precoCentavos: v.precoCentavos,
      url: `${p.url}?variant=${v.id}`,
      imagens: imagens.get(v.id) ?? [],
      hexPublicado: null,
    })),
  };
}
