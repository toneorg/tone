// Mapeadores banco ↔ motor (#47, item 5), sem banco.
import type { RecomendacaoDoPerfil, Tom } from "@tone/engine";
import { describe, expect, it } from "vitest";
import {
  ajusteDasCorrecoes,
  correcaoParaBanco,
  linhaDoBanco,
  recomendacaoParaBanco,
  SUBTOM_SEM_CURADORIA,
  type TomDoBanco,
  tomDoBanco,
} from "../src/runtime/mapeadores.ts";

const linhaDoTom = (sobre: Partial<TomDoBanco> = {}): TomDoBanco => ({
  id: "t1",
  codigo: "220",
  nome: null,
  posicao: 2,
  profundidade: 0.4,
  subtom: "quente",
  lab_l: 70,
  lab_a: 12,
  lab_b: 22,
  hex: "#c8a080",
  cor_origem: "swatch",
  cor_confianca: 0.8,
  swatch_url: null,
  ...sobre,
});

describe("tons → Tom", () => {
  it("traduz a Cor de referência, a origem e a confiança", () => {
    expect(tomDoBanco(linhaDoTom())).toEqual({
      id: "t1",
      codigo: "220",
      nome: "220",
      profundidade: 0.4,
      subtom: "quente",
      cor: { lab: { l: 70, a: 12, b: 22 }, origem: "swatch", confianca: 0.8 },
    });
  });

  it("Tom sem Cor de referência fica fora; sem Subtom, Profundidade ou confiança, valores conservadores", () => {
    expect(tomDoBanco(linhaDoTom({ lab_l: null }))).toBeNull();
    expect(tomDoBanco(linhaDoTom({ cor_origem: null }))).toBeNull();
    const t = tomDoBanco(linhaDoTom({ subtom: null, profundidade: null, cor_confianca: null }), 0.5);
    expect(t).toMatchObject({ subtom: SUBTOM_SEM_CURADORIA, profundidade: 0.5, cor: { confianca: 0 } });
  });

  it("a Linha do motor só leva Tons com cor e deriva a Profundidade da posição", () => {
    const linha = linhaDoBanco({ id: "l", nome: "Linha" }, [
      linhaDoTom({ id: "a", posicao: 0, profundidade: null }),
      linhaDoTom({ id: "b", posicao: 4, profundidade: null }),
      linhaDoTom({ id: "c", posicao: 2, lab_l: null }),
    ]);
    expect(linha.tons.map((t) => [t.id, t.profundidade])).toEqual([
      ["a", 0],
      ["b", 1],
    ]);
  });
});

describe("correcoes → AjusteDoPerfil", () => {
  const comprado = { subtom: "neutro" } as Tom;

  it("aplica as respostas na ordem e ignora item malformado", () => {
    const correcoes = [
      correcaoParaBanco({ tipo: "mais_clara" }, comprado, new Date(0)),
      { resposta: "sei_la", subtom: "neutro" },
      null,
      correcaoParaBanco({ tipo: "subtom_estranho", como: "amarelado" }, comprado, new Date(0)),
    ];
    expect(ajusteDasCorrecoes(correcoes)).toEqual({ deltaL: -3, subtom: "frio" });
  });

  it("sem correções, ajuste nulo", () => {
    expect(ajusteDasCorrecoes([])).toEqual({ deltaL: 0, subtom: null });
    expect(ajusteDasCorrecoes({ errado: true })).toEqual({ deltaL: 0, subtom: null });
  });
});

describe("Recomendação → recomendacoes", () => {
  const t = (id: string) => ({ id }) as Tom;

  it("Âncora: Tom, alternativas e Confiança", () => {
    const r = {
      via: "ancora",
      recomendacao: {
        tipo: "tom",
        tom: t("x"),
        deltaE: 1,
        confianca: "alta",
        porque: "",
        alternativas: [{ tom: t("y"), deltaE: 2, motivo: "" }],
      },
    } as RecomendacaoDoPerfil;
    expect(recomendacaoParaBanco(r)).toEqual({
      entrada: "ancora",
      tom_id: "x",
      alternativas: ["y"],
      confianca: "alta",
      sem_tom: false,
    });
  });

  it("Quiz: o segundo Tom vira alternativa; Sem tom sem Tom nem Confiança", () => {
    const quiz = {
      via: "quiz",
      recomendacao: { tipo: "tons", tons: [t("a"), t("b")], confianca: "baixa", porque: "" },
    } as RecomendacaoDoPerfil;
    expect(recomendacaoParaBanco(quiz)).toMatchObject({ tom_id: "a", alternativas: ["b"], confianca: "baixa" });
    const semTom = {
      via: "quiz",
      recomendacao: { tipo: "sem_tom", motivo: "linha_com_um_tom", porque: "" },
    } as RecomendacaoDoPerfil;
    expect(recomendacaoParaBanco(semTom)).toEqual({
      entrada: "quiz",
      tom_id: null,
      alternativas: [],
      confianca: null,
      sem_tom: true,
    });
  });
});
