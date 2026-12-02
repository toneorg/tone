// Config da página e erros para o Sentry (issue #19). A API põe a config no `index.html`
// (`<meta name="tone-config">`, apps/api/src/rotas/widget.ts): a URL da API e, quando ligado, o
// Sentry do navegador. Fora da API (vite dev/preview), não há meta: vale `VITE_TONE_API` e os erros
// ficam desligados.
import { type ConfigDeErros, criarRelator } from "@tone/contracts/erros";
import type { ConfigDaPaginaDoWidget } from "@tone/contracts/loader";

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
  const e = bruta.erros as Partial<ConfigDeErros> | undefined;
  const erros =
    e &&
    typeof e.dsn === "string" &&
    typeof e.amostra === "number" &&
    typeof e.versao === "string" &&
    typeof e.ambiente === "string"
      ? (e as ConfigDeErros)
      : undefined;
  return erros ? { api, erros } : { api };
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
  janela.addEventListener("unhandledrejection", (e) => relatar(e.reason, "unhandledrejection"));
}
