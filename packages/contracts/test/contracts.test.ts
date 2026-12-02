import { describe, expect, it } from "vitest";
import { Grupo, Subtom } from "../src/index.ts";

describe("contracts", () => {
  it("aceita só os Subtons do glossário", () => {
    expect(Subtom.parse("oliva")).toBe("oliva");
    expect(() => Subtom.parse("rosado")).toThrow();
  });

  it("tem dois grupos de sorteio", () => {
    expect(Grupo.options).toEqual(["tone", "controle"]);
  });
});
