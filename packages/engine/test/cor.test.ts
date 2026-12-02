import { describe, expect, it } from "vitest";
import {
  corNaPele,
  croma,
  deltaE2000,
  ESCURECIMENTO_SWATCH_PADRAO,
  hexParaLab,
  hexParaRgb,
  type Lab,
  labParaHex,
  linearParaLab,
  matiz,
  paraLinear,
  rgbParaLab,
} from "../src/index.ts";

const lab = (l: number, a: number, b: number): Lab => ({ l, a, b });

describe("sRGB ↔ Lab (D65)", () => {
  it("converte branco, preto e vermelho", () => {
    expect(rgbParaLab({ r: 255, g: 255, b: 255 }).l).toBeCloseTo(100, 1);
    expect(rgbParaLab({ r: 0, g: 0, b: 0 }).l).toBeCloseTo(0, 1);
    const vermelho = hexParaLab("#ff0000");
    expect(vermelho.l).toBeCloseTo(53.24, 1);
    expect(vermelho.a).toBeCloseTo(80.09, 1);
    expect(vermelho.b).toBeCloseTo(67.2, 1);
  });

  it("vai e volta sem perder o hex", () => {
    for (const hex of ["#eac5a0", "#5b3d33", "#feedde", "#b07646", "#000000", "#ffffff"]) {
      expect(labParaHex(hexParaLab(hex))).toBe(hex);
    }
  });

  it("aceita hex curto, sem # e em maiúsculas, e recusa lixo", () => {
    expect(hexParaRgb("#fff")).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexParaRgb("EAC5A0")).toEqual({ r: 234, g: 197, b: 160 });
    expect(() => hexParaRgb("#zzzzzz")).toThrow();
    expect(() => hexParaRgb("#12345")).toThrow();
    expect(() => hexParaRgb("#12345g")).toThrow();
  });

  it("dá o matiz e o croma no plano a*b*", () => {
    expect(matiz(lab(65, 12, 18))).toBeCloseTo(56.31, 1);
    expect(matiz(lab(50, 10, -10))).toBeCloseTo(315, 6);
    expect(croma(lab(65, 3, 4))).toBe(5);
  });

  it("converte também de RGB linear, para quem ajusta a cor antes", () => {
    const bege = { r: 214, g: 176, b: 146 };
    expect(paraLinear(255)).toBe(1);
    expect(paraLinear(0)).toBe(0);
    expect(linearParaLab(paraLinear(bege.r), paraLinear(bege.g), paraLinear(bege.b))).toEqual(rgbParaLab(bege));
  });
});

describe("ΔE2000", () => {
  // Os 34 pares de teste de Sharma, Wu e Dalal (2005), "The CIEDE2000 color-difference formula:
  // implementation notes, supplementary test data and mathematical observations", tabela 1. Cobrem
  // as armadilhas da fórmula: matiz médio perto de 0°/360°, croma zero, a* negativo e cores escuras.
  const pares: [Lab, Lab, number][] = [
    [lab(50, 2.6772, -79.7751), lab(50, 0, -82.7485), 2.0425],
    [lab(50, 3.1571, -77.2803), lab(50, 0, -82.7485), 2.8615],
    [lab(50, 2.8361, -74.02), lab(50, 0, -82.7485), 3.4412],
    [lab(50, -1.3802, -84.2814), lab(50, 0, -82.7485), 1],
    [lab(50, -1.1848, -84.8006), lab(50, 0, -82.7485), 1],
    [lab(50, -0.9009, -85.5211), lab(50, 0, -82.7485), 1],
    [lab(50, 0, 0), lab(50, -1, 2), 2.3669],
    [lab(50, -1, 2), lab(50, 0, 0), 2.3669],
    [lab(50, 2.49, -0.001), lab(50, -2.49, 0.0009), 7.1792],
    [lab(50, 2.49, -0.001), lab(50, -2.49, 0.001), 7.1792],
    [lab(50, 2.49, -0.001), lab(50, -2.49, 0.0011), 7.2195],
    [lab(50, 2.49, -0.001), lab(50, -2.49, 0.0012), 7.2195],
    [lab(50, -0.001, 2.49), lab(50, 0.0009, -2.49), 4.8045],
    [lab(50, -0.001, 2.49), lab(50, 0.001, -2.49), 4.8045],
    [lab(50, -0.001, 2.49), lab(50, 0.0011, -2.49), 4.7461],
    [lab(50, 2.5, 0), lab(50, 0, -2.5), 4.3065],
    [lab(50, 2.5, 0), lab(73, 25, -18), 27.1492],
    [lab(50, 2.5, 0), lab(61, -5, 29), 22.8977],
    [lab(50, 2.5, 0), lab(56, -27, -3), 31.903],
    [lab(50, 2.5, 0), lab(58, 24, 15), 19.4535],
    [lab(50, 2.5, 0), lab(50, 3.1736, 0.5854), 1],
    [lab(50, 2.5, 0), lab(50, 3.2972, 0), 1],
    [lab(50, 2.5, 0), lab(50, 1.8634, 0.5757), 1],
    [lab(50, 2.5, 0), lab(50, 3.2592, 0.335), 1],
    [lab(60.2574, -34.0099, 36.2677), lab(60.4626, -34.1751, 39.4387), 1.2644],
    [lab(63.0109, -31.0961, -5.8663), lab(62.8187, -29.7946, -4.0864), 1.263],
    [lab(61.2901, 3.7196, -5.3901), lab(61.4292, 2.248, -4.962), 1.8731],
    [lab(35.0831, -44.1164, 3.7933), lab(35.0232, -40.0716, 1.5901), 1.8645],
    [lab(22.7233, 20.0904, -46.694), lab(23.0331, 14.973, -42.5619), 2.0373],
    [lab(36.4612, 47.858, 18.3852), lab(36.2715, 50.5065, 21.2231), 1.4146],
    [lab(90.8027, -2.0831, 1.441), lab(91.1528, -1.6435, 0.0447), 1.4441],
    [lab(90.9257, -0.5406, -0.9208), lab(88.6381, -0.8985, -0.7239), 1.5381],
    [lab(6.7747, -0.2908, -2.4247), lab(5.8714, -0.0985, -2.2286), 0.6377],
    [lab(2.0776, 0.0795, -1.135), lab(0.9033, -0.0636, -0.5514), 0.9082],
  ];

  it("bate com os 34 pares de referência de Sharma", () => {
    expect(pares).toHaveLength(34);
    for (const [x, y, esperado] of pares) {
      expect(deltaE2000(x, y)).toBeCloseTo(esperado, 4);
      expect(deltaE2000(y, x)).toBeCloseTo(esperado, 4);
    }
  });

  it("é zero para a mesma cor", () => {
    expect(deltaE2000(lab(70, 10, 20), lab(70, 10, 20))).toBe(0);
    expect(deltaE2000(lab(40, 0, 0), lab(40, 0, 0))).toBe(0);
  });
});

describe("cor na pele", () => {
  const swatch = { lab: lab(80, 8, 23), origem: "swatch" as const, confianca: 0.6 };

  it("escurece a cor de swatch em 9 L* por padrão, sem mexer em a* e b*", () => {
    expect(ESCURECIMENTO_SWATCH_PADRAO).toBe(9);
    expect(corNaPele(swatch)).toEqual(lab(71, 8, 23));
  });

  it("aceita outro deslocamento e não passa de L* 0", () => {
    expect(corNaPele(swatch, 5).l).toBe(75);
    expect(corNaPele({ ...swatch, lab: lab(4, 1, 1) }).l).toBe(0);
  });

  it("não mexe em cor medida", () => {
    expect(corNaPele({ ...swatch, origem: "medicao" })).toEqual(swatch.lab);
  });

  it("escurece também o hex do catálogo e o coletado à mão: os dois vêm de imagem publicada (ADR 0004)", () => {
    expect(corNaPele({ ...swatch, origem: "catalogo" })).toEqual(lab(71, 8, 23));
    expect(corNaPele({ ...swatch, origem: "manual" })).toEqual(lab(71, 8, 23));
  });
});
