// De onde vem cada Linha da Biblioteca de âncoras (issue #12). Lista candidata e lojas em
// docs/pesquisa/dados-de-cor.md: a API VTEX da Época cobre quase todas; uma Linha que a Época vende
// em mais de um produto (MAC por faixa de tom, BT Skin) junta as fontes pelo código do Tom.
import { chavePorNumero } from "../codigo.ts";
import type { PedidoDeImportacao } from "../importar.ts";

/** Um produto (ou busca) de uma loja que tem Tons da Linha. */
export interface FonteDaLinha extends Pick<PedidoDeImportacao, "busca" | "titulo" | "tonsPorProduto" | "codigo"> {
  url: string;
  loja: string;
}

export interface LinhaParaColetar {
  /** Nome do arquivo em data/ancoras e chave estável da Linha. */
  slug: string;
  marca: string;
  /** Nome da Linha, sem a marca e sem o tipo de produto ("Studio Fix Fluid"). */
  nome: string;
  fontes: FonteDaLinha[];
  /** Só os Tons com código que casa (tira corretivos de cor que a loja vende no mesmo produto). */
  soCodigos?: string;
  /** Junta o mesmo Tom entre fontes que escrevem o código diferente ("01" na Época, "MM01N" na marca). */
  chave?: (codigo: string) => string;
  /**
   * O código não diz a Profundidade (só nomes): vale a ordem em que a primeira fonte, a loja da
   * própria marca, lista os Tons.
   */
  profundidadePelaOrdemDaMarca?: boolean;
  /** O código não diz a Profundidade, mas a marca numera os Tons noutra loja: nome → número. */
  numeroDaMarca?: Readonly<Record<string, number>>;
  /** O que a Curadoria de cor precisa saber da Linha: convenção do código, de onde veio a ordem. */
  notas?: string[];
}

const EPOCA = "Época Cosméticos";
const MARI_MARIA = "Mari Maria Makeup (loja da marca)";
const mariMaria = (handle: string): FonteDaLinha => ({
  url: `https://www.marimariamakeup.com/products/${handle}`,
  loja: MARI_MARIA,
});

const epoca = (produto: string): FonteDaLinha => ({
  url: `https://www.epocacosmeticos.com.br/${produto}/p`,
  loja: EPOCA,
});

/** A ordem é a da lista candidata (mais vendidos na Época, 02/12/2026). */
export const LINHAS_PARA_COLETAR: LinhaParaColetar[] = [
  {
    slug: "mac-studio-fix-fluid",
    marca: "MAC",
    nome: "Studio Fix Fluid",
    fontes: [
      epoca("base-matte-mac-studio-fix-fluid-tons-claros"),
      epoca("base-matte-mac-studio-fix-fluid"),
      epoca("base-matte-mac-studio-fix-fluid-tons-escuros"),
    ],
    notas: [
      "Subtom pelo prefixo [I]: NC (dourado) → quente, NW (rosado) → frio, N → neutro; C sem Subtom (a MAC o descreve ora como frio, ora como oliva).",
      "N e C de um dígito (N4, C3.5) estão noutra escala que NC e NW: sem Profundidade pelo código.",
    ],
  },
  {
    slug: "eudora-niina-secrets-hidra-glow",
    marca: "Eudora",
    nome: "Niina Secrets Hidra Glow",
    fontes: [epoca("base-liquida-niina-secrets-by-eudora-hidra-glow")],
  },
  {
    slug: "dior-forever-skin-wear",
    marca: "Dior",
    nome: "Forever Skin Wear",
    fontes: [epoca("base-dior-forever-skin-wear-30ml")],
    notas: ["Subtom pela palavra do código [I]: Neutral → neutro, Cool (Rosy) → frio, Warm (Peach) → quente."],
  },
  {
    slug: "guerlain-terracotta-le-teint",
    marca: "Guerlain",
    nome: "Terracotta Le Teint",
    fontes: [epoca("base-liquida-guerlain-terracotta-le-teint")],
    notas: ["Subtom pela letra [I]: C → frio, N → neutro, W → quente."],
  },
  {
    slug: "catharine-hill-angel-wings",
    marca: "Catharine Hill",
    nome: "Angel Wings Alta Cobertura",
    // A loja da marca tem os 21 Tons (com os meios-tons A0.5…A10.5); a Época, só A1–A10.
    fontes: [
      { url: "https://catharinehill.com.br/base-alta-cobertura-angel-wings/p", loja: "Catharine Hill (loja da marca)" },
      epoca("base-liquida-catharine-hill-angel-wings-alta-cobertura"),
    ],
  },
  {
    slug: "payot-matte-alta-cobertura",
    marca: "Payot",
    nome: "Matte Alta Cobertura",
    fontes: [epoca("base-matte-payot")],
  },
  {
    slug: "lancome-teint-idole-ultra-wear",
    marca: "Lancôme",
    nome: "Teint Idole Ultra Wear",
    fontes: [epoca("base-liquida-lancome-teint-idole-ultra-wear")],
    notas: ["Subtom pela letra [I]: C → frio, N → neutro, W → quente."],
  },
  {
    slug: "boca-rosa-base-liquida-matte",
    marca: "Boca Rosa",
    nome: "Base Líquida Matte",
    fontes: [epoca("base-liquida-matte-boca-rosa")],
  },
  {
    slug: "estee-lauder-double-wear",
    marca: "Estée Lauder",
    nome: "Double Wear",
    fontes: [epoca("base-liquida-de-longa-duracao-estee-lauder-double-wear-30ml")],
    notas: [
      "Profundidade pelo primeiro número (0–8) e Subtom pela letra [I]: C → frio, N → neutro, W → quente; o último número (intensidade do Subtom) não entra.",
    ],
  },
  {
    slug: "shiseido-synchro-skin-radiant-lifting",
    marca: "Shiseido",
    nome: "Synchro Skin Radiant Lifting",
    fontes: [epoca("base-liquida-shiseido-synchro-skin-radiant-lifting-foundation-fps30-30ml")],
  },
  {
    slug: "oceane-skin-foundation",
    marca: "Océane",
    nome: "Skin Foundation",
    fontes: [epoca("base-liquida-oceane-skin-foundation")],
  },
  {
    slug: "boca-rosa-stick-pele",
    marca: "Boca Rosa",
    nome: "Stick Pele",
    fontes: [epoca("base-multifuncional-boca-rosa-stick-pele")],
  },
  {
    slug: "fran-base-matte",
    marca: "Fran by Franciny Ehlke",
    nome: "Base Matte",
    fontes: [epoca("base-matte-fran-by-franciny-ehlke")],
    notas: ["Profundidade pela faixa (C claro, M médio, E escuro [I]) e depois pelo número."],
  },
  {
    slug: "bruna-tavares-bt-skin",
    marca: "Bruna Tavares",
    nome: "BT Skin",
    fontes: [epoca("base-liquida-bt-skin-tons-claros"), epoca("base-liquida-bt-skin-tons-medios")],
  },
  {
    slug: "too-faced-born-this-way",
    marca: "Too Faced",
    nome: "Born This Way",
    fontes: [epoca("base-liquida-hidratante-too-faced-born-this-way-30ml")],
    notas: ["Os códigos são nomes e nenhuma loja acessível numera os Tons: sem Profundidade até a Curadoria de cor."],
  },
  {
    slug: "vizzela-fix",
    marca: "Vizzela",
    nome: "Fix",
    fontes: [epoca("base-liquida-vizzela-soft-matte-fix")],
  },
  {
    slug: "vizzela-satin",
    marca: "Vizzela",
    nome: "Satin",
    fontes: [epoca("base-liquida-vizzela-satin")],
  },
  {
    slug: "mari-maria-velvet-skin",
    marca: "Mari Maria",
    nome: "Velvet Skin",
    // Na Época os nomes vêm abreviados e repetidos ("Amend" e "Amendoa"); a loja da marca lista os 11.
    fontes: [mariMaria("mm-base-corret-mat-velvet-skin-2-0")],
    profundidadePelaOrdemDaMarca: true,
    notas: ["Profundidade pela ordem em que a loja da marca lista os Tons (os códigos são nomes)."],
  },
  {
    slug: "bruna-tavares-bt-air-skin",
    marca: "Bruna Tavares",
    nome: "BT Air Skin",
    fontes: [epoca("base-e-corretivo-bruna-tavares-bt-air-skin-2-in-1")],
  },
  {
    slug: "bauny-be-easy",
    marca: "Bauny",
    nome: "Be Easy",
    fontes: [epoca("base-tint-liquida-bauny-be-easy-fps20-35g")],
  },
  {
    slug: "dailus-cover-fix",
    marca: "Dailus",
    nome: "Cover Fix",
    fontes: [epoca("base-liquida-dailus-cover-fix-fps-30")],
  },
  {
    slug: "mari-maria-cover-up",
    marca: "Mari Maria",
    nome: "Cover Up",
    // A loja da marca tem os 41 com a letra do Subtom; a Época completa o EAN ("01" lá é o MM01N).
    fontes: [
      mariMaria("mm-base-cover-up-mari-maria-makeup"),
      epoca("base-liquida-matte-mari-maria-cover-up"),
      epoca("base-liquida-matte-mari-maria-cover-up-35g"),
    ],
    chave: chavePorNumero,
    notas: ["Subtom pela letra [I]: N neutro, R rosado → frio, A amarelado e V → quente; O sem Subtom."],
  },
  {
    slug: "maybelline-superstay-active-wear",
    marca: "Maybelline",
    nome: "SuperStay Active Wear",
    fontes: [epoca("base-matte-maybelline-ny-superstay-24h")],
    // Os números da Maybelline para os mesmos nomes (Super Stay Full Coverage na Ulta, coletados pelo
    // The Pudding em jan/2021, foundation-names/allShades.csv).
    numeroDaMarca: {
      Porcelain: 110,
      "Fair Ivory": 105,
      "Natural Ivory": 112,
      "Classic Ivory": 120,
      "Warm Nude": 128,
      "Buff Beige": 130,
      "Natural Beige": 220,
      "Sun Beige": 310,
      Golden: 312,
      Toffee: 330,
      "Golden Caramel": 332,
      Mocha: 360,
      "Deep Bronze": 370,
      Java: 375,
    },
    notas: [
      'Profundidade pelo número que a Maybelline dá ao mesmo nome na Super Stay Full Coverage (Ulta, via The Pudding foundation-names/allShades.csv, jan/2021); "Fair Ivory" lá aparece como "Fairy Ivory".',
    ],
  },
  {
    slug: "vult-iconic-matte",
    marca: "Vult",
    nome: "Iconic Matte",
    fontes: [epoca("base-liquida-vult-iconic-matte")],
    notas: ["Subtom pela letra [I]: F → frio, N → neutro, Q → quente."],
  },
  {
    slug: "mari-maria-hype-up",
    marca: "Mari Maria",
    nome: "Hype Up",
    // O mesmo produto vende corretivos de cor (Preto, Azul, Verde…): só os H1–H11 são Tons de base.
    fontes: [mariMaria("mm-base-hype-up-new-color"), epoca("base-multifuncional-matte-mari-maria-makeup-hype-up")],
    soCodigos: "^H\\d+$",
  },
  {
    slug: "tirtir-mask-fit-red-cushion",
    marca: "Tirtir",
    nome: "Mask Fit Red Cushion",
    // A loja da marca tem os 40 Tons (conferido em 04/12/2026); a Época, 29. Junta pelo número + letra.
    fontes: [
      { url: "https://tirtir.global/products/mask-fit-red-cushion", loja: "TIRTIR (loja da marca)" },
      epoca("base-compacta-tirtir-mask-fit-red-cushion-18g"),
    ],
    chave: (codigo) => (codigo.trim().split(/\s+/)[0] ?? codigo).toUpperCase().replace(/W+$/, "W"),
    notas: ['Subtom pela letra [I]: C → frio, N → neutro, W → quente. A Época escreve "24Ww" para o 24W.'],
  },
  {
    slug: "maybelline-fit-me-matte",
    marca: "Maybelline",
    nome: "Fit Me Matte",
    fontes: [epoca("base-liquida-maybelline-fit-me-matte-fps22")],
  },
  {
    slug: "dailus-ultra-cobertura",
    marca: "Dailus",
    nome: "Ultra Cobertura",
    fontes: [epoca("base-matte-dailus-ultra-cobertura")],
  },
  {
    slug: "ruby-kisses-super-fixo",
    marca: "Ruby Kisses",
    nome: "Super Fixo",
    fontes: [epoca("base-liquida-ruby-kisses-super-fixo-28ml")],
  },
  {
    // A Época vende cada Tom da ColorStay para pele mista a oleosa como um produto: a busca junta os
    // que o título casa (sem a Full Cover, que é outra Linha), e o código é o número de três dígitos.
    slug: "revlon-colorstay-mista-oleosa",
    marca: "Revlon",
    nome: "ColorStay Pele Mista a Oleosa",
    fontes: [
      {
        url: "https://www.epocacosmeticos.com.br",
        loja: EPOCA,
        busca: "revlon colorstay base",
        titulo: "^(?!.*full cover).*colorstay.*(oily|oleosa)",
        tonsPorProduto: true,
        codigo: "\\b([1-4]\\d0)\\b",
      },
    ],
    notas: ["A Época vende um produto por Tom; só o número do Tom é código (o nome varia no título)."],
  },
];
