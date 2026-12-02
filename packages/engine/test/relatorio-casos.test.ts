import { describe, expect, it } from "vitest";
import { relatarDiferencas } from "../../../scripts/engine/relatorio-casos.ts";

const caso = (id: string, tom: string) => ({ id, entrada: { linha: "base" }, esperado: { tipo: "tom", tom } });

describe("relatório dos casos do motor", () => {
  it("mostra inclusão, remoção e mudança de resultado com os valores anterior e atual", () => {
    const texto = relatarDiferencas(
      [caso("igual", "10"), caso("muda", "20"), caso("sai", "30")],
      [caso("igual", "10"), caso("muda", "25"), caso("entra", "40")],
    );
    expect(texto).toContain("1 incluído(s), 1 removido(s), 1 alterado(s)");
    expect(texto).toContain("| muda | alterado |");
    expect(texto).toContain('"tom":"20"');
    expect(texto).toContain('"tom":"25"');
    expect(texto).toContain("| entra | incluído |");
    expect(texto).toContain("| sai | removido |");
    expect(texto).not.toContain("| igual |");
  });

  it("não acusa mudança só pela ordem dos casos ou das chaves", () => {
    const antes = [{ id: "a", entrada: { linha: "base", ancora: "10" }, esperado: { tipo: "tom", tom: "20" } }];
    const depois = [{ esperado: { tom: "20", tipo: "tom" }, entrada: { ancora: "10", linha: "base" }, id: "a" }];
    expect(relatarDiferencas(antes, depois)).toContain("Nenhum caso alterado");
  });

  it("recusa IDs repetidos em vez de esconder um caso no relatório", () => {
    expect(() => relatarDiferencas([], [caso("a", "10"), caso("a", "20")])).toThrow("id_repetido: a");
  });
});
