import { describe, expect, it } from "vitest";
import { shopifyPublica } from "../src/fontes/shopify.ts";
import { shopifyAdmin } from "../src/fontes/shopify-admin.ts";
import { montarLinhas } from "../src/linhas.ts";
import { fetchFalso, fixtureJson, json } from "./ajuda.ts";

const produtosDe = (nome: string) => (fixtureJson(nome) as { products: unknown[] }).products;

describe("shopifyPublica", () => {
  it("lê a Base FIX da Vizzela com 18 Tons e deixa corretivo e primer de fora", async () => {
    const { buscar, chamadas } = fetchFalso((url) =>
      url.includes("/products.json") ? json({ products: produtosDe("shopify-vizzela-products.json") }) : undefined,
    );
    const { produtos } = await shopifyPublica("https://www.vizzela.com.br/", { buscar }).ler();
    expect(chamadas.map((c) => c.url)).toEqual(["https://www.vizzela.com.br/products.json?limit=250&page=1"]);

    const { linhas } = montarLinhas(produtos, "shopify");
    expect(linhas.map((l) => l.nome)).toEqual(["Base Líquida FIX - Vizzela"]);
    const fix = linhas[0]!;
    expect(fix.tons).toHaveLength(18);
    expect(fix.marca).toBe("Vizzela");
    expect(fix.tons.map((t) => t.codigo).slice(0, 3)).toEqual(["Cor 01", "Cor 02", "Cor 03"]);
    const cor01 = fix.tons[0]!;
    expect(cor01.variantes[0]).toMatchObject({ sku: "1046", precoCentavos: 7990, ean: null });
    expect(cor01.variantes[0]!.url).toBe(
      "https://www.vizzela.com.br/products/base-liquida-fix-vizzela?variant=46307230843133",
    );
  });

  it("dá a cada variante a imagem ligada a ela e a galeria que a segue até a próxima", async () => {
    const { buscar } = fetchFalso(() => json({ products: produtosDe("shopify-vizzela-products.json") }));
    const { produtos } = await shopifyPublica("https://www.vizzela.com.br", { buscar }).ler();
    const fix = montarLinhas(produtos, "shopify").linhas[0]!;
    const urls = fix.tons[0]!.imagens.map((i) => i.url.replace(/^.*\/files\//, "").replace(/\?.*$/, ""));
    expect(urls[0]).toBe("1046-1.jpg");
    expect(urls.every((u) => u.startsWith("1046-"))).toBe(true);
    expect(urls.length).toBeGreaterThan(1);
    expect(fix.tons[0]!.imagens[0]!.rotulo).toBe("Cor 01");
  });

  it("lê um produto só pelo handle: Cover Up da Mari Maria com 41 Tons", async () => {
    const { buscar, chamadas } = fetchFalso(() => json(fixtureJson("shopify-marimaria-cover-up.json")));
    const { produtos } = await shopifyPublica("https://www.marimariamakeup.com", {
      buscar,
      handle: "base-cover-up",
    }).ler();
    expect(chamadas[0]!.url).toBe("https://www.marimariamakeup.com/products/base-cover-up.json");
    const { linhas } = montarLinhas(produtos, "shopify");
    expect(linhas[0]!.tons).toHaveLength(41);
    expect(linhas[0]!.tons.map((t) => t.codigo).slice(0, 4)).toEqual(["MM01N", "MM02R", "MM03N", "MM04A"]);
    expect(linhas[0]!.tons.every((t) => t.imagens.length > 0)).toBe(true);
  });

  it("separa código e nome dos Tons da Boca Rosa e ignora o esmalte", async () => {
    const { buscar } = fetchFalso(() => json({ products: produtosDe("shopify-bocarosa-products.json") }));
    const { produtos } = await shopifyPublica("https://www.bocarosa.com.br", { buscar }).ler();
    const { linhas } = montarLinhas(produtos, "shopify");
    expect(linhas.map((l) => l.nome)).toEqual(["Base Líquida"]);
    expect(linhas[0]!.tons).toHaveLength(50);
    expect(linhas[0]!.tons[0]).toMatchObject({ codigo: "01", nome: "Magnólia", rotulo: "01 - Magnólia" });
  });

  it("pagina até uma página vir incompleta", async () => {
    const todos = [...produtosDe("shopify-vizzela-products.json"), ...produtosDe("shopify-bocarosa-products.json")];
    const { buscar, chamadas } = fetchFalso((url) => {
      const pagina = Number(new URL(url).searchParams.get("page"));
      return json({ products: todos.slice((pagina - 1) * 2, pagina * 2) });
    });
    const { produtos } = await shopifyPublica("https://loja.exemplo", { buscar, porPagina: 2 }).ler();
    expect(produtos).toHaveLength(5);
    expect(chamadas).toHaveLength(3);
  });

  it("avisa quando para no limite de páginas", async () => {
    const um = produtosDe("shopify-vizzela-products.json")[0];
    const { buscar } = fetchFalso(() => json({ products: [um, um] }));
    const { produtos, avisos } = await shopifyPublica("https://loja.exemplo", {
      buscar,
      porPagina: 2,
      maxPaginas: 2,
    }).ler();
    expect(produtos).toHaveLength(4);
    expect(avisos).toEqual(["parou no limite de 2 páginas de 2 produtos"]);
  });

  it("explica quando a loja recusa", async () => {
    const { buscar } = fetchFalso(() => new Response("", { status: 403 }));
    await expect(shopifyPublica("https://loja.exemplo", { buscar }).ler()).rejects.toMatchObject({
      name: "ErroDeCatalogo",
      status: 403,
    });
  });
});

describe("shopifyAdmin", () => {
  it("lê pela GraphQL com token, segue o cursor e traz o EAN do código de barras", async () => {
    const paginas = [fixtureJson("shopify-admin-pagina-1.json"), fixtureJson("shopify-admin-pagina-2.json")];
    const { buscar, chamadas } = fetchFalso(() => json(paginas.shift()));
    const { produtos } = await shopifyAdmin({ loja: "vizzela.myshopify.com", token: "shpat_teste", buscar }).ler();

    expect(chamadas).toHaveLength(2);
    expect(chamadas[0]!.url).toBe("https://vizzela.myshopify.com/admin/api/2025-10/graphql.json");
    expect(chamadas[0]!.init?.method).toBe("POST");
    expect(new Headers(chamadas[0]!.init?.headers).get("x-shopify-access-token")).toBe("shpat_teste");
    expect(JSON.parse(String(chamadas[1]!.init?.body)).variables.depois).toBe("cursor-1");

    expect(produtos).toHaveLength(2);
    const [cor01, cor02] = produtos[0]!.variantes;
    expect(cor01).toMatchObject({ rotuloTom: "Cor 01", ean: "7898590191046", sku: "1046", disponivel: true });
    expect(cor02).toMatchObject({ ean: null, disponivel: false, imagens: [] });
    expect(produtos[1]!.url).toBe("https://vizzela.myshopify.com/products/primer-grip-fix-vizzela");
    expect(produtos[1]!.variantes[0]!.imagens).toHaveLength(1);
  });

  it("espera e pede de novo quando a Admin API responde THROTTLED", async () => {
    const throttled = {
      errors: [{ message: "Throttled", extensions: { code: "THROTTLED" } }],
      extensions: { cost: { requestedQueryCost: 560, throttleStatus: { currentlyAvailable: 60, restoreRate: 50 } } },
    };
    const respostas = [throttled, fixtureJson("shopify-admin-pagina-2.json")];
    const { buscar, chamadas } = fetchFalso(() => json(respostas.shift()));
    const esperas: number[] = [];
    const dormir = async (ms: number) => {
      esperas.push(ms);
    };
    const { produtos } = await shopifyAdmin({ loja: "x.myshopify.com", token: "t", buscar, dormir }).ler();
    expect(chamadas).toHaveLength(2);
    expect(esperas).toEqual([10_000]);
    expect(produtos).toHaveLength(1);
  });

  it("avisa quando um produto tem mais variantes do que a consulta traz", async () => {
    const pagina = fixtureJson("shopify-admin-pagina-2.json") as any;
    pagina.data.products.nodes[0].variants.pageInfo = { hasNextPage: true };
    const { buscar } = fetchFalso(() => json(pagina));
    const { avisos } = await shopifyAdmin({ loja: "x.myshopify.com", token: "t", buscar }).ler();
    expect(avisos).toEqual(["Primer Grip Fix - Vizzela: mais de 100 variantes, só as 100 primeiras foram lidas"]);
  });

  it("transforma erros da GraphQL em ErroDeCatalogo", async () => {
    const { buscar } = fetchFalso(() => json({ errors: [{ message: "Access denied" }] }));
    await expect(shopifyAdmin({ loja: "x.myshopify.com", token: "t", buscar }).ler()).rejects.toThrow(/Access denied/);
  });
});
