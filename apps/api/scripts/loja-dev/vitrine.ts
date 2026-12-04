// Vitrine da loja de desenvolvimento com cara de loja de verdade: foto do frasco de cada Tom, texto
// de produto, categoria "Bases" da taxonomia da Shopify e preço "de/por". Só para a demonstração na
// tone-dev (a vitrine tem senha): as fotos vêm da mesma página pública da Época que já é a fonte das
// cores em `data/ancoras` (campo `fonte.url` de cada Tom). Uma loja de verdade usa as fotos dela.
//
// Rodar de novo não muda nada: as fotos só entram em produto sem mídia; texto, categoria e preços são
// regravados com os mesmos valores.
import type { Shopify } from "./shopify.ts";
import type { LinhaDaAncora } from "./sql.ts";

/** "Saúde e beleza > … > Bases e corretivos > Bases". */
export const CATEGORIA_BASES = "gid://shopify/TaxonomyCategory/hb-3-2-6-4-4-4";

const ORIGEM_FOTOS = "https://www.epocacosmeticos.com.br";

/** Texto de produto da demonstração, escrito para a tone-dev (não copiado do varejista). */
export const DESCRICOES: Record<string, string> = {
  "maybelline-fit-me-matte": `<p>A base que controla o brilho sem pesar. Textura líquida e leve, acabamento matte natural e FPS 22 para o dia a dia.</p>
<ul><li>Acabamento matte natural</li><li>Cobertura média, construível</li><li>FPS 22</li><li>Ideal para pele mista a oleosa</li><li>30 ml</li></ul>`,
  "eudora-niina-secrets-hidra-glow": `<p>Pele iluminada e hidratada o dia todo. A Hidra Glow tem textura fluida e acabamento luminoso, sem deixar a pele oleosa.</p>
<ul><li>Acabamento luminoso</li><li>Cobertura média</li><li>Ação hidratante</li><li>Ideal para pele normal a seca</li></ul>`,
  "catharine-hill-angel-wings": `<p>Alta cobertura com toque aveludado. A Angel Wings uniformiza a pele com poucas camadas e segura a maquiagem por horas.</p>
<ul><li>Alta cobertura</li><li>Acabamento aveludado</li><li>Longa duração</li><li>Para todos os tipos de pele</li></ul>`,
  "vizzela-fix": `<p>Matte macio que não craquela. A Soft Matte Fix tem fórmula vegana, secagem rápida e cobertura que se ajusta do natural ao intenso.</p>
<ul><li>Acabamento soft matte</li><li>Cobertura média a alta</li><li>Vegana e cruelty-free</li><li>Ideal para pele mista a oleosa</li></ul>`,
  "bruna-tavares-bt-air-skin": `<p>Base e corretivo em um só produto. A BT Air Skin tem textura aerada, acabamento natural e uma gama ampla de tons, com subtons para cada pele.</p>
<ul><li>2 em 1: base e corretivo</li><li>Acabamento natural</li><li>Cobertura média a alta</li><li>Gama ampla de tons</li></ul>`,
  "vult-iconic-matte": `<p>O matte do dia a dia por um preço justo. A Iconic Matte espalha fácil, seca rápido e deixa a pele uniforme sem efeito máscara.</p>
<ul><li>Acabamento matte</li><li>Cobertura média</li><li>Secagem rápida</li><li>Ideal para pele mista a oleosa</li></ul>`,
  "fran-base-matte": `<p>Pele lisa, sem marcar linhas. A Base Matte Fran by Franciny Ehlke tem textura cremosa que vira pó, com cobertura alta e leveza.</p>
<ul><li>Acabamento matte</li><li>Alta cobertura</li><li>Textura cremosa</li><li>Para todos os tipos de pele</li></ul>`,
  "mari-maria-hype-up": `<p>Multifuncional e prática: uniformiza, cobre imperfeições e segura o dia inteiro. Formato compacto para levar na bolsa.</p>
<ul><li>Acabamento matte</li><li>Cobertura média a alta</li><li>Multifuncional</li><li>20 ml</li></ul>`,
};

type ItemVtex = { itemId: string; images: { imageUrl: string }[] };
type ProdutoVtex = { items: ItemVtex[] };

const skuDoTom = (url: string) => /[?&]skuId=(\d+)/.exec(url)?.[1] ?? null;
/** Sem o `?v=` de cache: a Shopify baixa a imagem uma vez e guarda. */
const semVersao = (url: string) => url.replace(/\?.*$/, "");

/** Foto do frasco de cada Tom (1ª imagem do SKU na Época), por código. Um GET por Linha. */
export async function fotosDaLinha(linha: LinhaDaAncora): Promise<Map<string, string>> {
  const skus = new Map(linha.tons.map((t) => [skuDoTom(t.fonte?.url ?? ""), t.codigo] as const));
  const primeiro = [...skus.keys()].find((s) => s !== null);
  if (!primeiro) return new Map();
  const r = await fetch(`${ORIGEM_FOTOS}/api/catalog_system/pub/products/search?fq=skuId:${primeiro}`, {
    headers: { "user-agent": "tone-loja-dev (catalogo de demonstracao)" },
  });
  if (!r.ok) throw new Error(`fotos de ${linha.slug}: HTTP ${r.status}`);
  const [produto] = (await r.json()) as ProdutoVtex[];
  const fotos = new Map<string, string>();
  for (const item of produto?.items ?? []) {
    const codigo = skus.get(item.itemId);
    const foto = item.images[0]?.imageUrl;
    if (codigo && foto) fotos.set(codigo, semVersao(foto));
  }
  return fotos;
}

export type PrecoDaLinha = { preco: string; precoDe?: string };

type ProdutoComMidia = {
  id: string;
  media: { nodes: { id: string }[] };
  variants: { nodes: { id: string; selectedOptions: { name: string; value: string }[] }[] };
};

export async function garantirVitrine(
  shopify: Shopify,
  handle: string,
  linha: LinhaDaAncora,
  preco: PrecoDaLinha,
  opcao: string,
) {
  const q = `query($h: String!) { productByIdentifier(identifier: { handle: $h }) {
    id media(first: 1) { nodes { id } }
    variants(first: 250) { nodes { id selectedOptions { name value } } } } }`;
  const produto = shopify.consultar<{ productByIdentifier: ProdutoComMidia | null }>(q, {
    h: handle,
  }).productByIdentifier;
  if (!produto) throw new Error(`produto ${handle} sumiu antes da vitrine`);

  const descricao = DESCRICOES[linha.slug];
  shopify.mutar(
    `mutation($p: ProductUpdateInput!) { productUpdate(product: $p) { product { id } userErrors { field message } } }`,
    { p: { id: produto.id, category: CATEGORIA_BASES, ...(descricao ? { descriptionHtml: descricao } : {}) } },
    "productUpdate",
  );

  const variants = produto.variants.nodes.map((v) => ({
    id: v.id,
    price: preco.preco,
    compareAtPrice: preco.precoDe ?? null,
  }));
  shopify.mutar(
    `mutation($id: ID!, $v: [ProductVariantsBulkInput!]!) {
      productVariantsBulkUpdate(productId: $id, variants: $v) { product { id } userErrors { field message } } }`,
    { id: produto.id, v: variants },
    "productVariantsBulkUpdate",
  );

  if (produto.media.nodes.length > 0) {
    console.log(`= ${handle}: fotos já estavam lá; texto e preço em dia`);
    return;
  }
  const fotos = await fotosDaLinha(linha);
  const comFoto = produto.variants.nodes.flatMap((v) => {
    const codigo = v.selectedOptions.find((o) => o.name === opcao)?.value ?? "";
    const foto = fotos.get(codigo);
    return foto ? [{ variantId: v.id, codigo, foto }] : [];
  });
  if (comFoto.length === 0) {
    console.warn(`! ${handle}: nenhuma foto encontrada`);
    return;
  }
  // A mídia entra no produto na ordem dos Tons (a 1ª vira a capa) e depois cada uma vai para a sua
  // Variante, quando a Shopify termina de processar.
  const midia = comFoto.map((c) => ({
    originalSource: c.foto,
    mediaContentType: "IMAGE",
    alt: `${linha.marca} ${linha.nome}, tom ${c.codigo}`,
  }));
  const criada = shopify.consultarMutacao<{
    productUpdate: { product: { media: { nodes: { id: string }[] } } | null; userErrors: { message: string }[] };
  }>(
    `mutation($id: ID!, $m: [CreateMediaInput!]) { productUpdate(product: { id: $id }, media: $m) {
      product { media(first: 250) { nodes { id } } } userErrors { field message } } }`,
    { id: produto.id, m: midia },
  ).productUpdate;
  if (criada.userErrors.length > 0 || !criada.product) {
    throw new Error(`fotos de ${handle}: ${criada.userErrors.map((e) => e.message).join("; ")}`);
  }
  const ids = criada.product.media.nodes.map((n) => n.id);
  const prontas = await esperarMidia(shopify, produto.id);
  const falhas = ids.filter((id) => prontas.get(id) === "FAILED");
  if (falhas.length > 0) {
    shopify.mutar(
      `mutation($id: ID!, $m: [ID!]!) { productDeleteMedia(productId: $id, mediaIds: $m) { mediaUserErrors { field message } } }`,
      { id: produto.id, m: falhas },
      "productDeleteMedia",
    );
    console.warn(`! ${handle}: ${falhas.length} foto(s) recusada(s) pela Shopify, apagada(s)`);
  }
  const vm = comFoto.flatMap((c, i) => {
    const id = ids[i];
    return id && prontas.get(id) === "READY" ? [{ variantId: c.variantId, mediaIds: [id] }] : [];
  });
  shopify.mutar(
    `mutation($id: ID!, $vm: [ProductVariantAppendMediaInput!]!) {
      productVariantAppendMedia(productId: $id, variantMedia: $vm) { product { id } userErrors { field message } } }`,
    { id: produto.id, vm },
    "productVariantAppendMedia",
  );
  console.log(`+ ${handle}: ${vm.length} de ${produto.variants.nodes.length} Tons com foto`);
}

/** Espera a Shopify terminar de processar a mídia do produto; devolve o status final de cada uma. */
async function esperarMidia(shopify: Shopify, produtoId: string): Promise<Map<string, string>> {
  const q = `query($id: ID!) { product(id: $id) { media(first: 250) { nodes { id status } } } }`;
  for (let tentativa = 0; tentativa < 30; tentativa++) {
    const r = shopify.consultar<{ product: { media: { nodes: { id: string; status: string }[] } } }>(q, {
      id: produtoId,
    });
    const nodes = r.product.media.nodes;
    if (nodes.every((n) => n.status === "READY" || n.status === "FAILED")) {
      return new Map(nodes.map((n) => [n.id, n.status]));
    }
    await new Promise((ok) => setTimeout(ok, 3000));
  }
  throw new Error(`mídia do produto ${produtoId} não ficou pronta em 90 s`);
}

// ── Swatches ────────────────────────────────────────────────────────────────────────────────────
// A opção "Tom" de cada produto ligada ao metacampo de cor padrão da Shopify (`shopify.color-pattern`):
// o tema mostra a bolinha com a Cor de referência do Tom (`data/ancoras`). Um metaobjeto por Tom,
// com handle estável (`upsert`), e a referência de taxonomia que a Shopify exige: Bege nos Tons
// claros, Marrom nos escuros; padrão "Maciço".

const COR_BEGE = "gid://shopify/TaxonomyValue/6";
const COR_MARROM = "gid://shopify/TaxonomyValue/7";
const PADRAO_MACICO = "gid://shopify/TaxonomyValue/2874";
/** L* abaixo disso conta como Marrom na taxonomia (só serve para os filtros da Shopify). */
const L_MARROM = 55;

type OpcaoDoProduto = {
  id: string;
  name: string;
  linkedMetafield: { key: string } | null;
  optionValues: { id: string; name: string; linkedMetafieldValue: string | null }[];
};

export function garantirSwatches(shopify: Shopify, handle: string, linha: LinhaDaAncora, opcao: string) {
  const q = `query($h: String!) { productByIdentifier(identifier: { handle: $h }) { id
    options { id name linkedMetafield { key } optionValues { id name linkedMetafieldValue } } } }`;
  const produto = shopify.consultar<{ productByIdentifier: { id: string; options: OpcaoDoProduto[] } | null }>(q, {
    h: handle,
  }).productByIdentifier;
  const tom = produto?.options.find((o) => o.name === opcao);
  if (!produto || !tom) throw new Error(`produto ${handle} sem a opção ${opcao}`);
  const codigos = new Set(linha.tons.map((t) => t.codigo));
  const ligados = tom.linkedMetafield?.key === "color-pattern" && tom.optionValues.every((v) => v.linkedMetafieldValue);
  if (ligados && tom.optionValues.every((v) => codigos.has(v.name))) {
    console.log(`= ${handle}: swatches já ligados`);
    return;
  }

  const porCodigo = new Map(linha.tons.map((t) => [t.codigo, t]));
  const metaobjetos = new Map<string, string>();
  for (const v of tom.optionValues) {
    // Nome antigo, de quando o rótulo levava marca e Linha, também casa.
    const t = porCodigo.get(v.name) ?? linha.tons.find((x) => v.name === `${linha.marca} ${linha.nome} ${x.codigo}`);
    if (!t) continue;
    const r = shopify.consultarMutacao<{
      metaobjectUpsert: { metaobject: { id: string } | null; userErrors: { message: string }[] };
    }>(
      `mutation($h: MetaobjectHandleInput!, $m: MetaobjectUpsertInput!) {
        metaobjectUpsert(handle: $h, metaobject: $m) { metaobject { id } userErrors { field message } } }`,
      {
        h: { type: "shopify--color-pattern", handle: `tom-${linha.slug}-${t.codigo}`.toLowerCase() },
        m: {
          fields: [
            // O rótulo vira o nome do valor da opção: tem de ser o código do Tom (o loader casa por ele).
            { key: "label", value: t.codigo },
            { key: "color", value: t.cor.hex },
            {
              key: "color_taxonomy_reference",
              value: JSON.stringify([t.cor.lab.l < L_MARROM ? COR_MARROM : COR_BEGE]),
            },
            { key: "pattern_taxonomy_reference", value: PADRAO_MACICO },
          ],
        },
      },
    ).metaobjectUpsert;
    if (!r.metaobject)
      throw new Error(`swatch ${linha.slug} ${t.codigo}: ${r.userErrors.map((e) => e.message).join("; ")}`);
    metaobjetos.set(v.id, r.metaobject.id);
  }

  shopify.mutar(
    `mutation($p: ID!, $o: OptionUpdateInput!, $v: [OptionValueUpdateInput!]) {
      productOptionUpdate(productId: $p, option: $o, optionValuesToUpdate: $v) { product { id } userErrors { field message } } }`,
    {
      p: produto.id,
      o: { id: tom.id, linkedMetafield: { namespace: "shopify", key: "color-pattern" } },
      v: [...metaobjetos].map(([id, meta]) => ({ id, linkedMetafieldValue: meta })),
    },
    "productOptionUpdate",
  );
  console.log(`+ ${handle}: ${metaobjetos.size} swatches com a Cor de referência`);
}

const TEMPLATE_PRODUTO = "templates/product.json";

/** O seletor de variantes do tema mostra os swatches (no Horizon, `show_swatches` do bloco). */
export function ligarSwatchesNoTema(shopify: Shopify, tema: string) {
  const q = `query($tema: ID!, $a: [String!]!) { theme(id: $tema) { files(filenames: $a, first: 1) {
    nodes { body { ... on OnlineStoreThemeFileBodyText { content } } } } } }`;
  const r = shopify.consultar<{ theme: { files: { nodes: { body: { content?: string } }[] } } | null }>(q, {
    tema,
    a: [TEMPLATE_PRODUTO],
  });
  const atual = r.theme?.files.nodes[0]?.body.content ?? "";
  if (!atual.includes('"show_swatches": false')) {
    console.log("= tema já mostra os swatches");
    return;
  }
  shopify.mutar(
    `mutation($tema: ID!, $f: [OnlineStoreThemeFilesUpsertFileInput!]!) {
      themeFilesUpsert(themeId: $tema, files: $f) { upsertedThemeFiles { filename } userErrors { field message } } }`,
    {
      tema,
      f: [
        {
          filename: TEMPLATE_PRODUTO,
          body: { type: "TEXT", value: atual.replaceAll('"show_swatches": false', '"show_swatches": true') },
        },
      ],
    },
    "themeFilesUpsert",
  );
  console.log("+ tema: swatches no seletor de Tom");
}
