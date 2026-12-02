import { describe, expect, it } from "vitest";
import { vtexBusca } from "../src/fontes/vtex.ts";
import { montarLinhas } from "../src/linhas.ts";
import { fetchFalso, fixtureJson, json } from "./ajuda.ts";

const EPOCA = "https://www.epocacosmeticos.com.br";
const produtos = fixtureJson("vtex-epoca-vult.json") as unknown[];

describe("vtexBusca", () => {
  it("lê a Vult Iconic Matte da Época com 20 Tons, EAN e código pela variação 'cor sku'", async () => {
    const { buscar, chamadas } = fetchFalso(() => json(produtos));
    const { produtos: lidos } = await vtexBusca(EPOCA, { buscar, busca: "base vult" }).ler();
    const url = new URL(chamadas[0]!.url);
    expect(url.pathname).toBe("/api/catalog_system/pub/products/search");
    expect(url.searchParams.get("ft")).toBe("base vult");
    expect(url.searchParams.get("_from")).toBe("0");
    expect(url.searchParams.get("_to")).toBe("49");

    const { linhas } = montarLinhas(lidos, "vtex");
    expect(linhas.map((l) => l.nome)).toEqual(["Base Líquida Vult Iconic Matte"]);
    const iconic = linhas[0]!;
    expect(iconic.tons).toHaveLength(20);
    expect(iconic.tons.every((t) => t.ean !== null)).toBe(true);
    expect(iconic.tons[0]).toMatchObject({ codigo: "225N", ean: "7899852025629" });
    expect(iconic.url).toBe(`${EPOCA}/base-liquida-vult-iconic-matte/p`);
    expect(iconic.tons[0]!.variantes[0]!.url).toBe(`${EPOCA}/base-liquida-vult-iconic-matte/p?skuId=280123`);
    expect(iconic.tons[0]!.variantes[0]!.sku).toBe("060.011162-8067");
    expect(iconic.tons[0]!.imagens.length).toBeGreaterThan(1);
  });

  it("lê um produto pelo linkText", async () => {
    const { buscar, chamadas } = fetchFalso(() => json(produtos.slice(0, 1)));
    const { produtos: lidos } = await vtexBusca(EPOCA, { buscar, produto: "base-liquida-vult-iconic-matte" }).ler();
    expect(chamadas[0]!.url).toBe(`${EPOCA}/api/catalog_system/pub/products/search/base-liquida-vult-iconic-matte/p`);
    expect(lidos).toHaveLength(1);
  });

  it("pagina de 50 em 50 enquanto a página vem cheia, aceitando 206", async () => {
    const um = produtos[0];
    const { buscar, chamadas } = fetchFalso((url) => {
      const de = Number(new URL(url).searchParams.get("_from"));
      return de === 0 ? json(Array(50).fill(um), 206) : json(Array(3).fill(um));
    });
    const { produtos: lidos } = await vtexBusca(EPOCA, { buscar, categoria: "/1/4/" }).ler();
    expect(lidos).toHaveLength(53);
    expect(chamadas.map((c) => new URL(c.url).searchParams.get("_from"))).toEqual(["0", "50"]);
    expect(new URL(chamadas[0]!.url).searchParams.get("fq")).toBe("C:/1/4/");
  });

  it("para no teto de produtos", async () => {
    const { buscar, chamadas } = fetchFalso(() => json(Array(50).fill(produtos[0])));
    const { avisos } = await vtexBusca(EPOCA, { buscar, maxProdutos: 100 }).ler();
    expect(chamadas).toHaveLength(2);
    expect(avisos[0]).toMatch(/parou em 100 produtos/);
  });

  it("monta uma Linha de um produto por Tom com o código tirado do título", async () => {
    const { buscar } = fetchFalso(() => json(produtos));
    const { produtos: lidos } = await vtexBusca(EPOCA, { buscar, busca: "mega base" }).ler();
    const { linhas, ignorados } = montarLinhas(lidos, "vtex", {
      titulo: "Mega Base Matte|Iconic",
      tonsPorProduto: true,
      codigo: "Mega Base Matte - (V\\d+)$",
    });
    expect(linhas[0]!.nome).toBe("Base Vult Mega Base Matte - V180");
    expect(linhas[0]!.tons.map((t) => t.codigo)).toEqual(["V180"]);
    expect(ignorados).toEqual(["Base Líquida Vult Iconic Matte"]);
  });

  it("recusa resposta que não é lista de produtos", async () => {
    const { buscar } = fetchFalso(() => json({ erro: "x" }));
    await expect(vtexBusca(EPOCA, { buscar }).ler()).rejects.toThrow(/lista de produtos/);
  });
});
