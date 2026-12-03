// App Shopify não listado (RF-102, issue #21): OAuth e webhooks.
//
//   GET  /shopify/auth      URL do app (application_url): a Shopify abre aqui depois da instalação e
//                           quando o Lojista abre o app no admin. Manda para a tela de autorização.
//   GET  /shopify/callback  volta do OAuth: confere HMAC e `state`, troca o código pelo par de tokens
//                           expiráveis (access + refresh), cifra, grava, liga a Loja, grava a URL do loader no metafield do app e manda o
//                           Lojista ao editor de tema com o app embed já ligado (falta só salvar).
//   POST /shopify/webhooks  `app/uninstalled` desliga a Loja. Os de privacidade (`customers/data_request`,
//                           `customers/redact`, `shop/redact`, issue #23) ficam em shopify/privacidade.ts.
//                           `orders/create` e `fulfillments/create|update` gravam Pedido e entrega
//                           (issue #22, shopify/pedidos.ts).
import { randomBytes } from "node:crypto";
import { type Context, Hono } from "hono";
import { deleteCookie, getSignedCookie, setSignedCookie } from "hono/cookie";
import { responderErro } from "../erros.ts";
import type { Log } from "../log.ts";
import { consultaAssinada, corpoAssinado } from "../seguranca/hmac.ts";
import {
  type Buscar,
  gravarUrlDoLoader,
  lerLojaShopify,
  SHOP_VALIDO,
  type Token,
  trocarCodigo,
} from "../shopify/admin.ts";
import type { RepositorioInstalacoes } from "../shopify/instalacoes.ts";
import { ehTopicoDePedido, type RepositorioPedidosShopify, tratarWebhookDePedido } from "../shopify/pedidos.ts";
import {
  ehTopicoDePrivacidade,
  type RepositorioPrivacidade,
  tratarWebhookDePrivacidade,
} from "../shopify/privacidade.ts";
import { colunasDoPar } from "../shopify/tokens.ts";
import type { AmbienteApi } from "../tipos.ts";

/** Escopos pedidos na instalação (RF-102): catálogo, pedidos e entregas, só leitura. */
export const ESCOPOS = ["read_products", "read_orders", "read_fulfillments"] as const;

/** Nome do arquivo do app embed em `apps/shopify/extensions/tone-tema/blocks/`. */
export const BLOCO_EMBED = "loader";

export type ConfigShopify = {
  clienteId: string;
  segredo: string;
  chaveToken: Buffer;
  /** Origem pública da API: monta o redirect do OAuth e a URL do loader. */
  urlApi: string;
};

export type DepsShopify = {
  log: Log;
  shopify: ConfigShopify & {
    instalacoes: RepositorioInstalacoes;
    pedidos: RepositorioPedidosShopify;
    privacidade: RepositorioPrivacidade;
    buscar?: Buscar;
  };
};

const COOKIE_ESTADO = "tone_shopify_estado";

const shopDaQuery = (c: Context<AmbienteApi>): string | null => {
  const shop = c.req.query("shop")?.toLowerCase();
  return shop && SHOP_VALIDO.test(shop) ? shop : null;
};

const paramsDa = (c: Context<AmbienteApi>) => new URL(c.req.url).searchParams;

/**
 * Grava a instalação e a URL do loader no metafield do app. Se o metafield falhar depois do banco, a
 * Loja fica instalada sem loader no tema até a próxima abertura do app, que refaz tudo (é idempotente).
 */
async function instalarApp(
  cfg: DepsShopify["shopify"],
  buscar: Buscar,
  base: string,
  shop: string,
  par: Token,
): Promise<{ slug: string; nova: boolean }> {
  // O token acabou de sair do OAuth e vale 1 h: as duas chamadas daqui não precisam de `tokenValido`.
  const { token, escopos } = par;
  const loja = await lerLojaShopify(buscar, shop, token);
  const instalada = await cfg.instalacoes.instalar({
    shop,
    tokens: colunasDoPar(par, cfg.chaveToken),
    escopos,
    nome: loja.nome,
    dominioPrincipal: loja.dominioPrincipal,
  });
  await gravarUrlDoLoader(buscar, shop, token, loja.instalacao, `${base}/l/${instalada.slug}.js`);
  return instalada;
}

export function rotasShopify(deps: DepsShopify) {
  const app = new Hono<AmbienteApi>();
  const cfg = deps.shopify;
  const buscar = cfg.buscar ?? fetch;
  const base = cfg.urlApi.replace(/\/+$/, "");

  app.get("/shopify/auth", async (c) => {
    const shop = shopDaQuery(c);
    if (!shop) return responderErro(c, "requisicao_invalida", 400);
    // Vindo do admin, a query é assinada; sem `hmac` (link digitado) a autorização da Shopify basta.
    const params = paramsDa(c);
    if (params.has("hmac") && !consultaAssinada(params, cfg.segredo)) {
      return responderErro(c, "nao_autorizado", 401);
    }
    const estado = randomBytes(16).toString("hex");
    await setSignedCookie(c, COOKIE_ESTADO, `${estado}.${shop}`, cfg.segredo, {
      path: "/shopify",
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
      maxAge: 600,
    });
    const autorizar = new URL(`https://${shop}/admin/oauth/authorize`);
    autorizar.searchParams.set("client_id", cfg.clienteId);
    autorizar.searchParams.set("scope", ESCOPOS.join(","));
    autorizar.searchParams.set("redirect_uri", `${base}/shopify/callback`);
    autorizar.searchParams.set("state", estado);
    return c.redirect(autorizar.toString(), 302);
  });

  app.get("/shopify/callback", async (c) => {
    const shop = shopDaQuery(c);
    const params = paramsDa(c);
    const codigo = params.get("code");
    if (!shop || !codigo) return responderErro(c, "requisicao_invalida", 400);
    if (!consultaAssinada(params, cfg.segredo)) return responderErro(c, "nao_autorizado", 401);
    const cookie = await getSignedCookie(c, cfg.segredo, COOKIE_ESTADO);
    if (!cookie || cookie !== `${params.get("state")}.${shop}`) return responderErro(c, "nao_autorizado", 401);

    // Código vencido ou já usado (ex.: o Lojista recarregou o callback): recusado, sem tocar no banco.
    const token = await trocarCodigo(buscar, shop, cfg, codigo).catch((e: unknown) => {
      deps.log.erro("shopify_oauth_recusado", { mensagem: e instanceof Error ? e.message.slice(0, 200) : undefined });
      return null;
    });
    if (!token) return responderErro(c, "nao_autorizado", 401);
    const { slug, nova } = await instalarApp(cfg, buscar, base, shop, token);
    deps.log.info("shopify_instalado", { loja: slug, nova, escopos: token.escopos.join(",") });

    deleteCookie(c, COOKIE_ESTADO, { path: "/shopify", secure: true });
    // Deep link do editor de tema: abre com o app embed ligado; o Lojista só salva.
    const editor = new URL(`https://${shop}/admin/themes/current/editor`);
    editor.searchParams.set("context", "apps");
    editor.searchParams.set("activateAppId", `${cfg.clienteId}/${BLOCO_EMBED}`);
    return c.redirect(editor.toString(), 302);
  });

  app.post("/shopify/webhooks", async (c) => {
    const corpo = await c.req.text();
    if (!corpoAssinado(corpo, c.req.header("x-shopify-hmac-sha256"), cfg.segredo)) {
      return responderErro(c, "nao_autorizado", 401);
    }
    const topico = c.req.header("x-shopify-topic") ?? "";
    const shop = c.req.header("x-shopify-shop-domain")?.toLowerCase() ?? "";
    if (topico === "app/uninstalled" && SHOP_VALIDO.test(shop)) {
      // A Shopify reenvia por até 48 h: um `app/uninstalled` disparado antes de uma reinstalação não
      // pode desligar a instalação nova.
      const disparado = new Date(c.req.header("x-shopify-triggered-at") ?? "");
      const loja = await cfg.instalacoes.desinstalar(shop, Number.isNaN(disparado.getTime()) ? new Date() : disparado);
      deps.log.info("shopify_desinstalado", { loja: loja?.slug ?? null });
    } else if (ehTopicoDePedido(topico) && SHOP_VALIDO.test(shop)) {
      await tratarWebhookDePedido(cfg.pedidos, deps.log, topico, shop, corpo);
    } else if (ehTopicoDePrivacidade(topico) && SHOP_VALIDO.test(shop)) {
      const r = await tratarWebhookDePrivacidade(cfg.privacidade, topico, shop, corpo);
      if (!r) return responderErro(c, "requisicao_invalida", 400);
      deps.log.info("shopify_privacidade", { topico, ...r });
    } else {
      // Tópicos ainda sem tratamento: 200 para a Shopify não reenviar.
      deps.log.info("shopify_webhook_ignorado", { topico });
    }
    return c.body(null, 200);
  });

  return app;
}
