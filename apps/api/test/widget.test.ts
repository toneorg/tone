// `/w/` (issue #19): o Widget servido pela API, com cache por tipo de arquivo e CSP por Loja.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { criarApp } from "../src/app.ts";
import type { LojaPublica } from "../src/lojas/repositorio.ts";
import { CACHE_ASSETS, CACHE_INDICE, cspDoWidget } from "../src/rotas/widget.ts";
import type { DadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { lerWidget, pastasDoWidget } from "../src/widget.ts";

const LOJA: LojaPublica = {
  id: "5b6c2f0e-8d1a-4c7e-9f3b-2a1d0c9e8f7a",
  slug: "marca",
  dominios: ["marca.com.br", "www.marca.com.br"],
  controlePct: 20,
  plataforma: "shopify",
  aparencia: {},
  seletores: {},
};

const ERROS = {
  dsn: "https://0123456789abcdef0123456789abcdef@o42.ingest.us.sentry.io/7",
  amostra: 0.1,
  versao: "abc",
  ambiente: "test",
};

const INDICE =
  '<!doctype html><html><head><title>tone</title><script type="module" crossorigin src="./assets/index-ab12.js"></script></head><body></body></html>';

function buildDeMentira(): string {
  const pasta = mkdtempSync(join(tmpdir(), "widget-"));
  mkdirSync(join(pasta, "assets"));
  writeFileSync(join(pasta, "index.html"), INDICE);
  writeFileSync(join(pasta, "assets/index-ab12.js"), "console.log('tone')");
  writeFileSync(join(pasta, "assets/index-cd34.css"), "body{}");
  writeFileSync(join(pasta, "assets/notas.txt"), "fora");
  return pasta;
}

function montar(extra: { erros?: typeof ERROS; arquivos?: boolean; limite?: number } = {}) {
  return criarApp({
    log: { info: () => {}, erro: () => {} },
    versao: "teste",
    bancoResponde: async () => true,
    dados: {} as DadosRuntime,
    lojas: { publicaPorSlug: async (slug) => (slug === LOJA.slug ? LOJA : null) },
    limite: { porIp: new LimiteDeRequisicoes(1, 60_000), porLoja: new LimiteDeRequisicoes(1, 60_000) },
    origensTone: [],
    loader: { codigo: "" },
    widget: {
      arquivos: extra.arquivos === false ? null : lerWidget([buildDeMentira()]),
      urlApi: "https://api.tone.test/",
      erros: extra.erros,
      limite: new LimiteDeRequisicoes(extra.limite ?? 100, 60_000),
    },
  });
}

const config = (html: string) => {
  const m = /<meta name="tone-config" content="([^"]*)"/.exec(html);
  return m ? JSON.parse((m[1] as string).replace(/&quot;/g, '"').replace(/&amp;/g, "&")) : null;
};

describe("GET /w/", () => {
  it("serve o index revalidado, a config da página e frame-ancestors dos domínios da Loja", async () => {
    const r = await montar().request("/w/?loja=marca&visitante=v-12345678&linha=x");
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toMatch(/^text\/html/);
    expect(r.headers.get("cache-control")).toBe(CACHE_INDICE);
    expect(r.headers.get("x-frame-options")).toBeNull();
    const csp = r.headers.get("content-security-policy") ?? "";
    // Shopify: o editor de tema emoldura a vitrine no admin.
    expect(csp).toContain("frame-ancestors https://marca.com.br https://www.marca.com.br https://admin.shopify.com");
    expect(csp).toContain("connect-src https://api.tone.test;");
    expect(csp).toContain("script-src 'self'");
    const html = await r.text();
    expect(config(html)).toEqual({ api: "https://api.tone.test" });
    expect(html).toContain('src="./assets/index-ab12.js"');
  });

  it("index revalidado por ETag: 304 sem corpo quando não mudou", async () => {
    const app = montar();
    const r = await app.request("/w/?loja=marca");
    const tag = r.headers.get("etag");
    expect(tag).toBeTruthy();
    const de_novo = await app.request("/w/?loja=marca", { headers: { "If-None-Match": tag ?? "" } });
    expect(de_novo.status).toBe(304);
  });

  it("Loja desconhecida ou sem `loja`: ninguém emoldura", async () => {
    for (const url of ["/w/?loja=outra", "/w/", "/w/index.html?loja=%3Cx%3E"]) {
      const r = await montar().request(url);
      expect(r.status).toBe(200);
      expect(r.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    }
  });

  it("com Sentry do navegador, a página leva os erros e o CSP libera o envio", async () => {
    const r = await montar({ erros: ERROS }).request("/w/?loja=marca");
    expect(r.headers.get("content-security-policy")).toContain(
      "connect-src https://api.tone.test https://o42.ingest.us.sentry.io;",
    );
    expect(config(await r.text())).toEqual({ api: "https://api.tone.test", erros: ERROS });
  });

  it("`/w` vai para `/w/` mantendo a query (os assets são relativos)", async () => {
    const r = await montar().request("/w?loja=marca&linha=x");
    expect(r.status).toBe(301);
    expect(r.headers.get("location")).toBe("/w/?loja=marca&linha=x");
  });

  it("assets com hash: cache imutável e tipo certo; o resto é 404", async () => {
    const app = montar();
    const js = await app.request("/w/assets/index-ab12.js");
    expect(js.status).toBe(200);
    expect(js.headers.get("cache-control")).toBe(CACHE_ASSETS);
    expect(js.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(js.headers.get("cross-origin-resource-policy")).toBe("cross-origin");
    expect(await js.text()).toBe("console.log('tone')");
    expect((await app.request("/w/assets/index-cd34.css")).headers.get("content-type")).toBe("text/css; charset=utf-8");
    for (const url of ["/w/assets/notas.txt", "/w/assets/nada.js", "/w/assets/..%2Findex.html"]) {
      const r = await app.request(url);
      expect(r.status).toBe(404);
      expect(r.headers.get("cache-control")).toBe("no-store");
    }
  });

  it("sem o build do Widget, `/w/` responde 404", async () => {
    expect((await montar({ arquivos: false }).request("/w/?loja=marca")).status).toBe(404);
  });

  it("limite por IP no index", async () => {
    const app = montar({ limite: 1 });
    expect((await app.request("/w/?loja=marca")).status).toBe(200);
    expect((await app.request("/w/?loja=marca")).status).toBe(429);
  });

  it("o resto da API continua com X-Frame-Options", async () => {
    expect((await montar().request("/health")).headers.get("x-frame-options")).toBe("SAMEORIGIN");
  });
});

describe("cspDoWidget", () => {
  it("descarta domínio que não é host", () => {
    expect(cspDoWidget({ api: "https://a.b", dominios: ["ok.com", "mal; script-src *"] })).toContain(
      "frame-ancestors https://ok.com",
    );
    expect(cspDoWidget({ api: "https://a.b", dominios: ["mal; script-src *"] })).toContain("frame-ancestors 'none'");
  });
});

describe("pastasDoWidget", () => {
  it("usa WIDGET_DIR quando dado; senão, ao lado do main e apps/widget/dist", () => {
    expect(pastasDoWidget("/x")).toEqual(["/x"]);
    expect(pastasDoWidget(undefined, "file:///app/main.js")).toEqual(["/app/widget", "/widget/dist"]);
  });
});
