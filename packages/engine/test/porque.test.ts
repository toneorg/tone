import { describe, expect, it } from "vitest";
import { type LadoDaComparacao, motivoDaAlternativa, porqueDaAncora, porqueSemTom, type Subtom } from "../src/index.ts";

const lado = (l: number, a: number, b: number, subtom: Subtom = "neutro"): LadoDaComparacao => ({
  lab: { l, a, b },
  subtom,
});

describe("porquê da Âncora", () => {
  const tom = lado(60, 10, 20);

  it("diz quando a cor é praticamente a mesma", () => {
    expect(porqueDaAncora("Fit Me 220", lado(60.5, 10, 20), tom)).toBe(
      "Baseado na sua Fit Me 220, que tem praticamente a mesma cor.",
    );
  });

  it("fala de clareza com e sem 'um pouco'", () => {
    expect(porqueDaAncora("Fit Me 220", lado(62, 10, 20), tom)).toBe(
      "Baseado na sua Fit Me 220, que é um pouco mais clara.",
    );
    expect(porqueDaAncora("Fit Me 220", lado(55, 10, 20), tom)).toBe("Baseado na sua Fit Me 220, que é mais escura.");
  });

  it("fala de quente ou frio pelo Subtom curado", () => {
    expect(porqueDaAncora("Fit Me 220", lado(60, 10, 20, "quente"), tom)).toBe(
      "Baseado na sua Fit Me 220, que é um pouco mais quente.",
    );
    expect(porqueDaAncora("Fit Me 220", lado(60, 10, 20, "frio"), lado(60, 10, 20, "quente"))).toBe(
      "Baseado na sua Fit Me 220, que é mais fria.",
    );
  });

  it("no mesmo Subtom, fala de quente ou frio pelo matiz", () => {
    expect(porqueDaAncora("Fit Me 220", lado(60, 8, 24), tom)).toBe(
      "Baseado na sua Fit Me 220, que é um pouco mais quente.",
    );
  });

  it("junta clareza e quente ou frio numa frase só", () => {
    expect(porqueDaAncora("Fit Me 220", lado(62, 10, 20, "quente"), tom)).toBe(
      "Baseado na sua Fit Me 220, que é um pouco mais clara e um pouco mais quente.",
    );
  });

  it("trata oliva fora do eixo frio-quente", () => {
    expect(porqueDaAncora("Cover Up MM04A", lado(62, 10, 20, "oliva"), tom)).toBe(
      "Baseado na sua Cover Up MM04A, que é um pouco mais clara e tem subtom oliva.",
    );
    expect(porqueDaAncora("Cover Up MM04A", lado(60, 10, 20), lado(60, 10, 20, "oliva"))).toBe(
      "Baseado na sua Cover Up MM04A, que tem subtom neutro.",
    );
  });
});

describe("motivo da alternativa", () => {
  const recomendado = lado(60, 10, 20);

  it("diz se é mais claro, mais escuro, outro Subtom ou mais quente ou mais frio", () => {
    expect(motivoDaAlternativa(lado(63, 10, 20), recomendado)).toBe("Se você prefere mais claro.");
    expect(motivoDaAlternativa(lado(57, 10, 20), recomendado)).toBe("Se você prefere mais escuro.");
    expect(motivoDaAlternativa(lado(60, 10, 20, "oliva"), recomendado)).toBe("Se você prefere um subtom oliva.");
    expect(motivoDaAlternativa(lado(60, 13, 17), recomendado)).toBe("Se você prefere um pouco mais frio.");
    expect(motivoDaAlternativa(lado(60, 8, 24), recomendado)).toBe("Se você prefere um pouco mais quente.");
    expect(motivoDaAlternativa(lado(60.5, 10, 20), recomendado)).toBe("Também pode servir.");
  });
});

describe("porquê do Sem tom", () => {
  it("diz que a base não tem um tom para ela, e por quê", () => {
    expect(porqueSemTom("Fit Me 380", "ancora_mais_escura")).toBe(
      "Esta base não tem um tom para você. A sua Fit Me 380 é mais escura que o tom mais escuro dela.",
    );
    expect(porqueSemTom("Fit Me 102", "ancora_mais_clara")).toContain("mais clara que o tom mais claro");
    expect(porqueSemTom("Fit Me 242", "cor_distante")).toContain("Nenhum tom dela chega perto");
  });
});
