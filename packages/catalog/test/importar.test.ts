import { describe, expect, it } from "vitest";
import { lerArgumentos, resumo } from "../src/cli.ts";
import { prepararImportacao } from "../src/curadoria.ts";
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
    for (const status of [401, 429, 503]) {
      const recusa = fetchFalso(() => new Response("", { status }));
      await expect(escolherFonte({ url: "https://www.bocarosa.com.br" }, recusa.buscar)).rejects.toMatchObject({
        status,
      });
    }
  });

  it("vai para VTEX com busca ou categoria, e a plataforma informada vence", async () => {
    expect((await escolherFonte({ url: "https://www.epoca.com.br", busca: "base" }, semRede)).plataforma).toBe("vtex");
    const forcada = await escolherFonte({ url: "https://loja.exemplo", plataforma: "shopify", busca: "x" }, semRede);
    expect(forcada.plataforma).toBe("shopify");
  });

  it("só manda o token para o domínio .myshopify.com", async () => {
    const admin = fetchFalso(() => json(fixtureJson("shopify-admin-pagina-2.json")));
    await (await escolherFonte({ url: "https://loja.myshopify.com", token: "t" }, admin.buscar)).ler();
    expect(admin.chamadas[0]!.url).toBe("https://loja.myshopify.com/admin/api/2025-10/graphql.json");

    const vtex = fetchFalso(() => json([]));
    const url = "https://www.epocacosmeticos.com.br/base-liquida-vult-iconic-matte/p";
    await (await escolherFonte({ url, token: "segredo" }, vtex.buscar)).ler();
    expect(vtex.chamadas.some((c) => new Headers(c.init?.headers).has("x-shopify-access-token"))).toBe(false);
    expect(vtex.chamadas[0]!.url).toContain("/api/catalog_system/pub/products/search/");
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

  it("com --cor, prepara cada Linha para a Curadoria de cor e conta cor e suspeitos no resumo", async () => {
    const { buscar } = fetchFalso(() => new Response(fixture("feed-google.xml")));
    const importacao = await importar({ url: "https://loja.exemplo/feed.xml", buscar });
    // As imagens não respondem (404): os Tons ficam sem cor e suspeitos.
    const { buscar: semImagens } = fetchFalso(() => undefined);
    const preparada = await prepararImportacao(importacao, { cor: { buscar: semImagens } });
    expect(preparada.linhas[0]!.tons.every((t) => t.suspeitas.includes("sem_cor"))).toBe(true);
    expect(resumo(preparada)).toContain("Base Líquida Exemplo: 3 Tons (");
    expect(resumo(preparada)).toContain(", 0 com cor, 3 suspeitos)");
    expect(resumo(importacao)).not.toContain("com cor");
    expect(resumo(await prepararImportacao(importacao))).not.toContain("com cor");
  });

  it("lê o feed de ponta a ponta", async () => {
    const { buscar } = fetchFalso(() => new Response(fixture("feed-google.xml")));
    const importacao = await importar({ url: "https://loja.exemplo/feed.xml", buscar });
    expect(importacao.linhas.map((l) => [l.nome, l.tons.length])).toEqual([["Base Líquida Exemplo", 3]]);
  });
});

describe("lerArgumentos", () => {
  it("lê URL e opções e aceita o -- do pnpm", () => {
    const pedido = lerArgumentos(
      ["--", "www.epocacosmeticos.com.br", "--busca", "base vult", "--linha", "Iconic", "--saida", "x.json", "--cor"],
      {},
    );
    expect(pedido).toMatchObject({
      url: "https://www.epocacosmeticos.com.br",
      busca: "base vult",
      titulo: "Iconic",
      saida: "x.json",
      cor: true,
    });
  });

  it("recusa falta de URL, plataforma desconhecida, --codigo sem --por-produto e --por-produto sem --linha", () => {
    expect(() => lerArgumentos([])).toThrow(/URL/);
    expect(() => lerArgumentos(["https://a", "--plataforma", "woo"])).toThrow(/plataforma/);
    expect(() => lerArgumentos(["https://a", "--codigo", "(D\\d+)"])).toThrow(/por-produto/);
    expect(() => lerArgumentos(["https://a", "--por-produto"])).toThrow(/--linha/);
  });

  it("recusa expressão inválida antes de baixar o catálogo", () => {
    expect(() => lerArgumentos(["https://a", "--linha", "Base ("])).toThrow(/--linha: expressão inválida/);
  });

  it("só pega o token do ambiente para uma URL .myshopify.com", () => {
    const env = { SHOPIFY_ADMIN_TOKEN: "env" };
    expect(lerArgumentos(["https://loja.myshopify.com"], env).token).toBe("env");
    expect(lerArgumentos(["https://www.epocacosmeticos.com.br"], env).token).toBeUndefined();
  });
});
