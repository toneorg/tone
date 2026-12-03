// App Shopify (issue #21): cifra do token, HMAC do OAuth e dos webhooks, instalação (OAuth com a
// Shopify de mentira) e desinstalação contra o banco de testes, e a config do app em apps/shopify.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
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
  const corpo = JSON.parse(String(init?.body ?? "{}"));
  const token = new Headers(init?.headers).get("x-shopify-access-token");
  chamadas.push({ url, corpo, token });
  const json = (dados: unknown, status = 200) =>
    new Response(JSON.stringify(dados), { status, headers: { "Content-Type": "application/json" } });
  if (url.endsWith("/admin/oauth/access_token")) {
    return corpo.code === "codigo-bom"
      ? json({ access_token: "shpat_token_de_teste", scope: "read_products,read_orders" })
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
  it("Loja nova: cria em Onboarding, guarda o token cifrado, grava a URL do loader e abre o editor", async () => {
    chamadas.length = 0;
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
      select l.status, s.token_cifrado, s.escopos, s.desinstalado_em is not null as desinstalada
      from public.lojas l join public.lojas_shopify s on s.loja_id = l.id
      where s.shop = 'sh-volta.myshopify.com'`;
    expect(depois).toEqual({ status: "pausada", token_cifrado: "", escopos: [], desinstalada: true });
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
