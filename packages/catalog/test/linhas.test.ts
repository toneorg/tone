import { describe, expect, it } from "vitest";
import { montarLinhas, pareceBase, separarRotulo } from "../src/linhas.ts";
import { comecoComum } from "../src/texto.ts";
import type { ProdutoBruto, VarianteBruta } from "../src/tipos.ts";

const variante = (rotuloTom: string, extra: Partial<VarianteBruta> = {}): VarianteBruta => ({
  externoId: rotuloTom,
  rotuloTom,
  sku: null,
  ean: null,
  disponivel: true,
  precoCentavos: 1000,
  url: `https://loja/${rotuloTom}`,
  imagens: [],
  hexPublicado: null,
  ...extra,
});

const produto = (titulo: string, rotulos: string[], tipo = ""): ProdutoBruto => ({
  externoId: titulo,
  titulo,
  handle: titulo,
  url: `https://loja/${titulo}`,
  marca: "Marca",
  tipo,
  variantes: rotulos.map((r) => variante(r)),
});

describe("pareceBase", () => {
  it("aceita base, BB cream e skin tint com mais de um Tom; recusa pincel, kit e um Tom só", () => {
    expect(pareceBase(produto("Base Líquida Matte", ["1", "2"]))).toBe(true);
    expect(pareceBase(produto("Hidra Glow", ["1", "2"], "Base"))).toBe(true);
    expect(pareceBase(produto("BB Cream FPS 30", ["1", "2"]))).toBe(true);
    expect(pareceBase(produto("Pincel para Base", ["P", "G"]))).toBe(false);
    expect(pareceBase(produto("Kit Base + Pó", ["1", "2"]))).toBe(false);
    expect(pareceBase(produto("Base Líquida V180", ["V180"]))).toBe(false);
  });
});

describe("separarRotulo", () => {
  it("separa código e nome pelo primeiro traço", () => {
    expect(separarRotulo("01 - Magnólia")).toEqual({ codigo: "01", nome: "Magnólia" });
    expect(separarRotulo("D1-Claro")).toEqual({ codigo: "D1", nome: "Claro" });
    expect(separarRotulo("MM01N")).toEqual({ codigo: "MM01N", nome: "MM01N" });
    expect(separarRotulo("Cor 01")).toEqual({ codigo: "Cor 01", nome: "Cor 01" });
    expect(separarRotulo("Cor 01 - Bege")).toEqual({ codigo: "Cor 01", nome: "Bege" });
    expect(separarRotulo("C-01")).toEqual({ codigo: "C-01", nome: "C-01" });
    expect(separarRotulo("1- Magnólia")).toEqual({ codigo: "1", nome: "Magnólia" });
  });
});

describe("montarLinhas", () => {
  it("junta variantes do mesmo Tom (tamanhos) num Tom só e guarda o primeiro EAN", () => {
    const p = produto("Base X", []);
    p.variantes = [
      variante("Cor 01", { externoId: "a" }),
      variante("cor 01", { externoId: "b", ean: "7890000000017" }),
      variante("Cor 02", { externoId: "c" }),
    ];
    const [linha] = montarLinhas([p], "shopify").linhas;
    expect(linha!.tons.map((t) => [t.codigo, t.variantes.length, t.ean])).toEqual([
      ["Cor 01", 2, "7890000000017"],
      ["Cor 02", 1, null],
    ]);
  });

  it("com um produto por Tom, usa o começo comum dos títulos como nome da Linha", () => {
    const produtos = ["Base Dailus Cover Fix D1", "Base Dailus Cover Fix D10", "Pincel Dailus"].map((t) =>
      produto(t, [t]),
    );
    const { linhas, ignorados } = montarLinhas(produtos, "shopify", {
      titulo: "Dailus",
      tonsPorProduto: true,
      codigo: "Cover Fix (D\\d+)",
    });
    expect(linhas[0]!.nome).toBe("Base Dailus Cover Fix");
    expect(linhas[0]!.tons.map((t) => t.codigo)).toEqual(["D1", "D10"]);
    expect(ignorados).toEqual(["Pincel Dailus"]);
  });
});

describe("comecoComum", () => {
  it("corta numa fronteira de palavra", () => {
    expect(comecoComum(["Base D1", "Base D10"])).toBe("Base");
    expect(comecoComum(["Base Matte - V180", "Base Matte - V200"])).toBe("Base Matte");
    expect(comecoComum(["Base X", "Base X Cor 2"])).toBe("Base X");
    expect(comecoComum(["Só um"])).toBe("Só um");
  });
});
