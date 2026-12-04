// Tipos do catálogo importado. Duas camadas:
//  - "bruto": o produto como a plataforma o publica, num formato só para Shopify, VTEX e feed;
//  - Linha / Tom / Variante (vocabulário de CONTEXT.md): o que vai para revisão do Admin tone.

export type Plataforma = "shopify" | "vtex" | "feed";

/** Uma imagem com o que a loja diz que ela mostra (alt, rótulo ou nome do arquivo). */
export interface Imagem {
  url: string;
  rotulo: string;
}

/** Uma variante (Shopify), SKU (VTEX) ou item (feed), no mesmo formato. */
export interface VarianteBruta {
  externoId: string;
  /** Nome do Tom como a loja o mostra: o valor da opção de cor ("Cor 01", "MM01N", "01 - Magnólia"). */
  rotuloTom: string;
  sku: string | null;
  ean: string | null;
  disponivel: boolean;
  precoCentavos: number | null;
  url: string;
  /** Imagens que mostram esta variante e nenhuma outra, a principal primeiro. */
  imagens: Imagem[];
  /** Cor publicada no catálogo, quando a loja publica (algumas lojas VTEX). */
  hexPublicado: string | null;
}

export interface ProdutoBruto {
  externoId: string;
  titulo: string;
  handle: string;
  url: string;
  marca: string | null;
  /** Tipo ou primeira categoria do produto na loja. */
  tipo: string;
  /**
   * A foto principal do produto (a primeira da galeria, que a Loja escolhe como capa), só https. É a
   * que o Widget mostra da Linha da Loja. Nunca a foto de uma variante: em base, ela costuma ser o tom
   * passado na pele. Só a Shopify tem galeria do produto; as outras fontes não preenchem.
   */
  imagem?: string | null;
  variantes: VarianteBruta[];
}

/** O que uma fonte leu, com avisos do que ela deixou de ler (limite de páginas, variantes demais). */
export interface LeituraDeCatalogo {
  produtos: ProdutoBruto[];
  avisos: string[];
}

/** Lê o catálogo de uma loja. Cada plataforma tem a sua; todas devolvem o mesmo formato. */
export interface FonteDeCatalogo {
  readonly plataforma: Plataforma;
  ler(): Promise<LeituraDeCatalogo>;
}

/** O item vendável da Loja que corresponde a um Tom. */
export type Variante = Pick<VarianteBruta, "externoId" | "sku" | "ean" | "disponivel" | "precoCentavos" | "url"> & {
  produtoExternoId: string;
};

/** Uma cor de uma Linha, como a loja a publica, antes da Curadoria de cor. */
export interface TomPublicado {
  /** Código do Tom ("01", "MM01N", "Cor 01"): o rótulo até o primeiro traço. */
  codigo: string;
  /** Nome do Tom ("Magnólia"), ou o próprio rótulo quando não há nome à parte. */
  nome: string;
  /** O rótulo inteiro, como a loja mostra. */
  rotulo: string;
  /** EAN da primeira Variante que tem um. É a chave para juntar o mesmo Tom entre varejistas. */
  ean: string | null;
  imagens: Imagem[];
  hexPublicado: string | null;
  variantes: Variante[];
}

export interface LinhaPublicada {
  nome: string;
  marca: string | null;
  plataforma: Plataforma;
  url: string;
  produtoExternoIds: string[];
  tons: TomPublicado[];
}

export interface Importacao {
  fonte: string;
  plataforma: Plataforma;
  lidoEm: string;
  produtosLidos: number;
  linhas: LinhaPublicada[];
  /** Produtos que o filtro de título casou e não viraram Tom (o padrão de código não casou). */
  ignorados: string[];
  /** O que a leitura deixou de fora: limite de páginas, variantes além do teto da consulta. */
  avisos: string[];
}

/**
 * O catálogo não pôde ser lido: a loja respondeu com erro (`status`) ou com
 * algo que não é catálogo (`status` nulo).
 */
export class ErroDeCatalogo extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "ErroDeCatalogo";
  }
}
