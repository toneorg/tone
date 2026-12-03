// App Shopify (issue #21): cifra do token, HMAC do OAuth e dos webhooks, instalação (OAuth com a
// Shopify de mentira), token expirável (renovação, recusa, concorrência) e desinstalação contra o
// banco de testes, e a config do app em apps/shopify.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import type { Campos } from "../src/log.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { BLOCO_EMBED, ESCOPOS } from "../src/rotas/shopify.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { cifrar, decifrar, lerChave } from "../src/seguranca/cifra.ts";
import { assinarConsulta, assinarCorpo, consultaAssinada } from "../src/seguranca/hmac.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { VERSAO_ADMIN } from "../src/shopify/admin.ts";
import { repositorioInstalacoes, slugDoShop } from "../src/shopify/instalacoes.ts";
import { repositorioPedidosShopify } from "../src/shopify/pedidos.ts";
import { repositorioPrivacidade } from "../src/shopify/privacidade.ts";
import { tokenValido } from "../src/shopify/tokens.ts";

const CHAVE = lerChave(Buffer.alloc(32, 7).toString("base64"));
const SEGREDO = "segredo-do-app";
const CLIENTE = "cliente-id";

describe("cifra do token", () => {
  it("cifra e decifra; o guardado não parece um token da Shopify", () => {
    const guardado = cifrar("shpat_abc123", CHAVE);
    expect(guardado).toMatch(/^v1\./);
    expect(guardado).not.toContain("shpat_");
    expect(decifrar(guardado, CHAVE)).toBe("shpat_abc123");
    expect(cifrar("shpat_abc123", CHAVE)).not.toBe(guardado);
  });

  it("recusa chave errada, texto mexido e formato desconhecido", () => {
    const guardado = cifrar("shpat_abc123", CHAVE);
    expect(() => decifrar(guardado, lerChave(Buffer.alloc(32, 8).toString("base64")))).toThrow();
    const partes = guardado.split(".");
    partes[3] = Buffer.from("outra coisa").toString("base64url");
    expect(() => decifrar(partes.join("."), CHAVE)).toThrow();
    expect(() => decifrar("shpat_abc123", CHAVE)).toThrow();
    expect(() => lerChave("curta")).toThrow();
  });
});

describe("consultaAssinada", () => {
  it("confere o hmac hex da query sem ele, em ordem de chave", () => {
    const p = new URLSearchParams({ timestamp: "1", shop: "a.myshopify.com", code: "x" });
    p.set("hmac", assinarConsulta(p, SEGREDO));
    expect(consultaAssinada(p, SEGREDO)).toBe(true);
    p.set("shop", "b.myshopify.com");
    expect(consultaAssinada(p, SEGREDO)).toBe(false);
    p.delete("hmac");
    expect(consultaAssinada(p, SEGREDO)).toBe(false);
  });

  it("aceita também a assinatura com os valores codificados (host em base64 com =)", () => {
    const p = new URLSearchParams({ shop: "a.myshopify.com", host: "YWRtaW4uc2hvcGlmeS5jb20vc3RvcmUvYQ==" });
    p.set("hmac", assinarConsulta(p, SEGREDO, true));
    expect(consultaAssinada(p, SEGREDO)).toBe(true);
  });
});

describe("slugDoShop", () => {
  it("usa o subdomínio no formato de lojas.slug", () => {
    expect(slugDoShop("tone-dev-5msnom2y.myshopify.com")).toBe("tone-dev-5msnom2y");
    expect(slugDoShop("x.myshopify.com")).toBe("loja-x");
  });
});

describe("config do app em apps/shopify", () => {
  const pasta = join(import.meta.dirname, "..", "..", "shopify");
  const toml = readFileSync(join(pasta, "shopify.app.toml"), "utf8");
  const blocos = join(pasta, "extensions", "tone-tema", "blocks");

  it("pede os mesmos escopos que a API e aponta para as rotas dela", () => {
    expect(/^scopes = "(.*)"$/m.exec(toml)?.[1]?.split(",").sort()).toEqual([...ESCOPOS].sort());
    expect(toml).toContain('application_url = "https://tone-api.fly.dev/shopify/auth"');
    expect(toml).toContain('"https://tone-api.fly.dev/shopify/callback"');
    expect(toml).toContain('topics = [ "app/uninstalled" ]');
    expect(toml).toContain(`api_version = "${VERSAO_ADMIN}"`);
  });

  it("o app embed é o bloco do deep link e o app block reserva Botão e Selo", () => {
    const embed = readFileSync(join(blocos, `${BLOCO_EMBED}.liquid`), "utf8");
    expect(embed).toContain("app.metafields.tone.loader");
    expect(embed).toContain("window.toneShopify = { cliente: {{ customer.id | json }} }");
    const espacos = readFileSync(join(blocos, "espacos.liquid"), "utf8");
    expect(espacos).toContain('<div data-tone-botao style="min-height:48px"></div>');
    expect(espacos).toContain('<div data-tone-selo style="min-height:44px"></div>');
  });
});

// ── Rotas, com a Shopify de mentira ────────────────────────────────────────────

const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

type Chamada = { url: string; corpo: unknown; token: string | null };
const chamadas: Chamada[] = [];

/** A Shopify de mentira: token, dados da loja e metafieldsSet. */
const shopifyFalsa: typeof fetch = async (entrada, init) => {
  const url = String(entrada);
  const ehOauth = url.endsWith("/admin/oauth/access_token");
  // O OAuth vai form-encoded; a Admin GraphQL, em JSON.
  const corpo = ehOauth
    ? Object.fromEntries(new URLSearchParams(String(init?.body)))
    : JSON.parse(String(init?.body ?? "{}"));
  const token = new Headers(init?.headers).get("x-shopify-access-token");
  chamadas.push({ url, corpo, token });
  const json = (dados: unknown, status = 200) =>
    new Response(JSON.stringify(dados), { status, headers: { "Content-Type": "application/json" } });
  if (ehOauth) {
    if (corpo.code === "codigo-sem-validade") return json({ access_token: "shpat_eterno", scope: "read_orders" });
    return corpo.code === "codigo-bom" && corpo.expiring === "1"
      ? json({
          access_token: "shpat_token_de_teste",
          scope: "read_products,read_orders",
          expires_in: 3600,
          refresh_token: "shprt_refresh_de_teste",
          refresh_token_expires_in: 7_776_000,
        })
      : json({ error: "invalid" }, 400);
  }
  if (corpo.query?.includes("currentAppInstallation")) {
    const nome = new URL(url).hostname.startsWith("sh-nova") ? "Marca Nova" : "Marca Antiga";
    return json({
      data: {
        shop: { name: nome, primaryDomain: { host: "WWW.MARCA.COM.BR" } },
        currentAppInstallation: { id: "gid://shopify/AppInstallation/1" },
      },
    });
  }
  if (corpo.query?.includes("metafieldsSet")) return json({ data: { metafieldsSet: { userErrors: [] } } });
  return json({}, 404);
};

const app = criarApp({
  log: { info: () => {}, erro: () => {} },
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
  shopify: {
    clienteId: CLIENTE,
    segredo: SEGREDO,
    chaveToken: CHAVE,
    urlApi: "https://api.tone.test/",
    instalacoes: repositorioInstalacoes(sql),
    pedidos: repositorioPedidosShopify(sql),
    privacidade: repositorioPrivacidade(sql),
    buscar: shopifyFalsa,
  },
});

const assinada = (params: Record<string, string>) => {
  const p = new URLSearchParams(params);
  p.set("hmac", assinarConsulta(p, SEGREDO));
  return p;
};

/** `/shopify/auth` e depois `/shopify/callback` com o cookie e o `state` que ele deu. */
async function instalar(shop: string, mexer: (p: URLSearchParams) => void = () => {}) {
  const auth = await app.request(`/shopify/auth?${assinada({ shop, timestamp: "1" })}`);
  const estado = new URL(auth.headers.get("location") ?? "").searchParams.get("state") ?? "";
  const cookie = (auth.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  const p = new URLSearchParams({ shop, code: "codigo-bom", state: estado, timestamp: "2" });
  mexer(p);
  p.set("hmac", assinarConsulta(p, SEGREDO));
  return app.request(`/shopify/callback?${p}`, { headers: { cookie } });
}

const webhook = (
  topico: string,
  shop: string,
  corpo = "{}",
  assinatura = assinarCorpo(corpo, SEGREDO),
  disparado = new Date(),
) =>
  app.request("/shopify/webhooks", {
    method: "POST",
    body: corpo,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Topic": topico,
      "X-Shopify-Shop-Domain": shop,
      "X-Shopify-Hmac-Sha256": assinatura,
      "X-Shopify-Triggered-At": disparado.toISOString(),
    },
  });

describe("GET /shopify/auth", () => {
  it("manda para a autorização com escopos, redirect e state, e guarda o state num cookie assinado", async () => {
    const r = await app.request(`/shopify/auth?${assinada({ shop: "sh-a.myshopify.com", timestamp: "1" })}`);
    expect(r.status).toBe(302);
    const destino = new URL(r.headers.get("location") ?? "");
    expect(destino.origin + destino.pathname).toBe("https://sh-a.myshopify.com/admin/oauth/authorize");
    expect(destino.searchParams.get("client_id")).toBe(CLIENTE);
    expect(destino.searchParams.get("scope")).toBe(ESCOPOS.join(","));
    expect(destino.searchParams.get("redirect_uri")).toBe("https://api.tone.test/shopify/callback");
    expect(destino.searchParams.get("state")).toMatch(/^[0-9a-f]{32}$/);
    expect(r.headers.get("set-cookie")).toMatch(/tone_shopify_estado=.*HttpOnly.*Secure.*SameSite=Lax/);
  });

  it("recusa shop fora de *.myshopify.com e hmac errado", async () => {
    expect((await app.request("/shopify/auth?shop=evil.com")).status).toBe(400);
    expect((await app.request("/shopify/auth?shop=sh-a.myshopify.com&timestamp=1&hmac=00")).status).toBe(401);
  });
});

describe("GET /shopify/callback", () => {
  it("Loja nova: pede token expirável, guarda o par cifrado com as validades, grava a URL do loader e abre o editor", async () => {
    chamadas.length = 0;
    const antes = Date.now();
    const r = await instalar("sh-nova.myshopify.com");
    expect(r.status).toBe(302);
    const editor = new URL(r.headers.get("location") ?? "");
    expect(editor.origin + editor.pathname).toBe("https://sh-nova.myshopify.com/admin/themes/current/editor");
    expect(editor.searchParams.get("context")).toBe("apps");
    expect(editor.searchParams.get("activateAppId")).toBe(`${CLIENTE}/${BLOCO_EMBED}`);

    const [loja] = await sql`
      select l.slug, l.nome, l.status, l.plataforma, l.dominios, s.token_cifrado, s.escopos, s.desinstalado_em
      from public.lojas l join public.lojas_shopify s on s.loja_id = l.id
      where s.shop = 'sh-nova.myshopify.com'`;
    expect(loja).toMatchObject({
      slug: "sh-nova",
      nome: "Marca Nova",
      status: "onboarding",
      plataforma: "shopify",
      escopos: ["read_products", "read_orders"],
      desinstalado_em: null,
    });
    expect([...loja!.dominios].sort()).toEqual(["sh-nova.myshopify.com", "www.marca.com.br"]);
    expect(decifrar(loja?.token_cifrado, CHAVE)).toBe("shpat_token_de_teste");

    expect(chamadas[0]?.corpo).toEqual({
      client_id: CLIENTE,
      client_secret: SEGREDO,
      code: "codigo-bom",
      expiring: "1",
    });
    const [tokens] = await sql`
      select refresh_cifrado, token_expira_em, refresh_expira_em, reautorizar_desde
      from public.lojas_shopify where shop = 'sh-nova.myshopify.com'`;
    expect(decifrar(tokens?.refresh_cifrado, CHAVE)).toBe("shprt_refresh_de_teste");
    expect(tokens?.reautorizar_desde).toBeNull();
    const depois = Date.now();
    const venceEm = (d: Date, segundos: number) =>
      d.getTime() >= antes + segundos * 1000 - 1000 && d.getTime() <= depois + segundos * 1000 + 1000;
    expect(venceEm(tokens?.token_expira_em, 3600)).toBe(true);
    expect(venceEm(tokens?.refresh_expira_em, 7_776_000)).toBe(true);

    const metafield = chamadas.find((c) => JSON.stringify(c.corpo).includes("metafieldsSet"));
    expect(metafield?.token).toBe("shpat_token_de_teste");
    expect((metafield!.corpo as { variables: { m: unknown[] } }).variables.m).toEqual([
      {
        ownerId: "gid://shopify/AppInstallation/1",
        namespace: "tone",
        key: "loader",
        type: "url",
        value: "https://api.tone.test/l/sh-nova.js",
      },
    ]);
  });

  it("Loja que o time tone já criou com o domínio da Shopify: usa ela, sem criar outra", async () => {
    await sql`
      insert into public.lojas (slug, nome, dominios, plataforma, status)
      values ('sh-antiga-loja', 'Antiga', '{sh-antiga.myshopify.com}', 'shopify', 'ativa')`;
    const r = await instalar("sh-antiga.myshopify.com");
    expect(r.status).toBe(302);
    const lojas = await sql`
      select l.slug, l.status from public.lojas l join public.lojas_shopify s on s.loja_id = l.id
      where s.shop = 'sh-antiga.myshopify.com'`;
    expect(lojas).toEqual([{ slug: "sh-antiga-loja", status: "ativa" }]);
    const metafield = chamadas.findLast((c) => JSON.stringify(c.corpo).includes("metafieldsSet"));
    expect(JSON.stringify(metafield?.corpo)).toContain("https://api.tone.test/l/sh-antiga-loja.js");
  });

  it("código vencido ou já usado: 401, sem gravar nada", async () => {
    expect((await instalar("sh-vencido.myshopify.com", (p) => p.set("code", "codigo-velho"))).status).toBe(401);
    const [n] = await sql`select count(*)::int as n from public.lojas_shopify where shop = 'sh-vencido.myshopify.com'`;
    expect(n?.n).toBe(0);
  });

  it("Shopify devolvendo token que não vence: 401, sem gravar nada", async () => {
    expect((await instalar("sh-eterno.myshopify.com", (p) => p.set("code", "codigo-sem-validade"))).status).toBe(401);
    const [n] = await sql`select count(*)::int as n from public.lojas_shopify where shop = 'sh-eterno.myshopify.com'`;
    expect(n?.n).toBe(0);
  });

  it("recusa state trocado, hmac errado e sem cookie, sem gravar nada", async () => {
    expect((await instalar("sh-recusa.myshopify.com", (p) => p.set("state", "outro"))).status).toBe(401);
    const semHmac = new URLSearchParams({ shop: "sh-recusa.myshopify.com", code: "codigo-bom", hmac: "00" });
    expect((await app.request(`/shopify/callback?${semHmac}`)).status).toBe(401);
    const semCookie = assinada({ shop: "sh-recusa.myshopify.com", code: "codigo-bom", state: "x" });
    expect((await app.request(`/shopify/callback?${semCookie}`)).status).toBe(401);
    const [n] = await sql`select count(*)::int as n from public.lojas_shopify where shop = 'sh-recusa.myshopify.com'`;
    expect(n?.n).toBe(0);
  });
});

describe("POST /shopify/webhooks", () => {
  it("recusa corpo sem a assinatura certa", async () => {
    expect((await webhook("app/uninstalled", "sh-nova.myshopify.com", "{}", "errada")).status).toBe(401);
  });

  it("app/uninstalled desliga a Loja e apaga o token; reinstalar liga de novo", async () => {
    const lojas = repositorioLojas(sql);
    await instalar("sh-volta.myshopify.com");
    expect(await lojas.publicaPorSlug("sh-volta")).not.toBeNull();

    expect((await webhook("app/uninstalled", "sh-volta.myshopify.com")).status).toBe(200);
    const [depois] = await sql`
      select l.status, s.token_cifrado, s.token_expira_em, s.refresh_cifrado, s.refresh_expira_em, s.escopos,
        s.desinstalado_em is not null as desinstalada
      from public.lojas l join public.lojas_shopify s on s.loja_id = l.id
      where s.shop = 'sh-volta.myshopify.com'`;
    expect(depois).toEqual({
      status: "pausada",
      token_cifrado: "",
      token_expira_em: null,
      refresh_cifrado: "",
      refresh_expira_em: null,
      escopos: [],
      desinstalada: true,
    });
    expect(await lojas.publicaPorSlug("sh-volta")).toBeNull();

    await instalar("sh-volta.myshopify.com");
    const [denovo] = await sql`select status from public.lojas where slug = 'sh-volta'`;
    expect(denovo?.status).toBe("ativa");
    expect(await lojas.publicaPorSlug("sh-volta")).not.toBeNull();
  });

  it("app/uninstalled atrasado, de antes da reinstalação, não desliga a instalação nova", async () => {
    const antes = new Date(Date.now() - 60_000);
    await instalar("sh-atraso.myshopify.com");
    expect((await webhook("app/uninstalled", "sh-atraso.myshopify.com", "{}", undefined, antes)).status).toBe(200);
    const [loja] = await sql`
      select l.status, s.desinstalado_em from public.lojas l join public.lojas_shopify s on s.loja_id = l.id
      where s.shop = 'sh-atraso.myshopify.com'`;
    expect(loja).toEqual({ status: "onboarding", desinstalado_em: null });
  });

  it("reinstalar não reativa uma Loja que o Admin tone encerrou", async () => {
    await instalar("sh-encerrada.myshopify.com");
    await sql`update public.lojas set status = 'encerrada' where slug = 'sh-encerrada'`;
    await webhook("app/uninstalled", "sh-encerrada.myshopify.com");
    await instalar("sh-encerrada.myshopify.com");
    const [loja] = await sql`select status from public.lojas where slug = 'sh-encerrada'`;
    expect(loja?.status).toBe("encerrada");
  });

  // Os de privacidade (customers/*, shop/redact) estão em privacidade.test.ts.
  it("loja desconhecida e tópico sem tratamento: 200, sem mudar nada", async () => {
    expect((await webhook("products/update", "sh-nova.myshopify.com")).status).toBe(200);
    expect((await webhook("app/uninstalled", "nunca-instalou.myshopify.com")).status).toBe(200);
    const [loja] = await sql`select status from public.lojas where slug = 'sh-nova'`;
    expect(loja?.status).toBe("onboarding");
  });
});

// ── Token expirável: renovação, recusa e concorrência ───────────────────────────

describe("tokenValido", () => {
  const AGORA = new Date("2026-12-03T12:00:00Z");
  const APP = { clienteId: CLIENTE, segredo: SEGREDO };
  const minutos = (n: number) => new Date(AGORA.getTime() + n * 60_000);

  /** Instalação com o par dado (validades relativas a AGORA, em minutos). */
  async function instalacao(shop: string, tokenMin: number, refreshMin: number) {
    const [loja] = await sql<{ id: string }[]>`
      insert into public.lojas (slug, nome, dominios, plataforma)
      values (${slugDoShop(shop)}, 'Loja Token', ${[shop]}, 'shopify') returning id`;
    await sql`
      insert into public.lojas_shopify (loja_id, shop, token_cifrado, token_expira_em, refresh_cifrado, refresh_expira_em, escopos)
      values (${loja!.id}, ${shop}, ${cifrar("shpat_velho", CHAVE)}, ${minutos(tokenMin)},
        ${cifrar("shprt_velho", CHAVE)}, ${minutos(refreshMin)}, '{read_orders}')`;
  }

  const linha = async (shop: string) => {
    const [l] = await sql`
      select token_cifrado, token_expira_em, refresh_cifrado, refresh_expira_em, reautorizar_desde
      from public.lojas_shopify where shop = ${shop}`;
    return l!;
  };

  /** Endpoint de token de mentira: guarda os corpos das renovações e responde com `resposta`. */
  function oauthFalso(resposta: () => Response, esperaMs = 0) {
    const corpos: Record<string, string>[] = [];
    const buscar: typeof fetch = async (_url, init) => {
      corpos.push(Object.fromEntries(new URLSearchParams(String(init?.body))));
      if (esperaMs) await new Promise((r) => setTimeout(r, esperaMs));
      return resposta();
    };
    return { corpos, buscar };
  }
  const parNovo = () =>
    Response.json({
      access_token: "shpat_novo",
      expires_in: 3600,
      refresh_token: "shprt_novo",
      refresh_token_expires_in: 7_776_000,
    });

  const logs: { msg: string; campos?: Campos }[] = [];
  const deps = (buscar: typeof fetch) => ({
    sql,
    chaveToken: CHAVE,
    app: APP,
    buscar,
    agora: () => AGORA,
    log: {
      info: (msg: string, campos?: Campos) => logs.push({ msg, campos }),
      erro: (msg: string, campos?: Campos) => logs.push({ msg, campos }),
    },
  });

  it("token com folga: devolve o atual, sem falar com a Shopify", async () => {
    await instalacao("tk-folga.myshopify.com", 50, 60 * 24);
    const { corpos, buscar } = oauthFalso(parNovo);
    expect(await tokenValido(deps(buscar), "tk-folga.myshopify.com")).toBe("shpat_velho");
    expect(corpos).toHaveLength(0);
  });

  it("perto de vencer: renova pelo refresh e grava o par novo cifrado", async () => {
    await instalacao("tk-renova.myshopify.com", 2, 60 * 24);
    const { corpos, buscar } = oauthFalso(parNovo);
    expect(await tokenValido(deps(buscar), "tk-renova.myshopify.com")).toBe("shpat_novo");
    expect(corpos).toEqual([
      { grant_type: "refresh_token", client_id: CLIENTE, client_secret: SEGREDO, refresh_token: "shprt_velho" },
    ]);
    const l = await linha("tk-renova.myshopify.com");
    expect(decifrar(l.token_cifrado, CHAVE)).toBe("shpat_novo");
    expect(decifrar(l.refresh_cifrado, CHAVE)).toBe("shprt_novo");
    expect(l.token_expira_em).toEqual(minutos(60));
    expect(l.refresh_expira_em).toEqual(minutos(60 * 24 * 90));
    // A próxima chamada usa o par novo sem renovar de novo.
    expect(await tokenValido(deps(buscar), "tk-renova.myshopify.com")).toBe("shpat_novo");
    expect(corpos).toHaveLength(1);
  });

  it("duas chamadas ao mesmo tempo: uma renovação só (o refresh é de uso único)", async () => {
    await instalacao("tk-corrida.myshopify.com", -5, 60 * 24);
    const { corpos, buscar } = oauthFalso(parNovo, 200);
    const tokens = await Promise.all([
      tokenValido(deps(buscar), "tk-corrida.myshopify.com"),
      tokenValido(deps(buscar), "tk-corrida.myshopify.com"),
    ]);
    expect(tokens).toEqual(["shpat_novo", "shpat_novo"]);
    expect(corpos).toHaveLength(1);
  });

  it("refresh recusado (401 invalid_request): marca reautorizar, sem pausar a Loja", async () => {
    await instalacao("tk-recusa.myshopify.com", 1, 60 * 24);
    const { buscar } = oauthFalso(() =>
      Response.json(
        { error: "invalid_request", error_description: "This request requires an active refresh_token" },
        { status: 401 },
      ),
    );
    logs.length = 0;
    expect(await tokenValido(deps(buscar), "tk-recusa.myshopify.com")).toBeNull();
    expect((await linha("tk-recusa.myshopify.com")).reautorizar_desde).not.toBeNull();
    expect(logs).toContainEqual({
      msg: "shopify_reautorizar",
      campos: { shop: "tk-recusa.myshopify.com", motivo: "refresh_recusado" },
    });
    const [loja] = await sql`select status from public.lojas where slug = 'tk-recusa'`;
    expect(loja?.status).toBe("onboarding");
    // Fora da reconciliação até reautorizar, e sem nova tentativa de renovar.
    const ativas = await repositorioPedidosShopify(sql).instalacoesAtivas();
    expect(ativas.map((i) => i.shop)).not.toContain("tk-recusa.myshopify.com");
    const outra = oauthFalso(parNovo);
    expect(await tokenValido(deps(outra.buscar), "tk-recusa.myshopify.com")).toBeNull();
    expect(outra.corpos).toHaveLength(0);
  });

  it("refresh vencido: marca reautorizar sem chamar a Shopify", async () => {
    await instalacao("tk-vencido.myshopify.com", -10, -1);
    const { corpos, buscar } = oauthFalso(parNovo);
    expect(await tokenValido(deps(buscar), "tk-vencido.myshopify.com")).toBeNull();
    expect(corpos).toHaveLength(0);
    expect((await linha("tk-vencido.myshopify.com")).reautorizar_desde).not.toBeNull();
  });

  it("falha passageira (5xx): lança e mantém o par atual para tentar de novo", async () => {
    await instalacao("tk-5xx.myshopify.com", 1, 60 * 24);
    const { buscar } = oauthFalso(() => new Response("erro", { status: 503 }));
    await expect(tokenValido(deps(buscar), "tk-5xx.myshopify.com")).rejects.toThrow(/503/);
    const l = await linha("tk-5xx.myshopify.com");
    expect(l.reautorizar_desde).toBeNull();
    expect(decifrar(l.refresh_cifrado, CHAVE)).toBe("shprt_velho");
  });

  it("credencial do app recusada (invalid_client): falha passageira, sem marcar reautorizar", async () => {
    await instalacao("tk-cliente.myshopify.com", 1, 60 * 24);
    const { buscar } = oauthFalso(() =>
      Response.json({ error: "invalid_client", error_description: "Client authentication failed" }, { status: 401 }),
    );
    await expect(tokenValido(deps(buscar), "tk-cliente.myshopify.com")).rejects.toThrow(/invalid_client/);
    expect((await linha("tk-cliente.myshopify.com")).reautorizar_desde).toBeNull();
  });

  it("trava presa por outra renovação: desiste no lock_timeout e lança, sem chamar a Shopify", async () => {
    await instalacao("tk-trava.myshopify.com", 1, 60 * 24);
    const { corpos, buscar } = oauthFalso(parNovo);
    let soltar = () => {};
    const segurando = sql.begin(async (tx) => {
      await tx`select 1 from public.lojas_shopify where shop = 'tk-trava.myshopify.com' for update`;
      await new Promise<void>((r) => {
        soltar = r;
      });
    });
    await new Promise((r) => setTimeout(r, 100));
    try {
      await expect(tokenValido(deps(buscar), "tk-trava.myshopify.com")).rejects.toMatchObject({ code: "55P03" });
      expect(corpos).toHaveLength(0);
    } finally {
      soltar();
      await segurando;
    }
  });

  it("reautorizar pelo OAuth grava o par novo e limpa a marca", async () => {
    await instalar("sh-nova.myshopify.com");
    await sql`update public.lojas_shopify set reautorizar_desde = now() where shop = 'sh-nova.myshopify.com'`;
    await instalar("sh-nova.myshopify.com");
    expect((await linha("sh-nova.myshopify.com")).reautorizar_desde).toBeNull();
  });
});
