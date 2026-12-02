// A Cor de referência de um Tom (CONTEXT.md), com origem e confiança (ADR 0004). Vem do melhor
// lugar que a loja oferece, nesta ordem:
//   catalogo  a cor que o catálogo publica (campo hex de SKU VTEX);
//   swatch    a cor tirada de uma imagem do Tom: de preferência a que é só o swatch sobre fundo
//             (Época "_Imagem-2", "textura", "swatch"); sem ela, a foto do produto (frasco, bisnaga).
// As origens são as da coluna `tons.cor_origem` (docs/arquitetura.md).
// Origem: toneorg/widget@542cd9e:server/catalog/reference-color.ts (ordem das fontes, URL pequena).
import { type CorDeReferencia as CorDoMotor, hexParaLab, type OrigemDaCor as OrigemDoMotor } from "@tone/engine";
import type { Buscar } from "../http/educado.ts";
import type { Imagem, Tom } from "../tipos.ts";
import {
  type AmostraDoSwatch,
  type Caixa,
  decodificar,
  extrairCorDoSwatch,
  LADO_DE_LEITURA,
  type Pixels,
} from "./swatch.ts";

/** As origens que o importador produz; `manual` e `medicao` entram pela Curadoria de cor. */
export type OrigemDaCor = Extract<OrigemDoMotor, "catalogo" | "swatch">;

/**
 * A Cor de referência do motor, com o que a Curadoria de cor precisa ver: hex, imagem e área.
 * `confianca` (0..1) entra na Confiança da Recomendação (ADR 0004).
 */
export interface CorDeReferencia extends CorDoMotor {
  hex: string;
  origem: OrigemDaCor;
  /** A imagem de onde a cor saiu; nula quando veio do catálogo. */
  swatchUrl: string | null;
  /** A imagem é só o swatch (verdadeiro) ou a foto do produto (falso); nulo quando veio do catálogo. */
  soSwatch: boolean | null;
  /** Área amostrada na imagem lida (lado máximo `LADO_DE_LEITURA`), para a prévia da Curadoria de cor. */
  caixa: Caixa | null;
}

/** Confiança dada a uma cor que a própria loja publica: é tirada de imagem também, mas por ela. */
const CONFIANCA_CATALOGO = 0.8;
/** Uma imagem de swatch com pelo menos esta confiança encerra a busca do Tom. */
const BASTA = 0.6;

/** O que uma loja chama de imagem do próprio produto aplicado, e não da embalagem. */
const PARECE_SWATCH = /swatch|textura|amostra|\btom[-_ ]|_imagem-2(?!\d)/i;
/** Imagens que mostram outras coisas além do Tom: cartela com todos, modelo, antes e depois. */
const NAO_E_DO_TOM = /cartela|modelo|model\b|antes|depois|banner|kit/i;

/** Endereço de uma versão pequena da imagem nos dois CDNs que o importador encontra. */
export function urlPequena(url: string, lado = LADO_DE_LEITURA * 2): string {
  // VTEX: /arquivos/ids/157054/nome.jpg → /arquivos/ids/157054-400-400/nome.jpg
  const vtex = /(\/arquivos\/ids\/\d+)(?:-\d+-\d+)?\//;
  if (vtex.test(url)) return url.replace(vtex, `$1-${lado}-${lado}/`);
  if (/cdn\.shopify\.com\/|\/cdn\/shop\//.test(url)) {
    const u = new URL(url.startsWith("//") ? `https:${url}` : url);
    u.searchParams.set("width", String(lado));
    return u.toString();
  }
  return url;
}

/** O caminho da URL decodificado; com um "%" solto ("50%off.jpg"), o caminho como está. */
function caminhoLegivel(url: string): string {
  const caminho = url.replace(/[?#].*$/, "");
  try {
    return decodeURIComponent(caminho);
  } catch {
    return caminho;
  }
}

const textoDaImagem = (i: Imagem) => `${i.rotulo} ${caminhoLegivel(i.url)}`;

/** As imagens a tentar: as que parecem swatch primeiro, sem as que mostram mais que o Tom. */
export function imagensCandidatas(imagens: Imagem[], maximo: number): Imagem[] {
  const doTom = imagens.filter((i) => !NAO_E_DO_TOM.test(textoDaImagem(i)));
  const swatches = doTom.filter((i) => PARECE_SWATCH.test(textoDaImagem(i)));
  return [...swatches, ...doTom.filter((i) => !swatches.includes(i))].slice(0, maximo);
}

export interface OpcoesDeCor {
  buscar: Buscar;
  /** Quantas imagens de um Tom baixar no máximo. */
  maxImagens?: number;
}

/** Os pixels da imagem, ou nulo quando ela não baixa ou o decodificador não a conhece. */
async function baixarPixels(imagem: Imagem, buscar: Buscar): Promise<Pixels | null> {
  try {
    const res = await buscar(urlPequena(imagem.url), { headers: { accept: "image/*" } });
    return res.ok ? await decodificar(new Uint8Array(await res.arrayBuffer())) : null;
  } catch {
    return null;
  }
}

const daAmostra = (amostra: AmostraDoSwatch, imagem: Imagem): CorDeReferencia => ({
  lab: amostra.lab,
  hex: amostra.hex,
  origem: "swatch",
  confianca: amostra.confianca,
  swatchUrl: imagem.url,
  soSwatch: amostra.soSwatch,
  caixa: amostra.caixa,
});

/** A Cor de referência do Tom, ou nula quando nada da loja dá uma. Baixa o mínimo de imagens. */
export async function corDoTom(tom: Tom, opcoes: OpcoesDeCor): Promise<CorDeReferencia | null> {
  if (tom.hexPublicado) {
    return {
      lab: hexParaLab(tom.hexPublicado),
      hex: tom.hexPublicado,
      origem: "catalogo",
      confianca: CONFIANCA_CATALOGO,
      swatchUrl: null,
      soSwatch: null,
      caixa: null,
    };
  }
  let melhor: CorDeReferencia | null = null;
  for (const imagem of imagensCandidatas(tom.imagens, opcoes.maxImagens ?? 4)) {
    const pixels = await baixarPixels(imagem, opcoes.buscar);
    const amostra = pixels && extrairCorDoSwatch(pixels);
    if (!amostra) continue;
    const cor = daAmostra(amostra, imagem);
    if (!melhor || cor.confianca > melhor.confianca) melhor = cor;
    if (cor.soSwatch && cor.confianca >= BASTA) break;
  }
  return melhor;
}
