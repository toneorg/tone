// Chamadas da API à Shopify (issue #21): troca do código do OAuth pelo par de tokens expiráveis,
// renovação pelo refresh token e Admin GraphQL. O `fetch` é injetável para os testes não saírem para a rede.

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

/** Par de tokens expiráveis da Shopify: o access token vale 1 h e o refresh token, 90 dias. */
export type ParDeTokens = { token: string; expiraEm: Date; refresh: string; refreshExpiraEm: Date };
export type Token = ParDeTokens & { escopos: string[] };

export type AppShopify = { clienteId: string; segredo: string };

/**
 * A Shopify não aceita mais o refresh token (vencido, já trocado, app desinstalado): só um OAuth novo
 * resolve. Falha de rede, 429 e 5xx não viram isto: dá para tentar de novo com o mesmo refresh.
 */
export class RefreshRecusado extends ErroShopify {
  override name = "RefreshRecusado";
}

/** Prazo da renovação: abaixo do `statement_timeout` (5 s) de quem espera a trava da linha (ver tokens.ts). */
export const PRAZO_RENOVACAO_MS = 4_000;

type RespostaDeToken = { ok: true; tokens: Token } | { ok: false; status: number; texto: string };

/** POST form-encoded em `/admin/oauth/access_token`, que serve à troca do código e à renovação. */
async function pedirTokens(
  buscar: Buscar,
  shop: string,
  campos: Record<string, string>,
  agora: Date,
  prazoMs = PRAZO_MS,
): Promise<RespostaDeToken> {
  const r = await buscar(`https://${shop}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams(campos).toString(),
    signal: AbortSignal.timeout(prazoMs),
  });
  if (!r.ok) return { ok: false, status: r.status, texto: (await r.text()).slice(0, 200) };
  const corpo = (await r.json()) as Record<string, unknown>;
  const { access_token, refresh_token, expires_in, refresh_token_expires_in, scope } = corpo;
  if (typeof access_token !== "string" || access_token === "") {
    throw new ErroShopify("Shopify respondeu sem access_token");
  }
  if (
    typeof refresh_token !== "string" ||
    refresh_token === "" ||
    typeof expires_in !== "number" ||
    typeof refresh_token_expires_in !== "number"
  ) {
    throw new ErroShopify("Shopify respondeu com token que não vence (faltou expiring=1?)");
  }
  const daqui = (segundos: number) => new Date(agora.getTime() + segundos * 1000);
  return {
    ok: true,
    tokens: {
      token: access_token,
      expiraEm: daqui(expires_in),
      refresh: refresh_token,
      refreshExpiraEm: daqui(refresh_token_expires_in),
      escopos: typeof scope === "string" ? scope.split(",").filter(Boolean) : [],
    },
  };
}

/** Troca o `code` do callback pelo par de tokens offline expiráveis da Loja (`expiring=1`). */
export async function trocarCodigo(
  buscar: Buscar,
  shop: string,
  app: AppShopify,
  codigo: string,
  agora = new Date(),
): Promise<Token> {
  const r = await pedirTokens(
    buscar,
    shop,
    { client_id: app.clienteId, client_secret: app.segredo, code: codigo, expiring: "1" },
    agora,
  );
  if (!r.ok) throw new ErroShopify(`Shopify recusou o código do OAuth (${r.status})`);
  return r.tokens;
}

/**
 * O refresh token não serve mais. A Shopify responde 401 `invalid_request` ("requires an active
 * refresh_token") para refresh desconhecido, já trocado, vencido ou de app desinstalado. Credencial do
 * app errada (`invalid_client`, segredo trocado no Fly) não entra aqui: marcaria todas as Lojas.
 */
const refreshMorto = (status: number, texto: string) =>
  (status === 400 || status === 401) &&
  /invalid_request|invalid_grant|refresh_token/.test(texto) &&
  !/invalid_client/.test(texto);

/**
 * Renova o par pelo refresh token. A Shopify devolve um refresh novo; o antigo vale até o app usar o
 * novo, pedir outro token pelo OAuth, 30 dias depois do primeiro uso ou o fim dos 90 dias (doc
 * "Access tokens", shopify.dev/docs/apps/build/authentication-authorization/access-tokens).
 */
export async function renovarTokens(
  buscar: Buscar,
  shop: string,
  app: AppShopify,
  refresh: string,
  agora = new Date(),
): Promise<ParDeTokens> {
  const r = await pedirTokens(
    buscar,
    shop,
    { grant_type: "refresh_token", client_id: app.clienteId, client_secret: app.segredo, refresh_token: refresh },
    agora,
    PRAZO_RENOVACAO_MS,
  );
  if (r.ok) return r.tokens;
  if (refreshMorto(r.status, r.texto)) {
    throw new RefreshRecusado(`Shopify recusou o refresh token (${r.status}): ${r.texto}`);
  }
  // Rede, 429, 5xx e credencial do app: passageiro para a Loja (o log de erro avisa o time).
  throw new ErroShopify(`Shopify falhou ao renovar o token (${r.status}): ${r.texto}`);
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
