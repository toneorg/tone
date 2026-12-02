import { describe, expect, it } from "vitest";
import { CONTROLE_PCT_MAX, CONTROLE_PCT_PADRAO, fnv1a, sortearGrupo } from "../src/index.ts";

describe("sorteio do Grupo de controle", () => {
  it("usa FNV-1a de 32 bits", () => {
    expect(fnv1a("")).toBe(0x811c9dc5);
    expect(fnv1a("abc")).toBe(0x1a47e90b);
  });

  it("é estável para o mesmo Visitante na mesma Loja", () => {
    expect(sortearGrupo("v-1", "aurora")).toBe(sortearGrupo("v-1", "aurora"));
  });

  it("põe ~15% ± 1 p.p. de 100 mil Visitantes no Grupo de controle, por padrão", () => {
    expect(CONTROLE_PCT_PADRAO).toBe(15);
    for (const loja of ["aurora", "loja-2"]) {
      let controle = 0;
      for (let i = 0; i < 100_000; i++) if (sortearGrupo(`visitante-${i}`, loja) === "controle") controle++;
      expect(Math.abs(controle / 100_000 - 0.15)).toBeLessThan(0.01);
    }
  });

  it("vale para ids aleatórios no formato do loader (UUID)", () => {
    let controle = 0;
    for (let i = 0; i < 100_000; i++) {
      const hex = fnv1a(`semente-${i}`).toString(16).padStart(8, "0");
      if (
        sortearGrupo(`${hex}-4f2a-9c1e-${hex.slice(0, 4)}-${i.toString(16).padStart(12, "0")}`, "aurora") === "controle"
      )
        controle++;
    }
    expect(Math.abs(controle / 100_000 - 0.15)).toBeLessThan(0.01);
  });

  it("aceita % fracionário", () => {
    let controle = 0;
    for (let i = 0; i < 100_000; i++) if (sortearGrupo(`v${i}`, "aurora", 12.5) === "controle") controle++;
    expect(Math.abs(controle / 100_000 - 0.125)).toBeLessThan(0.01);
  });

  it("respeita 0% e o teto de 50%", () => {
    let controle = 0;
    for (let i = 0; i < 10_000; i++) {
      expect(sortearGrupo(`v${i}`, "s", 0)).toBe("tone");
      if (sortearGrupo(`v${i}`, "s", CONTROLE_PCT_MAX) === "controle") controle++;
    }
    expect(Math.abs(controle / 10_000 - 0.5)).toBeLessThan(0.02);
  });

  it("recusa % fora de 0–50, a faixa de lojas.controle_pct", () => {
    expect(() => sortearGrupo("v", "s", -1)).toThrow();
    expect(() => sortearGrupo("v", "s", 51)).toThrow();
    expect(() => sortearGrupo("v", "s", 100)).toThrow();
    expect(() => sortearGrupo("v", "s", Number.NaN)).toThrow();
  });
});
