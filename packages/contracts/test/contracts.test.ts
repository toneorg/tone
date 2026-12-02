import { describe, expect, it } from "vitest";
import { Grupo, RespostaErro, SlugLoja, Subtom } from "../src/index.ts";

describe("contracts", () => {
  it("aceita só os Subtons do glossário", () => {
    expect(Subtom.parse("oliva")).toBe("oliva");
    expect(() => Subtom.parse("rosado")).toThrow();
  });

  it("tem dois grupos de sorteio", () => {
    expect(Grupo.options).toEqual(["tone", "controle"]);
  });

  it("aceita o slug da Loja com a regra da coluna lojas.slug", () => {
    expect(SlugLoja.safeParse("loja-a").success).toBe(true);
    for (const ruim of ["a", "-loja", "Loja", "loja_a", "loja/a", "x".repeat(64)]) {
      expect(SlugLoja.safeParse(ruim).success).toBe(false);
    }
  });

  it("erro da API só tem código conhecido e request_id", () => {
    expect(RespostaErro.parse({ erro: "erro_interno", request_id: "r" })).toEqual({
      erro: "erro_interno",
      request_id: "r",
    });
    expect(() => RespostaErro.parse({ erro: "SQL quebrou", request_id: "r" })).toThrow();
  });
});
