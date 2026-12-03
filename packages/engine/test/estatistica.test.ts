import { describe, expect, it } from "vitest";
import {
  intervaloDaDiferenca,
  upliftDeConversao,
  upliftDeMedia,
  visitantesNecessariosPorGrupo,
  wilson,
} from "../src/index.ts";

describe("Wilson", () => {
  it("calcula o intervalo de 95%", () => {
    const w = wilson(10, 100)!;
    expect(w.taxa).toBe(0.1);
    expect(w.baixo).toBeCloseTo(0.0552, 3);
    expect(w.alto).toBeCloseTo(0.1744, 3);
  });

  it("fica dentro de 0–1 nos extremos e é null sem ninguém", () => {
    expect(wilson(0, 20)!.baixo).toBe(0);
    expect(wilson(20, 20)!.alto).toBe(1);
    expect(wilson(0, 0)).toBeNull();
  });
});

describe("IC da diferença (Newcombe)", () => {
  it("contém zero para taxas iguais", () => {
    const d = intervaloDaDiferenca(wilson(20, 200), wilson(20, 200))!;
    expect(d.diferenca).toBe(0);
    expect(d.baixo).toBeLessThan(0);
    expect(d.alto).toBeGreaterThan(0);
  });

  it("bate com o exemplo de Newcombe (1998): 56/70 − 48/80", () => {
    const d = intervaloDaDiferenca(wilson(56, 70), wilson(48, 80))!;
    expect(d.diferenca).toBeCloseTo(0.2, 6);
    expect(d.baixo).toBeCloseTo(0.0524, 3);
    expect(d.alto).toBeCloseTo(0.3339, 3);
  });

  it("é null se um grupo está vazio", () => {
    expect(intervaloDaDiferenca(null, wilson(1, 2))).toBeNull();
  });
});

describe("Uplift", () => {
  it("de conversão: diferença com IC acima de zero e variação relativa", () => {
    const u = upliftDeConversao({ sucessos: 300, n: 1000 }, { sucessos: 200, n: 1000 })!;
    expect(u.diferenca).toBeCloseTo(0.1, 9);
    expect(u.baixo).toBeGreaterThan(0);
    expect(u.relativo).toBeCloseTo(0.5, 9);
    expect(u.tone.taxa).toBe(0.3);
    expect(u.controle.taxa).toBe(0.2);
  });

  it("de conversão: relativo null com controle zerado, e null sem amostra", () => {
    expect(upliftDeConversao({ sucessos: 3, n: 100 }, { sucessos: 0, n: 100 })!.relativo).toBeNull();
    expect(upliftDeConversao({ sucessos: 3, n: 100 }, { sucessos: 0, n: 0 })).toBeNull();
  });

  it("de média (receita por Visitante), pela aproximação de Welch", () => {
    const u = upliftDeMedia({ n: 100, media: 10, variancia: 4 }, { n: 100, media: 9, variancia: 4 })!;
    expect(u.diferenca).toBe(1);
    expect(u.baixo).toBeCloseTo(1 - 1.96 * Math.sqrt(0.08), 9);
    expect(u.alto).toBeCloseTo(1 + 1.96 * Math.sqrt(0.08), 9);
    expect(upliftDeMedia({ n: 1, media: 1, variancia: 0 }, { n: 100, media: 9, variancia: 4 })).toBeNull();
  });
});

describe("Visitantes necessários por grupo", () => {
  it("bate com a fórmula de duas proporções (5% → 6%, 95% e 80%)", () => {
    // (1,96 + 0,8416)² × (0,05·0,95 + 0,06·0,94) / 0,01² ≈ 8.155,6
    expect(visitantesNecessariosPorGrupo(0.05)).toBe(8156);
  });

  it("efeito maior pede menos gente", () => {
    expect(visitantesNecessariosPorGrupo(0.05, 0.5)!).toBeLessThan(visitantesNecessariosPorGrupo(0.05)!);
  });

  it("é null sem conversão no controle ou com taxa que não cabe", () => {
    expect(visitantesNecessariosPorGrupo(0)).toBeNull();
    expect(visitantesNecessariosPorGrupo(0.9)).toBeNull();
  });
});
