// @tone/catalog: importadores de catálogo (Shopify, VTEX, feed Google) para Linhas, Tons e
// Variantes em revisão, com Cor de referência do swatch e código de Tom normalizado.
// Ver docs/pesquisa/dados-de-cor.md, ADR 0004 e docs/arquitetura.md.
export {
  type CodigoLido,
  type CodigoNormalizado,
  type LeitorDeCodigo,
  leitorDaMarca,
  leitorGenerico,
  normalizarCodigos,
} from "./codigo.ts";
export { foraDaOrdem, TOLERANCIA_L, type TomParaConferir } from "./cor/coerencia.ts";
export {
  type CorDeReferencia,
  corDoTom,
  imagensCandidatas,
  type OpcoesDeCor,
  type OrigemDaCor,
  urlPequena,
} from "./cor/referencia.ts";
export {
  type AmostraDoSwatch,
  type Caixa,
  confianca,
  decodificar,
  extrairCorDoSwatch,
  LADO_DE_LEITURA,
  type Pixels,
} from "./cor/swatch.ts";
export {
  type ImportacaoParaCuradoria,
  type LinhaParaCuradoria,
  type OpcoesDeCuradoria,
  prepararImportacao,
  prepararLinha,
  type Suspeita,
  type TomParaCuradoria,
} from "./curadoria.ts";
export { feedGoogle, produtosDoFeed } from "./fontes/feed-google.ts";
export { shopifyPublica } from "./fontes/shopify.ts";
export { shopifyAdmin, VERSAO_ADMIN_PADRAO } from "./fontes/shopify-admin.ts";
export { vtexBusca } from "./fontes/vtex.ts";
export { AGENTE_PADRAO, type Buscar, fetchEducado, type OpcoesEducado, STATUS_ROBOTS } from "./http/educado.ts";
export { escolherFonte, importar, type PedidoDeImportacao } from "./importar.ts";
export { montarLinhas, type OpcoesLinhas, pareceBase, separarRotulo } from "./linhas.ts";
export * from "./tipos.ts";
