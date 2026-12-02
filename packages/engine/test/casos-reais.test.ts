import { describe, expect, it } from "vitest";
import { type Linha, type RespostasDoQuiz, recomendarPorAncora, recomendarPorQuiz } from "../src/index.ts";
import dados from "./fixtures/regressao/biblioteca.json";
import casos from "./fixtures/regressao/casos.json";

// A fonte fica congelada para que uma nova coleta não regrave expectativas automaticamente.
// Ver fixtures/regressao/README.md: estes casos não medem equivalência física nem Acerto de tom.
const linhas = new Map((dados.linhas as Linha[]).map((linha) => [linha.id, linha]));

function linhaDe(id: string): Linha {
  const linha = linhas.get(id);
  if (!linha) throw new Error(`Linha ausente na fixture: ${id}`);
  return linha;
}

describe("casos fixos com Linhas reais da Biblioteca", () => {
  it("mantém pelo menos 50 entradas distintas, com origem para todos os Tons", () => {
    const entradas = new Set(casos.map((c) => JSON.stringify(c.entrada)));
    expect(entradas.size).toBeGreaterThanOrEqual(50);
    expect(new Set(casos.map((c) => c.id)).size).toBe(casos.length);
    for (const linha of dados.linhas) {
      expect(linha.fontes.length).toBeGreaterThan(0);
      for (const tom of linha.tons) {
        expect(tom.fonte.url).toMatch(/^https:\/\//);
        expect(tom.swatchUrl).toMatch(/^https:\/\//);
        expect(tom.subtom).not.toBeNull();
      }
    }
  });

  it.each(casos)("$id", ({ entrada, esperado }) => {
    const linha = linhaDe(entrada.linha);
    if (entrada.via === "quiz") {
      const resultado = recomendarPorQuiz(entrada.quiz as RespostasDoQuiz, linha);
      const observado =
        resultado.tipo === "tons"
          ? { tipo: resultado.tipo, tons: resultado.tons.map((t) => t.codigo), confianca: resultado.confianca }
          : { tipo: resultado.tipo, motivo: resultado.motivo };
      expect(observado).toEqual(esperado);
      return;
    }
    if (!entrada.ancora) throw new Error("Caso sem Âncora");
    const origem = linhaDe(entrada.ancora.linha);
    const tom = origem.tons.find((t) => t.codigo === entrada.ancora?.tom);
    if (!tom) throw new Error(`Tom ausente na fixture: ${entrada.ancora.tom}`);
    // A inversão da entrada também deve preservar o resultado fixo, inclusive alternativas.
    for (const tons of [linha.tons, [...linha.tons].reverse()]) {
      const resultado = recomendarPorAncora({ nomeDaLinha: origem.nome, tom }, { ...linha, tons });
      const observado =
        resultado.tipo === "tom"
          ? {
              tipo: resultado.tipo,
              tom: resultado.tom.codigo,
              alternativas: resultado.alternativas.map((a) => a.tom.codigo),
              confianca: resultado.confianca,
            }
          : { tipo: resultado.tipo, motivo: resultado.motivo };
      expect(observado).toEqual(esperado);
    }
  });
});
