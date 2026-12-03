// Chamadas da API à Shopify na instalação do app (issue #21): troca do código do OAuth pelo token e
// Admin GraphQL. O `fetch` é injetável para os testes não saírem para a rede.

/** Versão estável da Admin API usada pela tone (a Shopify mantém cada uma por 12 meses). */
export const VERSAO_ADMIN = "2026-10";

/** `<loja>.myshopify.com`, o mesmo formato que `lojas_shopify.shop` aceita. */
export const SHOP_VALIDO = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;

export type Buscar = typeof fetch;

/**
 * Recusa ou resposta inesperada da Shopify. A mensagem só leva status e o texto da Shopify, sem dado de
 * Cliente, então o log de erro não tratado a registra (ver `app.ts`).
 */
export class ErroShopify extends Error {
  override name = "ErroShopify";
}

const PRAZO_MS = 10_000;

export type Token = { token: string; escopos: string[] };

/** Troca o `code` do callback pelo token offline da Loja. */
export async function trocarCodigo(
  buscar: Buscar,
  shop: string,
  app: { clienteId: string; segredo: string },
  codigo: string,
): Promise<Token> {
  const r = await buscar(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ client_id: app.clienteId, client_secret: app.segredo, code: codigo }),
    signal: AbortSignal.timeout(PRAZO_MS),
  });
  if (!r.ok) throw new ErroShopify(`Shopify recusou o código do OAuth (${r.status})`);
  const corpo = (await r.json()) as { access_token?: unknown; scope?: unknown };
  if (typeof corpo.access_token !== "string" || corpo.access_token === "") {
    throw new ErroShopify("Shopify respondeu sem access_token");
  }
  const escopos = typeof corpo.scope === "string" ? corpo.scope.split(",").filter(Boolean) : [];
  return { token: corpo.access_token, escopos };
}

/** Uma consulta à Admin GraphQL; falha em erro HTTP, `errors` ou `userErrors` do campo pedido. */
export async function admin<T>(
  buscar: Buscar,
  shop: string,
  token: string,
  query: string,
  variaveis?: Record<string, unknown>,
): Promise<T> {
  const r = await buscar(`https://${shop}/admin/api/${VERSAO_ADMIN}/graphql.json`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json", "X-Shopify-Access-Token": token },
    body: JSON.stringify({ query, variables: variaveis }),
    signal: AbortSignal.timeout(PRAZO_MS),
  });
  if (!r.ok) throw new ErroShopify(`Admin API da Shopify respondeu ${r.status}: ${(await r.text()).slice(0, 300)}`);
  const corpo = (await r.json()) as { data?: T; errors?: unknown };
  if (corpo.errors || !corpo.data) {
    // A mensagem da Shopify diz o motivo (ex.: acesso a dados protegidos de cliente não aprovado).
    const primeira = Array.isArray(corpo.errors)
      ? (corpo.errors[0] as { message?: unknown } | undefined)?.message
      : undefined;
    throw new ErroShopify(
      `Admin API da Shopify respondeu com errors${typeof primeira === "string" ? `: ${primeira}` : ""}`,
    );
  }
  return corpo.data;
}

export type DadosDaLojaShopify = { nome: string; dominioPrincipal: string | null; instalacao: string };

export async function lerLojaShopify(buscar: Buscar, shop: string, token: string): Promise<DadosDaLojaShopify> {
  const d = await admin<{
    shop: { name: string; primaryDomain: { host: string } | null };
    currentAppInstallation: { id: string };
  }>(buscar, shop, token, "{ shop { name primaryDomain { host } } currentAppInstallation { id } }");
  return {
    nome: d.shop.name,
    dominioPrincipal: d.shop.primaryDomain?.host.toLowerCase() ?? null,
    instalacao: d.currentAppInstallation.id,
  };
}

/**
 * Metafield da instalação do app (`app.metafields.tone.loader` no Liquid): o app embed lê dele a URL
 * do loader. Metafield do próprio app não pede escopo.
 */
export async function gravarUrlDoLoader(
  buscar: Buscar,
  shop: string,
  token: string,
  instalacao: string,
  url: string,
): Promise<void> {
  const d = await admin<{ metafieldsSet: { userErrors: { message: string }[] } }>(
    buscar,
    shop,
    token,
    `mutation($m: [MetafieldsSetInput!]!) { metafieldsSet(metafields: $m) { userErrors { message } } }`,
    { m: [{ ownerId: instalacao, namespace: "tone", key: "loader", type: "url", value: url }] },
  );
  if (d.metafieldsSet.userErrors.length > 0)
    throw new ErroShopify(
      `metafieldsSet recusado pela Shopify: ${d.metafieldsSet.userErrors.map((e) => e.message).join("; ")}`,
    );
}
