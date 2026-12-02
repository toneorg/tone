import { describe, expect, it } from "vitest";
import { foraDaOrdem } from "../src/cor/coerencia.ts";

const tom = (codigo: string, profundidade: number, l: number) => ({ codigo, profundidade, l });

describe("foraDaOrdem", () => {
  it("nada quando o L* cai com a Profundidade", () => {
    expect(foraDaOrdem([tom("10", 0, 80), tom("20", 0.5, 65), tom("30", 1, 40)]).size).toBe(0);
  });

  it("aceita subida de L* até a tolerância (ruído da foto)", () => {
    expect(foraDaOrdem([tom("10", 0, 70), tom("20", 0.5, 72.5), tom("30", 1, 40)]).size).toBe(0);
    // Com folga de 1, 10 e 20 não cabem juntos: um dos dois fica de fora.
    expect(foraDaOrdem([tom("10", 0, 70), tom("20", 0.5, 72.5), tom("30", 1, 40)], 1).size).toBe(1);
  });

  it("marca o Tom que quebra a ordem, não os vizinhos", () => {
    const tons = [tom("10", 0, 82), tom("20", 0.25, 75), tom("30", 0.5, 85), tom("40", 0.75, 55), tom("50", 1, 40)];
    expect(foraDaOrdem(tons)).toEqual(new Set(["30"]));
  });

  it("não compara Tons de mesma Profundidade entre si, mas compara cada um com os outros", () => {
    const mesma = [tom("04A", 0.5, 60), tom("04N", 0.5, 66), tom("01N", 0, 80), tom("10V", 1, 40)];
    expect(foraDaOrdem(mesma).size).toBe(0);
    // 05 é mais fundo que 04A e 04N; tem L* acima do 04A além da tolerância.
    const depois = [...mesma, tom("05", 0.75, 65)];
    expect(foraDaOrdem(depois)).toEqual(new Set(["05"]));
  });

  it("não depende da ordem de entrada", () => {
    const tons = [tom("50", 1, 40), tom("30", 0.5, 85), tom("10", 0, 82), tom("40", 0.75, 55), tom("20", 0.25, 75)];
    expect(foraDaOrdem(tons)).toEqual(new Set(["30"]));
  });
});
