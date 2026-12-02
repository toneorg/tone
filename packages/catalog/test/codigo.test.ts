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

  it("MAC: NC → quente, NW → frio, N → neutro, C sem Subtom; N e C de um dígito sem Profundidade", () => {
    expect(ler("MAC", "NC15")).toEqual({ chave: 15, subtom: "quente" });
    expect(ler("MAC", "NW45")).toEqual({ chave: 45, subtom: "frio" });
    expect(ler("MAC", "NC45.5")).toEqual({ chave: 45.5, subtom: "quente" });
    expect(ler("MAC", "N4.5")).toEqual({ chave: null, subtom: "neutro" });
    expect(ler("MAC", "C40")).toEqual({ chave: 40, subtom: null });
    expect(ler("MAC", "NC5")).toEqual({ chave: 5, subtom: "quente" });
  });

  it("Dior: número e a palavra do Subtom", () => {
    expect(ler("Dior", "2 Cool Rosy")).toEqual({ chave: 2, subtom: "frio" });
    expect(ler("Dior", "1.5 Neutral")).toEqual({ chave: 1.5, subtom: "neutro" });
    expect(ler("Dior", "3 Warm Peach")).toEqual({ chave: 3, subtom: "quente" });
    expect(ler("Dior", "4 Warm Olive")).toEqual({ chave: 4, subtom: "oliva" });
  });

  it("Tirtir: dois dígitos e C, N ou W, mesmo com a letra repetida", () => {
    expect(ler("Tirtir", "17C Porcelain")).toEqual({ chave: 17, subtom: "frio" });
    expect(ler("Tirtir", "24Ww Soft Beige")).toEqual({ chave: 24, subtom: "quente" });
  });

  it("Fran: faixa C, M, E e depois o número", () => {
    const c4 = ler("Fran by Franciny Ehlke", "C-04").chave ?? 0;
    const m1 = ler("Fran by Franciny Ehlke", "M-01").chave ?? 0;
    const e1 = ler("Fran by Franciny Ehlke", "E-01").chave ?? 0;
    expect(c4).toBeLessThan(m1);
    expect(m1).toBeLessThan(e1);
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
    // O número vai inteiro: "24Ww" não vira 2.
    expect(leitorGenerico("24Ww")).toEqual({ chave: null, subtom: null });
    // Pontuação depois do número não é casa decimal.
    expect(leitorGenerico("Cor 01, Bege")).toEqual({ chave: 1, subtom: null });
    expect(leitorGenerico("120. Bege")).toEqual({ chave: 120, subtom: null });
    expect(leitorGenerico("Cor 12.")).toEqual({ chave: 12, subtom: null });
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
