import { describe, expect, it } from "vitest";
import { lerArgumentos, resumo } from "../src/cli.ts";
import { escolherFonte, importar } from "../src/importar.ts";
import { fetchFalso, fixture, fixtureJson, json } from "./ajuda.ts";

const semRede = fetchFalso(() => undefined).buscar;

describe("escolherFonte", () => {
  it("reconhece produto Shopify, produto VTEX e feed XML pela URL, sem perguntar à loja", async () => {
    const casos: [string, string][] = [
      ["https://www.marimariamakeup.com/products/base-cover-up", "shopify"],
      ["https://www.marimariamakeup.com/collections/base/products/base-cover-up", "shopify"],
      ["https://www.epocacosmeticos.com.br/base-liquida-vult-iconic-matte/p", "vtex"],
      ["https://loja.exemplo/feeds/google.xml", "feed"],
    ];
    for (const [url, plataforma] of casos) {
      const { buscar, chamadas } = fetchFalso(() => undefined);
      expect((await escolherFonte({ url }, buscar)).plataforma).toBe(plataforma);
      expect(chamadas).toHaveLength(0);
    }
  });

  it("pergunta ao /products.json quando a URL é só a loja", async () => {
    const shopify = fetchFalso(() => json({ products: [] }));
    expect((await escolherFonte({ url: "https://www.vizzela.com.br" }, shopify.buscar)).plataforma).toBe("shopify");
    expect(shopify.chamadas[0]!.url).toBe("https://www.vizzela.com.br/products.json?limit=1");
    expect((await escolherFonte({ url: "https://www.epocacosmeticos.com.br" }, semRede)).plataforma).toBe("vtex");
  });

  it("não conclui nada de uma recusa do /products.json", async () => {
    const recusa = fetchFalso(() => new Response("", { status: 429 }));
    await expect(escolherFonte({ url: "https://www.bocarosa.com.br" }, recusa.buscar)).rejects.toMatchObject({
      status: 429,
    });
  });

  it("vai para VTEX com busca ou categoria e para a Admin API com token", async () => {
    expect((await escolherFonte({ url: "https://www.epoca.com.br", busca: "base" }, semRede)).plataforma).toBe("vtex");
    const admin = await escolherFonte({ url: "https://loja.myshopify.com", token: "t" }, semRede);
    expect(admin.plataforma).toBe("shopify");
  });
});

describe("importar", () => {
  it("devolve as Linhas com a fonte, a plataforma e a hora da leitura", async () => {
    const { buscar } = fetchFalso(() => json(fixtureJson("shopify-marimaria-cover-up.json")));
    const importacao = await importar({
      url: "https://www.marimariamakeup.com/products/base-cover-up",
      buscar,
      agora: () => new Date("2026-12-02T12:00:00Z"),
    });
    expect(importacao).toMatchObject({ plataforma: "shopify", produtosLidos: 1, lidoEm: "2026-12-02T12:00:00.000Z" });
    expect(importacao.linhas[0]!.tons).toHaveLength(41);
    expect(resumo(importacao)).toContain("Base Cover Up: 41 Tons (41 com imagem, 0 com EAN, ");
  });

  it("lê o feed de ponta a ponta", async () => {
    const { buscar } = fetchFalso(() => new Response(fixture("feed-google.xml")));
    const importacao = await importar({ url: "https://loja.exemplo/feed.xml", buscar });
    expect(importacao.linhas.map((l) => [l.nome, l.tons.length])).toEqual([["Base Líquida Exemplo", 3]]);
  });
});

describe("lerArgumentos", () => {
  it("lê URL e opções, aceita o -- do pnpm e pega o token do ambiente", () => {
    const pedido = lerArgumentos(
      ["--", "www.epocacosmeticos.com.br", "--busca", "base vult", "--linha", "Iconic", "--saida", "x.json"],
      { SHOPIFY_ADMIN_TOKEN: "env" },
    );
    expect(pedido).toMatchObject({
      url: "https://www.epocacosmeticos.com.br",
      busca: "base vult",
      titulo: "Iconic",
      saida: "x.json",
      token: "env",
    });
  });

  it("recusa falta de URL, plataforma desconhecida e --codigo sem --por-produto", () => {
    expect(() => lerArgumentos([])).toThrow(/URL/);
    expect(() => lerArgumentos(["https://a", "--plataforma", "woo"])).toThrow(/plataforma/);
    expect(() => lerArgumentos(["https://a", "--codigo", "(D\\d+)"])).toThrow(/por-produto/);
  });
});
