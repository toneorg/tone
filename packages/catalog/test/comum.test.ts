import { describe, expect, it } from "vitest";
import { centavosDeTexto, ean } from "../src/fontes/comum.ts";

describe("centavosDeTexto", () => {
  it("lê preço com milhar e decimal nos dois estilos", () => {
    expect(centavosDeTexto("89.90 BRL")).toBe(8990);
    expect(centavosDeTexto("89,90")).toBe(8990);
    expect(centavosDeTexto("1.299,90 BRL")).toBe(129990);
    expect(centavosDeTexto("1,299.90")).toBe(129990);
    expect(centavosDeTexto("1.299 BRL")).toBe(129900);
    expect(centavosDeTexto("R$ 59")).toBe(5900);
    expect(centavosDeTexto("BRL")).toBeNull();
  });
});

describe("ean", () => {
  it("aceita 8 a 14 dígitos e nada mais", () => {
    expect(ean("7899852025629")).toBe("7899852025629");
    expect(ean(" 7899 852025629 ")).toBe("7899852025629");
    expect(ean("")).toBeNull();
    expect(ean("060.011162-8067")).toBeNull();
  });
});
