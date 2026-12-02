// Config da página e erros para o Sentry (issue #19). A API põe a config no `index.html`
// (`<meta name="tone-config">`, apps/api/src/rotas/widget.ts): a URL da API e, quando ligado, o
// Sentry do navegador. Fora da API (vite dev/preview), não há meta: vale `VITE_TONE_API` e os erros
// ficam desligados.
import { criarRelator, ehConfigDeErros } from "@tone/contracts/erros";
import type { ConfigDaPaginaDoWidget } from "@tone/contracts/loader";
import { ErroApi } from "./api.ts";

const HTTP = /^https?:\/\/[^\s]+$/;

/** A config do `<meta name="tone-config">`, conferida; o que vier fora da forma é ignorado. */
export function lerConfigDaPagina(doc: Document, apiPadrao: string): ConfigDaPaginaDoWidget {
  let bruta: Partial<ConfigDaPaginaDoWidget> = {};
  try {
    bruta = JSON.parse(doc.querySelector('meta[name="tone-config"]')?.getAttribute("content") ?? "{}") ?? {};
  } catch {
    // meta quebrada: padrões
  }
  const api = typeof bruta.api === "string" && HTTP.test(bruta.api) ? bruta.api : apiPadrao;
  return ehConfigDeErros(bruta.erros) ? { api, erros: bruta.erros } : { api };
}

/**
 * Erros não tratados do Widget (render, handlers, promessas) para o Sentry. Só os de arquivos da
 * própria origem: extensão do navegador rodando no iframe não conta.
 */
export function relatarErrosDaJanela(janela: Window, config: ConfigDaPaginaDoWidget, loja: string | undefined): void {
  const origem = janela.location.origin;
  const relatar = criarRelator(config.erros, { origem: "widget", loja, proprias: [origem] });
  janela.addEventListener("error", (e) => {
    if (typeof e.filename === "string" && e.filename.startsWith(`${origem}/`)) relatar(e.error, "window.error");
  });
  // Falha de rede ou da API já vira tela de erro (e a API relata os 5xx dela): não é bug do Widget.
  janela.addEventListener("unhandledrejection", (e) => {
    if (!(e.reason instanceof ErroApi)) relatar(e.reason, "unhandledrejection");
  });
}
