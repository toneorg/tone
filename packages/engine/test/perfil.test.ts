import { describe, expect, it } from "vitest";
import {
  AJUSTE_NULO,
  corNaPele,
  corrigirPerfil,
  MAX_CORRECAO_L,
  PASSO_DE_CORRECAO_L,
  type Perfil,
  type RespostaDeAcerto,
  recomendarParaPerfil,
  type Subtom,
  type Tom,
} from "../src/index.ts";
import { linhaPudding, tomDe } from "./pudding.ts";

const fitMe = linhaPudding("fitMe");
const infallible = linhaPudding("infallible");
const ancora = { nomeDaLinha: "Fit Me", tom: tomDe(fitMe, "220") };
const perfilComAncora: Perfil = { ancora, quiz: null, ajuste: AJUSTE_NULO };
const comprado = (subtom: Subtom): Tom => ({ ...tomDe(infallible, "Ivory Buff"), subtom });

function aplicar(perfil: Perfil, ...respostas: RespostaDeAcerto[]): Perfil {
  return respostas.reduce((p, r) => corrigirPerfil(p, r, comprado("neutro")), perfil);
}

function tomRecomendado(perfil: Perfil): Tom {
  const { recomendacao: r } = recomendarParaPerfil(perfil, infallible);
  if (r.tipo === "tom") return r.tom;
  if (r.tipo === "tons") return r.tons[0];
  throw new Error(r.porque);
}

describe("correção de Perfil pela Pergunta de acerto", () => {
  it("'mais clara que minha pele' desloca para mais escuro; 'mais escura', para mais claro", () => {
    expect(aplicar(perfilComAncora, { tipo: "mais_clara" }).ajuste.deltaL).toBe(-PASSO_DE_CORRECAO_L);
    expect(aplicar(perfilComAncora, { tipo: "mais_escura" }).ajuste.deltaL).toBe(PASSO_DE_CORRECAO_L);
    expect(aplicar(perfilComAncora, { tipo: "mais_clara" }, { tipo: "mais_escura" }).ajuste.deltaL).toBe(0);
  });

  it("acumula até um teto", () => {
    const muitas = Array.from({ length: 10 }, (): RespostaDeAcerto => ({ tipo: "mais_clara" }));
    expect(aplicar(perfilComAncora, ...muitas).ajuste.deltaL).toBe(-MAX_CORRECAO_L);
  });

  it("Subtom estranho passa a buscar um Subtom um passo para o outro lado", () => {
    const subtomApos = (como: "amarelado" | "rosado" | "acinzentado", doComprado: Subtom) =>
      corrigirPerfil(perfilComAncora, { tipo: "subtom_estranho", como }, comprado(doComprado)).ajuste.subtom;
    expect(subtomApos("amarelado", "quente")).toBe("neutro");
    expect(subtomApos("amarelado", "neutro")).toBe("frio");
    expect(subtomApos("rosado", "frio")).toBe("neutro");
    expect(subtomApos("rosado", "neutro")).toBe("quente");
    expect(subtomApos("acinzentado", "neutro")).toBe("quente");
    expect(subtomApos("amarelado", "oliva")).toBe("neutro");
  });

  it("'ficou certo' e 'ainda não usei' não mudam o Perfil", () => {
    expect(aplicar(perfilComAncora, { tipo: "ficou_certo" })).toBe(perfilComAncora);
    expect(aplicar(perfilComAncora, { tipo: "ainda_nao_usei" })).toBe(perfilComAncora);
  });

  it("não muda o Perfil original", () => {
    aplicar(perfilComAncora, { tipo: "mais_clara" });
    expect(perfilComAncora.ajuste).toEqual(AJUSTE_NULO);
  });
});

describe("Recomendação a partir do Perfil", () => {
  it("com Âncora, a correção 'mais clara' leva a um Tom mais escuro, e o porquê segue falando da Âncora", () => {
    const antes = tomRecomendado(perfilComAncora);
    const depois = tomRecomendado(aplicar(perfilComAncora, { tipo: "mais_clara" }, { tipo: "mais_clara" }));
    expect(corNaPele(depois.cor).l).toBeLessThan(corNaPele(antes.cor).l);
    const r = recomendarParaPerfil(
      aplicar(perfilComAncora, { tipo: "mais_clara" }, { tipo: "mais_clara" }),
      infallible,
    );
    expect(r.via).toBe("ancora");
    expect(r.recomendacao.porque).toMatch(/^Baseado na sua Fit Me 220, que é .*mais clara/);
  });

  it("com Âncora, o Subtom ajustado muda o Tom quando há Subtons diferentes", () => {
    const linha = linhaPudding("infallible", (codigo) => (codigo.startsWith("Rose") ? "frio" : "quente"));
    const perfil: Perfil = {
      ancora: { ...ancora, tom: { ...ancora.tom, subtom: "quente" } },
      quiz: null,
      ajuste: AJUSTE_NULO,
    };
    const r1 = recomendarParaPerfil(perfil, linha).recomendacao;
    const r2 = recomendarParaPerfil({ ...perfil, ajuste: { deltaL: 0, subtom: "frio" } }, linha).recomendacao;
    expect(r1.tipo === "tom" && r1.tom.subtom).toBe("quente");
    expect(r2.tipo === "tom" && r2.tom.subtom).toBe("frio");
  });

  it("sem Âncora, usa o Quiz com a correção", () => {
    const perfil: Perfil = { ancora: null, quiz: { sol: "queima_e_bronzeia" }, ajuste: AJUSTE_NULO };
    const antes = tomRecomendado(perfil);
    const depois = tomRecomendado(aplicar(perfil, { tipo: "mais_clara" }, { tipo: "mais_clara" }));
    expect(corNaPele(depois.cor).l).toBeLessThan(corNaPele(antes.cor).l);
    const r = recomendarParaPerfil(perfil, infallible);
    expect(r.via).toBe("quiz");
    expect(r.recomendacao.tipo).toBe("tons");
  });

  it("recusa Perfil sem Âncora nem Quiz", () => {
    expect(() => recomendarParaPerfil({ ancora: null, quiz: null, ajuste: AJUSTE_NULO }, infallible)).toThrow();
  });
});

// Regressão #47: a cor-alvo corrigida pode ficar fora da Linha mesmo quando a
// Âncora original é idêntica a um Tom. O porquê não deve atribuir o desvio à Âncora.
describe("Sem tom após correção do Perfil", () => {
  it.each([-9, 9])("não diz que a Âncora original está fora da Linha após ajuste %s", (deltaL) => {
    const tom: Tom = {
      id: "tom-neutro",
      codigo: "N",
      nome: "Neutro",
      profundidade: 1,
      subtom: "neutro",
      cor: { lab: { l: 60, a: 10, b: 20 }, origem: "medicao", confianca: 1 },
    };
    const perfil: Perfil = {
      ancora: { nomeDaLinha: "Base de referência", tom },
      quiz: null,
      ajuste: { deltaL, subtom: null },
    };
    const r = recomendarParaPerfil(
      perfil,
      { id: "linha", nome: "Base", tons: [tom] },
      { limiteSemTom: 1 },
    ).recomendacao;
    expect(r.tipo).toBe("sem_tom");
    expect(r.porque).not.toContain("A sua Base de referência N é mais");
    expect(r.porque).toContain("depois da compra");
  });
});
