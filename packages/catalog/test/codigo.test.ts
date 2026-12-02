import { describe, expect, it } from "vitest";
import { leitorDaMarca, leitorGenerico, normalizarCodigos } from "../src/codigo.ts";

const ler = (marca: string, codigo: string) => leitorDaMarca(marca)(codigo);

describe("leitores de código por marca", () => {
  it("Vult: número e F frio, N neutro, Q quente; 'V180' só com profundidade", () => {
    expect(ler("Vult", "110F")).toEqual({ chave: 110, subtom: "frio" });
    expect(ler("Vult", "225N")).toEqual({ chave: 225, subtom: "neutro" });
    expect(ler("Vult", "270Q")).toEqual({ chave: 270, subtom: "quente" });
    expect(ler("Vult", "V180")).toEqual({ chave: 180, subtom: null });
  });

  it("Mari Maria: MM + número + N, R (frio), A e V (quente); O fica sem Subtom", () => {
    expect(ler("Mari Maria Makeup", "MM01N")).toEqual({ chave: 1, subtom: "neutro" });
    expect(ler("Mari Maria Makeup", "MM02R")).toEqual({ chave: 2, subtom: "frio" });
    expect(ler("Mari Maria Makeup", "MM04A")).toEqual({ chave: 4, subtom: "quente" });
    expect(ler("Mari Maria Makeup", "MM10V")).toEqual({ chave: 10, subtom: "quente" });
    expect(ler("Mari Maria Makeup", "MM07O")).toEqual({ chave: 7, subtom: null });
  });

  it("Bruna Tavares: a letra é faixa de profundidade e manda antes do número", () => {
    const l10 = ler("Bruna Tavares", "L10").chave ?? 0;
    const f60 = ler("Bruna Tavares", "F60").chave ?? 0;
    const m10 = ler("Bruna Tavares", "M10").chave ?? 0;
    expect(f60).toBeLessThan(l10);
    expect(l10).toBeLessThan(m10);
    expect(ler("Bruna Tavares", "F30").subtom).toBeNull();
  });

  it("marcas que só dizem profundidade: Dailus, Eudora, Boca Rosa, Océane, Vizzela", () => {
    expect(ler("Dailus", "D1-Claro")).toEqual({ chave: 1, subtom: null });
    expect(ler("Eudora", "05")).toEqual({ chave: 5, subtom: null });
    expect(ler("Boca Rosa Beauty", "01 - Magnólia")).toEqual({ chave: 1, subtom: null });
    expect(ler("Océane", "210L")).toEqual({ chave: 210, subtom: null });
    expect(ler("Vizzela", "Cor 12")).toEqual({ chave: 12, subtom: null });
  });

  it("acha a marca também pelo nome da Linha, e cai no genérico sem marca conhecida", () => {
    expect(leitorDaMarca(null, "Base Líquida Vult Iconic Matte")("110F")).toEqual({ chave: 110, subtom: "frio" });
    expect(leitorDaMarca("Marca Nova")).toBe(leitorGenerico);
  });
});

describe("leitorGenerico", () => {
  it("lê o primeiro número e a letra colada nele", () => {
    expect(leitorGenerico("130N")).toEqual({ chave: 130, subtom: "neutro" });
    expect(leitorGenerico("Cor 07")).toEqual({ chave: 7, subtom: null });
    expect(leitorGenerico("2,5W")).toEqual({ chave: 2.5, subtom: "quente" });
    expect(leitorGenerico("130 Natural")).toEqual({ chave: 130, subtom: null });
    // F é "frio" na Vult e faixa "Fair" em outras marcas: sem marca conhecida, não diz Subtom.
    expect(leitorGenerico("120F")).toEqual({ chave: 120, subtom: null });
    expect(leitorGenerico("Bege Claro")).toEqual({ chave: null, subtom: null });
  });
});

describe("normalizarCodigos", () => {
  it("dá a Profundidade 0–1 pela posição da chave na Linha; mesma chave, mesma Profundidade", () => {
    const codigos = ["MM04A", "MM01N", "MM04N", "MM10V", "sem código"];
    const tons = normalizarCodigos(
      codigos.map((codigo) => ({ codigo })),
      leitorDaMarca("Mari Maria"),
    );
    expect(tons.map((t) => [t.codigo, t.profundidade, t.subtom])).toEqual([
      ["MM04A", 0.5, "quente"],
      ["MM01N", 0, "neutro"],
      ["MM04N", 0.5, "neutro"],
      ["MM10V", 1, "quente"],
      ["sem código", null, null],
    ]);
  });

  it("Linha de um Tom só fica com Profundidade 0, e o resto do Tom vem junto", () => {
    expect(normalizarCodigos([{ codigo: "Cor 01", nome: "Bege" }], leitorGenerico)[0]?.nome).toBe("Bege");
    expect(normalizarCodigos([{ codigo: "Cor 01", nome: "Bege" }], leitorGenerico)[0]?.profundidade).toBe(0);
  });
});
