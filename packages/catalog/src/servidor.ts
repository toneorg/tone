// A parte do catálogo que roda na API (importação pelo painel do Admin tone, issue #31): ler o
// catálogo, montar as Linhas e normalizar os códigos de Tom, sem baixar nem decodificar imagens.
// A Curadoria de cor (#32) usa a conferência de L* contra a Profundidade.
// Nada daqui importa `cor/swatch.ts`, que puxa o sharp (binário nativo fora do bundle da API).
export { type CodigoNormalizado, leitorDaMarca, normalizarCodigos } from "./codigo.ts";
export { foraDaOrdem, TOLERANCIA_L, type TomParaConferir } from "./cor/coerencia.ts";
export { CONFIANCA_CATALOGO, type CorDoCatalogo, corDoCatalogo } from "./cor/do-catalogo.ts";
export { type Buscar, fetchEducado } from "./http/educado.ts";
export { escolherFonte, type PedidoDeImportacao } from "./importar.ts";
export { montarLinhas, type OpcoesLinhas } from "./linhas.ts";
export * from "./tipos.ts";
