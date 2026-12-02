import { describe, expect, it } from "vitest";
import { feedGoogle, produtosDoFeed } from "../src/fontes/feed-google.ts";
import { montarLinhas } from "../src/linhas.ts";
import { fetchFalso, fixture } from "./ajuda.ts";

describe("feed Google", () => {
  it("agrupa os itens por item_group_id e lê cor, GTIN, preço, imagens e disponibilidade", () => {
    const produtos = produtosDoFeed(fixture("feed-google.xml"));
    expect(produtos.map((p) => p.titulo)).toEqual(["Base Líquida Exemplo", "Pincel para Base Exemplo"]);
    const base = produtos[0]!;
    expect(base.marca).toBe("Exemplo");
    expect(base.url).toBe("https://loja.exemplo.com.br/base-liquida");
    expect(base.variantes.map((v) => v.rotuloTom)).toEqual(["01 Claro", "02 Médio", "03 Escuro"]);
    expect(base.variantes[0]).toMatchObject({
      ean: "7890000000017",
      sku: "EX-BL-01",
      precoCentavos: 8990,
      disponivel: true,
    });
    expect(base.variantes[0]!.imagens.map((i) => i.url)).toEqual([
      "https://loja.exemplo.com.br/img/bl-01.jpg",
      "https://loja.exemplo.com.br/img/bl-01-textura.jpg",
    ]);
    expect(base.variantes[1]).toMatchObject({ precoCentavos: 7990, disponivel: false, sku: "BL-02" });
    expect(base.variantes[2]).toMatchObject({ disponivel: true, ean: null });

    const { linhas } = montarLinhas(produtos, "feed");
    expect(linhas).toHaveLength(1);
    expect(linhas[0]!.tons).toHaveLength(3);
  });

  it("lê Atom, com o link no atributo href e o Tom tirado do fim do título", () => {
    const [skin] = produtosDoFeed(fixture("feed-google-atom.xml"));
    expect(skin!.titulo).toBe("Skin Tint Exemplo");
    expect(skin!.variantes.map((v) => v.rotuloTom)).toEqual(["10", "20"]);
    expect(skin!.variantes[0]!.url).toBe("https://loja.exemplo.com.br/skin-tint?cor=10");
  });

  it("baixa o feed pela URL", async () => {
    const { buscar, chamadas } = fetchFalso(() => new Response(fixture("feed-google.xml")));
    const { produtos } = await feedGoogle("https://loja.exemplo.com.br/feed.xml", { buscar }).ler();
    expect(chamadas[0]!.url).toBe("https://loja.exemplo.com.br/feed.xml");
    expect(produtos).toHaveLength(2);
  });

  it("recusa XML que não é feed", () => {
    expect(() => produtosDoFeed("<html><body/></html>")).toThrow(/RSS nem Atom/);
  });
});
