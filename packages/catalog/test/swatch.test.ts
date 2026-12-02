import { deLinear, deltaE2000, paraLinear, type Rgb, rgbParaLab } from "@tone/engine";
import { describe, expect, it } from "vitest";
import { confianca, decodificar, extrairCorDoSwatch } from "../src/cor/swatch.ts";
import { BRANCO, imagem, swatchDoDisco } from "./ajuda-cor.ts";

const BEGE: Rgb = { r: 214, g: 176, b: 146 };
const SWATCH = { x: 20, y: 40, largura: 80, altura: 40 };

/** Aplica, em RGB linear, um ganho por canal (uma luz colorida sobre a cena). */
const comLuz = ({ r, g, b }: Rgb, [kr, kg, kb]: [number, number, number]): Rgb => {
  const canal = (c: number, k: number) => deLinear(paraLinear(c) * k);
  return { r: canal(r, kr), g: canal(g, kg), b: canal(b, kb) };
};

describe("extrairCorDoSwatch", () => {
  it("lê a cor de um swatch sobre fundo branco, com a área amostrada e confiança alta", () => {
    const amostra = extrairCorDoSwatch(imagem(120, 120, BRANCO, [{ caixa: SWATCH, cor: BEGE }]));
    expect(amostra).not.toBeNull();
    expect(deltaE2000(amostra!.lab, rgbParaLab(BEGE))).toBeLessThan(0.5);
    expect(amostra!.hex).toBe("#d6b092");
    expect(amostra!.fundo).toBe("#ffffff");
    expect(amostra!.soSwatch).toBe(true);
    expect(amostra!.caixa).toEqual(SWATCH);
    expect(amostra!.confianca).toBe(1);
  });

  it("tira a cor da luz pelo fundo cinza (balanço de branco)", () => {
    const luzAzulada: [number, number, number] = [0.9, 1, 1.15];
    const cinza = { r: 220, g: 220, b: 220 };
    const px = imagem(120, 120, comLuz(cinza, luzAzulada), [{ caixa: SWATCH, cor: comLuz(BEGE, luzAzulada) }]);
    const amostra = extrairCorDoSwatch(px);
    // Sem o balanço, a foto estaria a mais de ΔE 3 da cor; com ele, perto dela.
    expect(deltaE2000(rgbParaLab(comLuz(BEGE, luzAzulada)), rgbParaLab(BEGE))).toBeGreaterThan(3);
    expect(deltaE2000(amostra!.lab, rgbParaLab(BEGE))).toBeLessThan(1);
  });

  it("não corrige quando a moldura não é um fundo claro e neutro", () => {
    const verde = { r: 40, g: 120, b: 60 };
    const amostra = extrairCorDoSwatch(imagem(120, 120, verde, [{ caixa: SWATCH, cor: BEGE }]));
    expect(amostra!.fundo).toBeNull();
    expect(amostra!.soSwatch).toBe(false);
    expect(deltaE2000(amostra!.lab, rgbParaLab(BEGE))).toBeLessThan(0.5);
    expect(amostra!.confianca).toBeLessThan(0.5);
  });

  it("descarta brilho e sombra com a mediana robusta", () => {
    // Faixas de sombra (embaixo) e de brilho (em cima), cada uma com 10% do swatch.
    const sombra = { r: 150, g: 118, b: 94 };
    const brilho = { r: 240, g: 214, b: 194 };
    const cor = (_x: number, y: number) => (y < 4 ? brilho : y >= 36 ? sombra : BEGE);
    const amostra = extrairCorDoSwatch(imagem(120, 120, BRANCO, [{ caixa: SWATCH, cor }]));
    expect(deltaE2000(amostra!.lab, rgbParaLab(BEGE))).toBeLessThan(0.5);
    expect(amostra!.dispersao).toBe(0);
  });

  it("fica com a maior área de cor de base e ignora embalagem e texto", () => {
    const tampa = { x: 10, y: 5, largura: 100, altura: 30 };
    const px = imagem(120, 120, BRANCO, [
      { caixa: tampa, cor: { r: 20, g: 20, b: 20 } },
      { caixa: { x: 30, y: 60, largura: 40, altura: 20 }, cor: BEGE },
      { caixa: { x: 80, y: 90, largura: 6, altura: 6 }, cor: { r: 120, g: 60, b: 40 } },
    ]);
    const amostra = extrairCorDoSwatch(px);
    expect(deltaE2000(amostra!.lab, rgbParaLab(BEGE))).toBeLessThan(0.5);
    expect(amostra!.caixa).toEqual({ x: 30, y: 60, largura: 40, altura: 20 });
    // A tampa preta é maior que o swatch: é foto do produto, não swatch.
    expect(amostra!.soSwatch).toBe(false);
    expect(amostra!.confianca).toBeLessThan(0.6);
  });

  it("devolve nulo quando nada na imagem parece base", () => {
    const azul = { r: 40, g: 80, b: 200 };
    expect(extrairCorDoSwatch(imagem(120, 120, BRANCO, [{ caixa: SWATCH, cor: azul }]))).toBeNull();
    expect(extrairCorDoSwatch(imagem(120, 120, BRANCO))).toBeNull();
    // Um ponto de bege não é swatch.
    expect(
      extrairCorDoSwatch(imagem(120, 120, BRANCO, [{ caixa: { ...SWATCH, largura: 3, altura: 3 }, cor: BEGE }])),
    ).toBeNull();
  });

  it("ignora pixels transparentes", () => {
    const px = imagem(120, 120, BRANCO, [{ caixa: SWATCH, cor: BEGE }]);
    for (let o = 3; o < px.dados.length; o += 4) px.dados[o] = 0;
    expect(extrairCorDoSwatch(px)).toBeNull();
  });
});

describe("confianca", () => {
  it("é o produto das notas de área, dispersão, fundo e swatch", () => {
    const boa = { fracao: 0.2, dispersao: 2, fundo: "#ffffff", soSwatch: true };
    expect(confianca(boa)).toBe(1);
    expect(confianca({ ...boa, fracao: 0.075 })).toBe(0.5);
    expect(confianca({ ...boa, dispersao: 8 })).toBe(0.5);
    expect(confianca({ ...boa, dispersao: 20 })).toBe(0);
    expect(confianca({ ...boa, fundo: null })).toBe(0.7);
    expect(confianca({ ...boa, soSwatch: false })).toBe(0.6);
  });
});

describe("swatches de verdade", () => {
  it("Vult Iconic Matte na Época: 110F claro e 330Q escuro, os dois como swatch e com confiança", async () => {
    const claro = extrairCorDoSwatch(await decodificar(swatchDoDisco("epoca-vult-iconic-110F.jpg")));
    const escuro = extrairCorDoSwatch(await decodificar(swatchDoDisco("epoca-vult-iconic-330Q.jpg")));
    expect(claro!.soSwatch && escuro!.soSwatch).toBe(true);
    expect(claro!.lab.l).toBeGreaterThan(75);
    expect(escuro!.lab.l).toBeLessThan(40);
    expect(claro!.confianca).toBeGreaterThanOrEqual(0.6);
    expect(escuro!.confianca).toBeGreaterThanOrEqual(0.6);
    // Bege de base: a* e b* positivos, mais amarelo que vermelho.
    for (const { lab } of [claro!, escuro!]) {
      expect(lab.a).toBeGreaterThan(0);
      expect(lab.b).toBeGreaterThan(lab.a * 0.8);
    }
  });

  it("Vizzela Fix: tira uma cor de base da foto do frasco sobre fundo cinza", async () => {
    const amostra = extrairCorDoSwatch(await decodificar(swatchDoDisco("vizzela-fix-cor01-frasco.jpg")));
    expect(amostra!.fundo).not.toBeNull();
    expect(amostra!.lab.l).toBeGreaterThan(65);
    expect(amostra!.lab.b).toBeGreaterThan(amostra!.lab.a);
    // A área é pequena na foto: a confiança fica abaixo da de um swatch.
    expect(amostra!.confianca).toBeLessThan(0.6);
  });

  it("decodifica em pixels RGBA de no máximo 200 de lado", async () => {
    const px = await decodificar(swatchDoDisco("epoca-vult-iconic-110F.jpg"));
    expect(Math.max(px.largura, px.altura)).toBeLessThanOrEqual(200);
    expect(px.dados.length).toBe(px.largura * px.altura * 4);
  });
});
