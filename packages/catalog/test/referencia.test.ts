import { describe, expect, it } from "vitest";
import { corDoTom, imagensCandidatas, urlPequena } from "../src/cor/referencia.ts";
import type { Imagem, TomPublicado } from "../src/tipos.ts";
import { fetchFalso } from "./ajuda.ts";
import { respostaDeImagem, swatchDoDisco, swatchPng } from "./ajuda-cor.ts";

const VTEX = "https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254272/7899852025902_Imagem-2_1000x1000.jpg?v=1";

const tom = (imagens: Imagem[], hexPublicado: string | null = null): TomPublicado => ({
  codigo: "110F",
  nome: "110F",
  rotulo: "110F",
  ean: null,
  imagens,
  hexPublicado,
  variantes: [],
});

const img = (url: string, rotulo = ""): Imagem => ({ url, rotulo });

describe("urlPequena", () => {
  it("pede a versão de 400 px no CDN da VTEX e da Shopify", () => {
    expect(urlPequena(VTEX)).toBe(
      "https://epocacosmeticos.vteximg.com.br/arquivos/ids/3254272-400-400/7899852025902_Imagem-2_1000x1000.jpg?v=1",
    );
    expect(urlPequena("https://x.vteximg.com.br/arquivos/ids/1-1000-1000/a.jpg")).toBe(
      "https://x.vteximg.com.br/arquivos/ids/1-400-400/a.jpg",
    );
    expect(urlPequena("//www.vizzela.com.br/cdn/shop/files/cor01.jpg?v=2")).toBe(
      "https://www.vizzela.com.br/cdn/shop/files/cor01.jpg?v=2&width=400",
    );
    expect(urlPequena("https://cdn.shopify.com/s/files/1/a.png")).toBe(
      "https://cdn.shopify.com/s/files/1/a.png?width=400",
    );
    expect(urlPequena("https://outra.loja/a.jpg")).toBe("https://outra.loja/a.jpg");
  });
});

describe("imagensCandidatas", () => {
  it("põe o que parece swatch primeiro e tira cartela, modelo e antes/depois", () => {
    const imagens = [
      img("https://l/base.jpg"),
      img("https://l/cartela-de-cores.jpg"),
      img("https://l/7899_Imagem-2_1000x1000.jpg"),
      img("https://l/foto.jpg", "Modelo usando o tom"),
      img("https://l/textura-110.jpg"),
    ];
    expect(imagensCandidatas(imagens, 10).map((i) => i.url)).toEqual([
      "https://l/7899_Imagem-2_1000x1000.jpg",
      "https://l/textura-110.jpg",
      "https://l/base.jpg",
    ]);
    expect(imagensCandidatas(imagens, 1)).toHaveLength(1);
  });

  it("não quebra com um % solto na URL", () => {
    const imagens = [img("https://l/50%off.jpg"), img("https://l/swatch%20110.jpg")];
    expect(imagensCandidatas(imagens, 10).map((i) => i.url)).toEqual([
      "https://l/swatch%20110.jpg",
      "https://l/50%off.jpg",
    ]);
  });
});

describe("corDoTom", () => {
  it("usa a cor que o catálogo publica, sem baixar imagem", async () => {
    const { buscar, chamadas } = fetchFalso(() => undefined);
    const cor = await corDoTom(tom([img(VTEX)], "#e5c8b0"), { buscar });
    expect(chamadas).toHaveLength(0);
    expect(cor).toMatchObject({ hex: "#e5c8b0", origem: "catalogo", confianca: 0.8, swatchUrl: null, soSwatch: null });
    expect(cor!.lab.l).toBeCloseTo(82.4, 0);
  });

  it("tira a cor do swatch e para na primeira imagem boa", async () => {
    const { buscar, chamadas } = fetchFalso(() => respostaDeImagem(swatchDoDisco("epoca-vult-iconic-110F.jpg")));
    const cor = await corDoTom(tom([img("https://l/frasco.jpg"), img(VTEX), img("https://l/textura.jpg")]), { buscar });
    expect(chamadas.map((c) => c.url)).toEqual([urlPequena(VTEX)]);
    expect(chamadas[0]!.init?.headers).toEqual({ accept: "image/*" });
    expect(cor).toMatchObject({ origem: "swatch", soSwatch: true, swatchUrl: VTEX });
    expect(cor!.confianca).toBeGreaterThanOrEqual(0.6);
    expect(cor!.caixa).not.toBeNull();
    expect(cor!.hex).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("sem swatch bom, fica com a imagem de maior confiança, mesmo a foto do produto", async () => {
    const frasco = swatchDoDisco("vizzela-fix-cor01-frasco.jpg");
    const { buscar, chamadas } = fetchFalso((url) =>
      url.includes("frasco")
        ? respostaDeImagem(frasco)
        : new Response("quebrada", { headers: { "content-type": "image/jpeg" } }),
    );
    const cor = await corDoTom(tom([img("https://l/swatch.jpg"), img("https://l/frasco.jpg")]), { buscar });
    expect(chamadas).toHaveLength(2);
    expect(cor).toMatchObject({ origem: "swatch", swatchUrl: "https://l/frasco.jpg" });
    expect(cor!.confianca).toBeLessThan(0.6);
  });

  it("devolve nulo quando nenhuma imagem baixa ou mostra base, e respeita o máximo de imagens", async () => {
    const azul = await swatchPng({ l: 40, a: 10, b: -50 });
    const { buscar, chamadas } = fetchFalso((url) => (url.includes("azul") ? respostaDeImagem(azul) : undefined));
    const imagens = [img("https://l/azul.jpg"), img("https://l/a.jpg"), img("https://l/b.jpg"), img("https://l/c.jpg")];
    expect(await corDoTom(tom(imagens), { buscar, maxImagens: 3 })).toBeNull();
    expect(chamadas).toHaveLength(3);
    expect(await corDoTom(tom([]), { buscar })).toBeNull();
  });

  it("um erro de rede numa imagem não derruba o Tom", async () => {
    const { buscar } = fetchFalso((url) => {
      if (url.includes("cai")) throw new Error("rede");
      return respostaDeImagem(swatchDoDisco("epoca-vult-iconic-330Q.jpg"));
    });
    const cor = await corDoTom(tom([img("https://l/cai.jpg"), img("https://l/swatch.jpg")]), { buscar });
    expect(cor?.lab.l).toBeLessThan(40);
  });
});
