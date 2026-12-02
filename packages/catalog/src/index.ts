// @tone/catalog: importadores de catálogo (Shopify, VTEX, feed Google) para Linhas, Tons e
// Variantes em revisão. Ver docs/pesquisa/dados-de-cor.md e docs/arquitetura.md.
export { feedGoogle, produtosDoFeed } from "./fontes/feed-google.ts";
export { shopifyPublica } from "./fontes/shopify.ts";
export { shopifyAdmin, VERSAO_ADMIN_PADRAO } from "./fontes/shopify-admin.ts";
export { vtexBusca } from "./fontes/vtex.ts";
export { AGENTE_PADRAO, type Buscar, fetchEducado, type OpcoesEducado, STATUS_ROBOTS } from "./http/educado.ts";
export { escolherFonte, importar, type PedidoDeImportacao } from "./importar.ts";
export { montarLinhas, type OpcoesLinhas, pareceBase, separarRotulo } from "./linhas.ts";
export * from "./tipos.ts";
