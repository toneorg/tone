// Resultados no painel (issue #28): o cliente pede o período certo e confere o contrato; os números
// saem em pt-BR, com "amostra pequena" no lugar das células escondidas (RF-805).
import type { RespostaResultados } from "@tone/contracts";
import { describe, expect, it } from "vitest";
import {
  AMOSTRA_PEQUENA,
  conclusaoDoUplift,
  formatarData,
  formatarFracao,
  formatarInteiro,
  formatarMoeda,
  formatarMoedaComSinal,
  formatarPontos,
} from "../src/app/(painel)/[loja]/resultados/formatar.ts";
import { criarClienteApi } from "../src/lib/cliente-api.ts";

const vazio: RespostaResultados = {
  periodo: { de: "2026-11-01", ate: "2026-11-30" },
  moeda: "BRL",
  funil: {
    expostos: null,
    aberturas: null,
    recomendacoes: null,
    carrinho: null,
    pedidos_atribuidos: null,
    receita: null,
  },
  tone: { visitantes: null, conversao: null, receita_por_visitante: null },
  controle: { visitantes: null, conversao: null, receita_por_visitante: null },
  uplift: { conversao: null, receita_por_visitante: null, amostra: { suficiente: false, necessaria_por_grupo: null } },
  acerto_de_tom: { avaliados: null, fracao: null },
};

describe("cliente: resultados", () => {
  it("manda a Loja e o período só quando dito, e confere o contrato", async () => {
    const urls: string[] = [];
    const buscar = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify(vazio), { headers: { "content-type": "application/json" } });
    }) as unknown as typeof fetch;
    const api = criarClienteApi({ urlApi: "https://api.tone.test", token: "tok", buscar });

    expect(await api.resultados("minha-loja")).toEqual(vazio);
    await api.resultados("minha-loja", { de: "2026-11-01", ate: "2026-11-30" });
    expect(urls).toEqual([
      "https://api.tone.test/v1/painel/resultados?loja=minha-loja",
      "https://api.tone.test/v1/painel/resultados?loja=minha-loja&de=2026-11-01&ate=2026-11-30",
    ]);
  });
});

describe("formatar", () => {
  it("null vira amostra pequena", () => {
    expect(formatarInteiro(null)).toBe(AMOSTRA_PEQUENA);
    expect(formatarFracao(null)).toBe(AMOSTRA_PEQUENA);
    expect(formatarMoeda(null, "BRL")).toBe(AMOSTRA_PEQUENA);
  });

  it("números em pt-BR", () => {
    expect(formatarInteiro(12345)).toBe("12.345");
    expect(formatarFracao(0.4667)).toBe("46,7%");
    expect(formatarMoeda(1234.5, "BRL").replace(/\s/g, " ")).toBe("R$ 1.234,50");
    expect(formatarPontos(0.0321)).toBe("+3,2 p.p.");
    expect(formatarPontos(-0.01)).toBe("−1,0 p.p.");
    expect(formatarPontos(-0.0004)).toBe("0,0 p.p.");
    expect(formatarMoedaComSinal(-1.2, "BRL").replace(/\s/g, " ")).toBe("−R$ 1,20");
    expect(formatarData("2026-11-01")).toBe("1 de nov. de 2026");
  });

  it("a conclusão segue o intervalo de confiança", () => {
    expect(conclusaoDoUplift(null)).toMatch(/suficientes/);
    expect(conclusaoDoUplift({ baixo: 0.01, alto: 0.05 })).toMatch(/converte mais/);
    expect(conclusaoDoUplift({ baixo: -0.05, alto: -0.01 })).toMatch(/converte menos/);
    expect(conclusaoDoUplift({ baixo: -0.01, alto: 0.05 })).toMatch(/inclui zero/);
  });
});
