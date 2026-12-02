import { describe, expect, it } from "vitest";
import {
  Grupo,
  LoteDeEventos,
  PedidoDeRecomendacao,
  PedidoDoScript,
  RespostaErro,
  RespostasDoQuiz,
  SlugLoja,
  Subtom,
} from "../src/index.ts";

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

  it("Quiz aceita só as perguntas e valores do motor, nenhuma chave a mais", () => {
    expect(RespostasDoQuiz.parse({ sol: "bronzeia", tipoDePele: "mista" })).toEqual({
      sol: "bronzeia",
      tipoDePele: "mista",
    });
    expect(RespostasDoQuiz.safeParse({ sol: "talvez" }).success).toBe(false);
    expect(RespostasDoQuiz.safeParse({ corDaPele: "clara" }).success).toBe(false);
  });

  it("pedido de Recomendação exige uma entrada conhecida e o consentimento explícito", () => {
    const base = { visitante: "visitante-1", linha: "00000000-0000-4000-8000-000000000001" };
    expect(PedidoDeRecomendacao.safeParse({ ...base, consentimento: true, entrada: { tipo: "perfil" } }).success).toBe(
      true,
    );
    expect(PedidoDeRecomendacao.safeParse({ ...base, entrada: { tipo: "perfil" } }).success).toBe(false);
    expect(PedidoDeRecomendacao.safeParse({ ...base, consentimento: false, entrada: { tipo: "foto" } }).success).toBe(
      false,
    );
  });

  it("eventos só de tipos conhecidos, em lote de até 50", () => {
    const evento = { tipo: "botao_visto" as const };
    expect(LoteDeEventos.safeParse({ visitante: "visitante-1", eventos: [evento] }).success).toBe(true);
    expect(LoteDeEventos.safeParse({ visitante: "visitante-1", eventos: [{ tipo: "ruptura" }] }).success).toBe(false);
    expect(LoteDeEventos.safeParse({ visitante: "visitante-1", eventos: Array(51).fill(evento) }).success).toBe(false);
  });

  it("item do pedido do script precisa de variante ou SKU", () => {
    const pedido = { visitante: "visitante-1", pedido: "1001", itens: [{ qtd: 1, preco: 10 }] };
    expect(PedidoDoScript.safeParse(pedido).success).toBe(false);
    expect(PedidoDoScript.parse({ ...pedido, itens: [{ sku: "B-01", qtd: 1, preco: 10 }] }).moeda).toBe("BRL");
  });
});
