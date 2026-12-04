// Prepara a loja Shopify de desenvolvimento contra a stack de produção (issue #4), de um jeito que dá
// para repetir: rodar de novo não muda nada.
//
//   1. Shopify: um produto por Linha de `data/ancoras` (uma Variante por Tom, opção "Tom", SKU = código
//      do Tom, estoque > 0 menos nos Tons de `semEstoque`), publicado na loja virtual, com a tag `tone`.
//      Vitrine (vitrine.ts): foto do frasco de cada Tom, texto de produto, categoria "Bases" e preço
//      "de/por", para a loja de desenvolvimento parecer uma loja de verdade na demonstração.
//   2. Tema: espaço reservado do Botão junto do formulário de compra (só nos produtos com a tag). O
//      loader vem do app embed do app Shopify (apps/shopify, issue #21): com o embed ligado, o snippet
//      antigo que carregava `/l/tone-dev.js` sai do layout; sem ele, o snippet fica como reserva.
//   3. Banco de produção (por dentro da máquina do Fly, o segredo não sai de lá): Biblioteca de âncoras
//      se ainda não estiver carregada, Loja `tone-dev`, Linhas da Loja, produto → Linha, Variante → Tom
//      e as Linhas da Biblioteca que a demonstração usa como Âncora.
//
//   pnpm loja-dev
//
// Precisa do Shopify CLI autorizado na loja (`npx @shopify/cli store auth -s <loja> --scopes ...`) e do
// `flyctl` logado com acesso ao app `tone-api`. Variáveis: FLYCTL, FLY_APP, SHOPIFY_CLI.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { APP, executarNoFly } from "./fly.ts";
import { criarShopify, type Shopify } from "./shopify.ts";
import { type LinhaDaAncora, type LojaDev, type ProdutoNaShopify, sqlDaLojaDev } from "./sql.ts";
import {
  BLOCO_COMPRA,
  CONFIG_DO_TEMA,
  embedLigado,
  inserirUmaVez,
  LAYOUT,
  OPCAO_TOM,
  RENDER_BOTAO,
  RENDER_LOADER,
  removerLinha,
  SNIPPET_BOTAO,
  SNIPPET_DO_BOTAO,
  SNIPPET_LOADER,
  snippetDoLoader,
  TAG_TONE,
} from "./tema.ts";
import { DESCRICOES, garantirSwatches, garantirVitrine, ligarSwatchesNoTema } from "./vitrine.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..", "..");
// O tema carrega o loader do mesmo app Fly em cujo banco a Loja é registrada.
const URL_API = `https://${APP}.fly.dev`;

const SHOP = "tone-dev-5msnom2y.myshopify.com";
const LOJA: LojaDev = {
  slug: "tone-dev",
  nome: "tone-dev (loja Shopify de desenvolvimento)",
  dominios: [SHOP],
  controlePct: 15,
};
const TEMA = "gid://shopify/OnlineStoreTheme/170079125701"; // Horizon, papel MAIN
const ESTOQUE = 25;

/** `precoDe` é o preço riscado ("de R$ … por R$ …"); preços de vitrine de 04/12/2026. */
type ProdutoDaLoja = { ancora: string; preco: string; precoDe?: string; semEstoque: string[] };

/** Linhas de `data/ancoras` que a loja vende. Os Tons de `semEstoque` ficam com estoque 0. */
const PRODUTOS: ProdutoDaLoja[] = [
  { ancora: "maybelline-fit-me-matte", preco: "69.90", precoDe: "89.49", semEstoque: ["330"] },
  { ancora: "eudora-niina-secrets-hidra-glow", preco: "83.05", precoDe: "88.99", semEstoque: ["45"] },
  { ancora: "catharine-hill-angel-wings", preco: "69.26", precoDe: "94.68", semEstoque: [] },
  { ancora: "vizzela-fix", preco: "79.90", semEstoque: [] },
  { ancora: "bruna-tavares-bt-air-skin", preco: "152.90", semEstoque: [] },
  { ancora: "vult-iconic-matte", preco: "43.25", precoDe: "59.99", semEstoque: [] },
  { ancora: "fran-base-matte", preco: "35.19", precoDe: "59.90", semEstoque: [] },
  { ancora: "mari-maria-hype-up", preco: "39.90", semEstoque: [] },
];

/**
 * Linhas da Biblioteca de âncoras ativadas antes da Curadoria de cor, só para a Cliente da demonstração
 * ter Âncoras conhecidas para citar. As outras seguem inativas até a Curadoria.
 */
const BIBLIOTECA_ATIVA = [
  "boca-rosa-base-liquida-matte",
  "vizzela-satin",
  "bruna-tavares-bt-skin",
  "estee-lauder-double-wear",
  "dior-forever-skin-wear",
];

const lerAncora = (slug: string): LinhaDaAncora =>
  JSON.parse(readFileSync(join(RAIZ, "data", "ancoras", `${slug}.json`), "utf8")) as LinhaDaAncora;

// ── Shopify: produtos ─────────────────────────────────────────────────────────

type ProdutoShopify = {
  id: string;
  legacyResourceId: string;
  handle: string;
  title: string;
  publicado: boolean;
  variants: {
    nodes: {
      legacyResourceId: string;
      sku: string | null;
      inventoryQuantity: number | null;
      selectedOptions: { name: string; value: string }[];
    }[];
  };
};

const CAMPOS_DO_PRODUTO = `id legacyResourceId handle title
  publicado: publishedOnPublication(publicationId: $pub)
  variants(first: 250) { nodes { legacyResourceId sku inventoryQuantity selectedOptions { name value } } }`;

function buscarProduto(shopify: Shopify, handle: string, pub: string): ProdutoShopify | null {
  const q = `query($h: String!, $pub: ID!) { productByIdentifier(identifier: { handle: $h }) { ${CAMPOS_DO_PRODUTO} } }`;
  return shopify.consultar<{ productByIdentifier: ProdutoShopify | null }>(q, { h: handle, pub }).productByIdentifier;
}

function criarProduto(shopify: Shopify, linha: LinhaDaAncora, config: ProdutoDaLoja, handle: string, local: string) {
  const input = {
    handle,
    title: `Base ${linha.marca} ${linha.nome}`,
    vendor: linha.marca,
    productType: "Base",
    status: "ACTIVE",
    tags: [TAG_TONE],
    descriptionHtml: DESCRICOES[linha.slug] ?? "",
    productOptions: [{ name: OPCAO_TOM, position: 1, values: linha.tons.map((t) => ({ name: t.codigo })) }],
    variants: linha.tons.map((t) => ({
      optionValues: [{ optionName: OPCAO_TOM, name: t.codigo }],
      sku: t.codigo,
      price: config.preco,
      inventoryPolicy: "DENY",
      inventoryItem: { tracked: true },
      inventoryQuantities: [
        { locationId: local, name: "available", quantity: config.semEstoque.includes(t.codigo) ? 0 : ESTOQUE },
      ],
    })),
  };
  const m = `mutation($input: ProductSetInput!) {
    productSet(input: $input, synchronous: true) { product { id } userErrors { field message } } }`;
  shopify.mutar(m, { input }, "productSet");
}

function publicar(shopify: Shopify, id: string, pub: string) {
  const m = `mutation($id: ID!, $pub: ID!) {
    publishablePublish(id: $id, input: [{ publicationId: $pub }]) { userErrors { field message } } }`;
  shopify.mutar(m, { id, pub }, "publishablePublish");
}

function localEPublicacao(shopify: Shopify): { local: string; pub: string } {
  const base = shopify.consultar<{
    locations: { nodes: { id: string }[] };
    publications: { nodes: { id: string; name: string }[] };
  }>("{ locations(first: 1) { nodes { id } } publications(first: 20) { nodes { id name } } }");
  const local = base.locations.nodes[0]?.id;
  const pub = base.publications.nodes.find((p) => ["Online Store", "Loja virtual"].includes(p.name))?.id;
  if (!local || !pub) throw new Error("loja sem local de estoque ou sem a publicação da loja virtual");
  return { local, pub };
}

function variantesDoProduto(produto: ProdutoShopify): ProdutoNaShopify["variantes"] {
  return produto.variants.nodes.map((v) => ({
    externoId: v.legacyResourceId,
    sku: v.sku,
    codigo: v.selectedOptions.find((o) => o.name === OPCAO_TOM)?.value ?? "",
    emEstoque: (v.inventoryQuantity ?? 0) > 0,
  }));
}

/** Não corrige sozinho: apagar o produto na Shopify e rodar de novo recria do zero. */
function avisarDivergencia(handle: string, linha: LinhaDaAncora, variantes: ProdutoNaShopify["variantes"]) {
  const codigos = new Set(linha.tons.map((t) => t.codigo));
  const fora = variantes.filter((v) => !codigos.has(v.codigo)).map((v) => v.codigo || v.externoId);
  if (fora.length > 0 || variantes.length !== codigos.size) {
    console.warn(`! ${handle}: Variantes diferentes dos Tons de ${linha.slug} (fora: ${fora.join(", ") || "—"})`);
  }
}

function garantirProduto(shopify: Shopify, config: ProdutoDaLoja, local: string, pub: string): ProdutoNaShopify {
  const linha = lerAncora(config.ancora);
  const handle = `base-${linha.slug}`;
  let produto = buscarProduto(shopify, handle, pub);
  if (produto) {
    console.log(`= produto ${handle} já existe`);
  } else {
    criarProduto(shopify, linha, config, handle, local);
    console.log(`+ produto ${handle} criado (${linha.tons.length} Variantes)`);
    produto = buscarProduto(shopify, handle, pub);
    if (!produto) throw new Error(`produto ${handle} não apareceu depois do productSet`);
  }
  if (!produto.publicado) {
    publicar(shopify, produto.id, pub);
    console.log(`+ produto ${handle} publicado na loja virtual`);
  }
  const variantes = variantesDoProduto(produto);
  avisarDivergencia(handle, linha, variantes);
  return { linha, externoId: produto.legacyResourceId, handle, titulo: produto.title, variantes };
}

function garantirProdutos(shopify: Shopify): ProdutoNaShopify[] {
  const { local, pub } = localEPublicacao(shopify);
  return PRODUTOS.map((config) => garantirProduto(shopify, config, local, pub));
}

// ── Shopify: tema ─────────────────────────────────────────────────────────────

type ArquivoDoTema = { filename: string; body: { content?: string } };

function lerTema(shopify: Shopify, arquivos: string[]): Map<string, string> {
  const q = `query($tema: ID!, $arquivos: [String!]!) { theme(id: $tema) { files(filenames: $arquivos, first: 50) {
    nodes { filename body { ... on OnlineStoreThemeFileBodyText { content } } } } } }`;
  const r = shopify.consultar<{ theme: { files: { nodes: ArquivoDoTema[] } } | null }>(q, { tema: TEMA, arquivos });
  if (!r.theme) throw new Error(`tema ${TEMA} não encontrado`);
  return new Map(r.theme.files.nodes.map((n) => [n.filename, n.body.content ?? ""]));
}

/** Com o app embed ligado, o loader colado sai do layout; sem ele, o snippet segue como reserva. */
function loaderDoTema(atuais: Map<string, string>): Map<string, string> {
  const layoutAtual = atuais.get(LAYOUT) ?? "";
  if (embedLigado(atuais.get(CONFIG_DO_TEMA) ?? "")) {
    console.log("= app embed da tone ligado no tema: o loader vem dele");
    return new Map([[LAYOUT, removerLinha(layoutAtual, RENDER_LOADER)]]);
  }
  console.warn("! app embed da tone desligado: loader pelo snippet (instale o app, apps/shopify)");
  const layout = inserirUmaVez(layoutAtual, RENDER_LOADER, "</head>", "antes");
  if (layout === null) throw new Error(`${LAYOUT} sem </head>: o tema mudou`);
  return new Map([
    [SNIPPET_LOADER, snippetDoLoader(URL_API, LOJA.slug)],
    [LAYOUT, layout],
  ]);
}

function garantirTema(shopify: Shopify) {
  const atuais = lerTema(shopify, [LAYOUT, BLOCO_COMPRA, SNIPPET_LOADER, SNIPPET_BOTAO, CONFIG_DO_TEMA]);
  const desejados = loaderDoTema(atuais);
  const compra = inserirUmaVez(atuais.get(BLOCO_COMPRA) ?? "", RENDER_BOTAO, "</product-form-component>", "depois");
  if (compra === null) {
    // Sem o espaço reservado o loader ainda põe o Botão junto do formulário de compra.
    console.warn(`! ${BLOCO_COMPRA} sem </product-form-component>: sem espaço reservado do Botão`);
  } else {
    desejados.set(SNIPPET_BOTAO, SNIPPET_DO_BOTAO);
    desejados.set(BLOCO_COMPRA, compra);
  }

  const mudados = [...desejados].filter(([arquivo, conteudo]) => atuais.get(arquivo) !== conteudo);
  if (mudados.length === 0) {
    console.log("= tema já tem o loader e o espaço do Botão");
    return;
  }
  // Snippets antes de quem os renderiza.
  mudados.sort(([a], [b]) => Number(b.startsWith("snippets/")) - Number(a.startsWith("snippets/")));
  const m = `mutation($tema: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) {
    themeFilesUpsert(themeId: $tema, files: $files) { upsertedThemeFiles { filename } userErrors { field message } } }`;
  const files = mudados.map(([filename, value]) => ({ filename, body: { type: "TEXT", value } }));
  shopify.mutar(m, { tema: TEMA, files }, "themeFilesUpsert");
  const relidos = lerTema(shopify, [...desejados.keys()]);
  const divergentes = [...desejados].filter(([a, c]) => relidos.get(a) !== c).map(([a]) => a);
  if (divergentes.length > 0) throw new Error(`tema não ficou como esperado: ${divergentes.join(", ")}`);
  console.log(`+ tema: ${mudados.map(([a]) => a).join(", ")}`);
}

// ── Banco de produção ─────────────────────────────────────────────────────────

async function garantirBiblioteca() {
  const indice = JSON.parse(readFileSync(join(RAIZ, "data", "ancoras", "indice.json"), "utf8")) as {
    linhas: unknown[];
  };
  const r = await executarNoFly("select count(*)::int as linhas from public.linhas where loja_id is null");
  const noBanco = Number(r.resultado[0]?.linhas ?? 0);
  if (noBanco >= indice.linhas.length) {
    console.log(`= Biblioteca de âncoras já carregada (${noBanco} Linhas)`);
    return;
  }
  const carga = await executarNoFly(readFileSync(join(RAIZ, "supabase", "semente", "ancoras.sql"), "utf8"));
  console.log(`+ Biblioteca de âncoras carregada (${carga.gravadas} linhas gravadas, Linhas inativas)`);
}

async function registrarNoBanco(produtos: ProdutoNaShopify[]) {
  const bibliotecaAtiva = BIBLIOTECA_ATIVA.map(lerAncora).map(({ marca, nome }) => ({ marca, nome }));
  const r = await executarNoFly(sqlDaLojaDev({ loja: LOJA, produtos, bibliotecaAtiva }));
  const { gravadas } = r;
  console.log(gravadas === 0 ? "= banco já estava em dia" : `+ banco: ${gravadas} linhas gravadas`);
  console.table(r.resultado);
}

async function garantirVitrines(shopify: Shopify, produtos: ProdutoNaShopify[]) {
  for (const [i, config] of PRODUTOS.entries()) {
    const produto = produtos[i];
    if (!produto) continue;
    await garantirVitrine(shopify, produto.handle, produto.linha, config, OPCAO_TOM);
    garantirSwatches(shopify, produto.handle, produto.linha, OPCAO_TOM);
  }
}

const shopify = criarShopify(SHOP);
const produtos = garantirProdutos(shopify);
await garantirVitrines(shopify, produtos);
garantirTema(shopify);
ligarSwatchesNoTema(shopify, TEMA);
await garantirBiblioteca();
await registrarNoBanco(produtos);
