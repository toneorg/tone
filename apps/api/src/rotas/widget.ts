// O Widget servido pela própria API em `/w/` (issue #19), enquanto não há CDN no subdomínio
// (docs/decisoes.md). O loader abre `{URL_WIDGET}?loja=&visitante=&linha=&cliente=` num iframe.
//  - `assets/*` têm hash no nome: cache longo e imutável.
//  - `index.html` tem cache curto (aponta para os assets do deploy atual) e leva, por resposta:
//    a config da página (`<meta name="tone-config">`: API e erros para o Sentry) e o CSP com
//    `frame-ancestors` só dos domínios da Loja de `?loja=`. Loja desconhecida: ninguém emoldura.
// Com uma CDN na frente da API (Cloudflare, por exemplo), basta trocar `URL_WIDGET` e `ORIGENS_TONE`:
// a CDN respeita esses `Cache-Control` e o `index.html` continua vindo daqui, com o CSP por Loja.
import { SlugLoja } from "@tone/contracts";
import { type ConfigDeErros, destinoDoDsn } from "@tone/contracts/erros";
import type { ConfigDaPaginaDoWidget } from "@tone/contracts/loader";
import { Hono } from "hono";
import { compress } from "hono/compress";
import { etag } from "hono/etag";
import { responderErro } from "../erros.ts";
import type { RepositorioLojas } from "../lojas/repositorio.ts";
import { LimiteDeRequisicoes } from "../seguranca/limite.ts";
import type { AmbienteApi } from "../tipos.ts";
import type { ArquivosDoWidget } from "../widget.ts";

export type DepsWidget = {
  lojas: RepositorioLojas;
  widget: {
    /** O build do Widget, lido na partida; `null` = `/w/` responde 404. */
    arquivos: ArquivosDoWidget | null;
    /** Origem pública da API; sem ela, a da requisição. */
    urlApi?: string;
    /** Erros do Widget para o Sentry; ausente = desligado. */
    erros?: ConfigDeErros;
    /** Por IP, só no `index.html` (que consulta a Loja). Padrão: 600 por minuto. */
    limite?: LimiteDeRequisicoes;
  };
};

/** Hash no nome: o arquivo nunca muda. */
export const CACHE_ASSETS = "public, max-age=31536000, immutable";
/**
 * O `index.html` aponta para os assets do deploy atual, que o deploy seguinte apaga: sempre
 * revalidado (ETag, 304 sem corpo), para um `index.html` velho nunca pedir um asset que não existe.
 */
export const CACHE_INDICE = "public, no-cache";
/** O editor de tema da Shopify emoldura a vitrine em `admin.shopify.com`, e o CSP vale para a cadeia toda. */
const MOLDURA_SHOPIFY = "admin.shopify.com";

const HOST = /^[a-z0-9.-]{1,253}$/;

/** JSON num atributo HTML entre aspas duplas. */
const emAtributo = (valor: unknown) =>
  JSON.stringify(valor).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function indiceComConfig(indice: string, config: ConfigDaPaginaDoWidget): string {
  return indice.replace("</head>", `  <meta name="tone-config" content="${emAtributo(config)}" />\n  </head>`);
}

/**
 * CSP do `index.html`. `img-src https:` por causa do swatch do Tom (CDN da Loja); estilos só por
 * arquivo e CSSOM (o tema entra por `style.setProperty`).
 */
export function cspDoWidget(o: {
  api: string;
  erros?: ConfigDeErros;
  dominios: readonly string[];
  plataforma?: string;
}): string {
  const conectar = [new URL(o.api).origin];
  const sentry = o.erros && destinoDoDsn(o.erros.dsn);
  if (sentry) conectar.push(new URL(sentry).origin);
  const molduras = o.dominios.map((d) => d.toLowerCase()).filter((d) => HOST.test(d));
  if (molduras.length && o.plataforma === "shopify") molduras.push(MOLDURA_SHOPIFY);
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: https:",
    "font-src 'self'",
    `connect-src ${conectar.join(" ")}`,
    "base-uri 'none'",
    "form-action 'none'",
    `frame-ancestors ${molduras.length ? molduras.map((d) => `https://${d}`).join(" ") : "'none'"}`,
  ].join("; ");
}

export function rotasWidget(deps: DepsWidget) {
  const app = new Hono<AmbienteApi>();
  const { arquivos, urlApi, erros } = deps.widget;
  const limite = deps.widget.limite ?? new LimiteDeRequisicoes(600, 60_000);

  // Os assets ficam relativos (`./assets/…`, `base: "./"` no Vite): o caminho precisa da barra.
  app.get("/w", (c) => c.redirect(`/w/${new URL(c.req.url).search}`, 301));

  app.get("/w/assets/:nome", compress(), (c) => {
    const arquivo = arquivos?.assets.get(c.req.param("nome"));
    if (!arquivo) {
      c.header("Cache-Control", "no-store");
      return responderErro(c, "nao_encontrado", 404);
    }
    c.header("Content-Type", arquivo.tipo);
    c.header("Cache-Control", CACHE_ASSETS);
    return c.body(arquivo.corpo);
  });

  for (const caminho of ["/w/", "/w/index.html"]) {
    app.get(caminho, etag(), compress(), async (c) => {
      if (!arquivos) return responderErro(c, "nao_encontrado", 404);
      // Com CDN na frente, o Fly-Client-IP vira o IP da borda: a CDN precisa repassar o IP real
      // (docs/arquitetura.md, "Estáticos"), senão o limite passa a valer por borda.
      const ip = c.req.header("fly-client-ip") ?? "sem-ip";
      if (!limite.contar(ip)) {
        c.header("Retry-After", String(limite.segundosAteLiberar(ip)));
        return responderErro(c, "limite_de_requisicoes", 429);
      }
      const slug = SlugLoja.safeParse(c.req.query("loja"));
      const loja = slug.success ? await deps.lojas.publicaPorSlug(slug.data) : null;
      const api = (urlApi ?? new URL(c.req.url).origin).replace(/\/+$/, "");
      c.header(
        "Content-Security-Policy",
        cspDoWidget({ api, erros, dominios: loja?.dominios ?? [], plataforma: loja?.plataforma }),
      );
      c.header("Cache-Control", CACHE_INDICE);
      return c.html(indiceComConfig(arquivos.indice, erros ? { api, erros } : { api }));
    });
  }

  return app;
}
