// Catálogo pelo feed XML do Google Merchant (RSS 2.0 ou Atom, campos `g:`), para lojas fora de
// Shopify e VTEX. Cada item é uma Variante; `g:item_group_id` junta as Variantes de um produto.
import { XMLParser } from "fast-xml-parser";
import { type Buscar, fetchEducado } from "../http/educado.ts";
import { comecoComum, semSeparadorNoFim } from "../texto.ts";
import { ErroDeCatalogo, type FonteDeCatalogo, type Imagem, type ProdutoBruto, type VarianteBruta } from "../tipos.ts";
import { centavos, ean, type Json, lista, obj, texto, textoOuNulo } from "./comum.ts";

export interface OpcoesFeed {
  buscar?: Buscar;
}

const LISTAS = new Set(["item", "entry", "g:additional_image_link", "additional_image_link"]);
const leitor = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  parseTagValue: false,
  trimValues: true,
  isArray: (nome) => LISTAS.has(nome),
});

/** Um campo do item, com ou sem o prefixo `g:`. */
const campo = (item: Json, nome: string): unknown => item[`g:${nome}`] ?? item[nome];

/** O texto de um nó, também quando o parser o devolve como `{ "#text": … }`. */
const valor = (no: unknown): string => texto(typeof no === "object" && no !== null ? obj(no)["#text"] : no);

/** "79.90 BRL" em centavos. */
const precoFeed = (item: Json): number | null => {
  const bruto = valor(campo(item, "sale_price")) || valor(campo(item, "price"));
  return centavos(bruto.replace(",", ".").replace(/[^\d.]/g, ""));
};

/** O link do item: texto (RSS) ou o `href` que o Atom põe em atributo e o parser descarta. */
const linkDe = (item: Json): string => {
  const no = lista(campo(item, "link"))[0] ?? campo(item, "link");
  return texto(obj(no)["@_href"]) || valor(no);
};

/** Itens do feed, venha ele em RSS (`rss.channel.item`) ou Atom (`feed.entry`). */
export function itensDoFeed(xml: string): Json[] {
  let raiz: Json;
  try {
    raiz = obj(leitor.parse(xml));
  } catch (erro) {
    throw new ErroDeCatalogo("feed: o XML não pôde ser lido", null, { cause: erro });
  }
  const rss = obj(obj(raiz.rss).channel).item;
  const atom = obj(raiz.feed).entry;
  if (rss === undefined && atom === undefined) throw new ErroDeCatalogo("feed: não é um feed RSS nem Atom", null);
  return lista(rss ?? atom).map(obj);
}

function produtoDoGrupo(grupo: string, itens: Json[]): ProdutoBruto {
  const titulos = itens.map((i) => valor(campo(i, "title")));
  const comum = itens.length > 1 ? comecoComum(titulos) : "";
  const primeiro = itens[0] ?? {};
  const cor0 = valor(campo(primeiro, "color"));
  const titulo = comum || semSeparadorNoFim((titulos[0] ?? "").replace(cor0, ""));
  const variantes = itens.map((item, n): VarianteBruta => {
    const cor = valor(campo(item, "color"));
    const resto = (titulos[n] ?? "").slice(comum.length).replace(/^[\s\-–—|,]+/, "");
    const principal = valor(campo(item, "image_link"));
    const extras = lista(campo(item, "additional_image_link")).map(valor);
    const imagens: Imagem[] = [principal, ...extras].filter(Boolean).map((url) => ({ url, rotulo: "" }));
    const disponibilidade = valor(campo(item, "availability")).toLowerCase();
    return {
      externoId: valor(campo(item, "id")),
      rotuloTom: cor || resto || (titulos[n] ?? ""),
      sku: textoOuNulo(valor(campo(item, "mpn"))) ?? textoOuNulo(valor(campo(item, "id"))),
      ean: ean(valor(campo(item, "gtin"))),
      disponivel: disponibilidade === "" || disponibilidade.replace(/[\s_]/g, "") === "instock",
      precoCentavos: precoFeed(item),
      url: linkDe(item),
      imagens,
      hexPublicado: null,
    };
  });
  return {
    externoId: grupo,
    titulo,
    handle: grupo,
    url: linkDe(primeiro).replace(/[?#].*$/, ""),
    marca: textoOuNulo(valor(campo(primeiro, "brand"))),
    tipo: valor(campo(primeiro, "product_type")) || valor(campo(primeiro, "google_product_category")),
    variantes,
  };
}

/** Agrupa os itens do feed em produtos, na ordem em que cada grupo aparece pela primeira vez. */
export function produtosDoFeed(xml: string): ProdutoBruto[] {
  const grupos = new Map<string, Json[]>();
  for (const item of itensDoFeed(xml)) {
    const grupo = valor(campo(item, "item_group_id")) || valor(campo(item, "id"));
    const doGrupo = grupos.get(grupo);
    if (doGrupo) doGrupo.push(item);
    else grupos.set(grupo, [item]);
  }
  return [...grupos].map(([grupo, itens]) => produtoDoGrupo(grupo, itens));
}

export function feedGoogle(url: string, opcoes: OpcoesFeed = {}): FonteDeCatalogo {
  const buscar = opcoes.buscar ?? fetchEducado();
  return {
    plataforma: "feed",
    async ler() {
      const res = await buscar(url, { headers: { accept: "application/xml, text/xml" } });
      if (!res.ok) throw new ErroDeCatalogo(`feed: a loja respondeu ${res.status}`, res.status);
      return produtosDoFeed(await res.text());
    },
  };
}
