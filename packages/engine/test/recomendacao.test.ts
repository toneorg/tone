import { describe, expect, it } from "vitest";
import {
  type Ancora,
  LIMITE_SEM_TOM_PADRAO,
  type Linha,
  type Recomendacao,
  recomendarPorAncora,
  type Subtom,
  type Tom,
} from "../src/index.ts";
import { linhaPudding, tomDe } from "./pudding.ts";

function tom(id: string, l: number, a: number, b: number, subtom: Subtom = "neutro", confianca = 0.9): Tom {
  return {
    id,
    codigo: id,
    nome: `Tom ${id}`,
    profundidade: 0,
    subtom,
    cor: { lab: { l, a, b }, origem: "medicao", confianca },
  };
}

const linha = (tons: Tom[]): Linha => ({ id: "l", nome: "Linha da Loja", tons });
const ancora = (t: Tom): Ancora => ({ nomeDaLinha: "Outra", tom: t });

function comTom(r: Recomendacao) {
  if (r.tipo !== "tom") throw new Error(`esperava um Tom, veio ${r.tipo}: ${r.porque}`);
  return r;
}

describe("Recomendação com casos do The Pudding", () => {
  const fitMe = linhaPudding("fitMe");
  const infallible = linhaPudding("infallible");
  const colorStayLight = linhaPudding("colorStayLight");

  it("Fit Me 220 → vizinhos plausíveis na Infallible Fresh Wear", () => {
    const fitMe220 = tomDe(fitMe, "220");
    const r = comTom(recomendarPorAncora({ nomeDaLinha: "Fit Me", tom: fitMe220 }, infallible));
    expect(r.tom.codigo).toBe("Ivory Buff");
    expect(r.alternativas.map((a) => a.tom.codigo)).toEqual(["Linen", "True Beige"]);
    for (const t of [r, ...r.alternativas]) {
      expect(t.deltaE).toBeLessThan(2.5);
      // Mesma região da cartela: a Profundidade relativa não salta.
      expect(Math.abs(t.tom.profundidade - fitMe220.profundidade)).toBeLessThan(0.15);
    }
    expect(r.porque).toBe("Baseado na sua Fit Me 220, que tem praticamente a mesma cor.");
  });

  it("acompanha a profundidade: Âncora mais escura dá Tom mais escuro", () => {
    const codigos = ["110", "220", "330", "360", "375"];
    const profundidades = codigos.map(
      (c) => comTom(recomendarPorAncora({ nomeDaLinha: "Fit Me", tom: tomDe(fitMe, c) }, infallible)).tom.profundidade,
    );
    expect([...profundidades].sort((x, y) => x - y)).toEqual(profundidades);
  });

  it("Âncora mais escura que a Linha toda → Sem tom", () => {
    const r = recomendarPorAncora({ nomeDaLinha: "Fit Me", tom: tomDe(fitMe, "380") }, colorStayLight);
    expect(r.tipo).toBe("sem_tom");
    if (r.tipo !== "sem_tom") return;
    expect(r.motivo).toBe("ancora_mais_escura");
    expect(r.maisProximo.tom.codigo).toBe("440");
    expect(r.maisProximo.deltaE).toBeGreaterThan(LIMITE_SEM_TOM_PADRAO);
    expect(r.porque).toBe(
      "Esta base não tem um tom para você. A sua Fit Me 380 é mais escura que o tom mais escuro dela.",
    );
  });

  it("Âncora mais clara que a Linha toda → Sem tom do outro lado", () => {
    const r = recomendarPorAncora({ nomeDaLinha: "Fit Me", tom: tomDe(fitMe, "102") }, colorStayLight);
    expect(r.tipo === "sem_tom" && r.motivo).toBe("ancora_mais_clara");
  });
});

describe("Recomendação: regras", () => {
  it("prefere o Tom de Subtom compatível quando a cor está quase empatada", () => {
    const quente = tom("quente", 60, 10, 22, "quente");
    const frio = tom("frio", 60, 10, 20.5, "frio");
    const neutroAncora = tom("ancora", 60, 10, 21, "quente");
    // O frio está mais perto em cor, mas a Âncora é quente.
    const r = comTom(recomendarPorAncora(ancora(neutroAncora), linha([frio, quente])));
    expect(r.tom.id).toBe("quente");
    expect(r.alternativas[0]?.tom.id).toBe("frio");
    expect(r.alternativas[0]?.motivo).toBe("Se você prefere um subtom frio.");
  });

  it("Sem tom por cor distante dentro da faixa de profundidade", () => {
    const l = linha([tom("claro", 70, 10, 20), tom("escuro", 50, 10, 20)]);
    const r = recomendarPorAncora(ancora(tom("a", 60, 40, -10)), l);
    expect(r.tipo === "sem_tom" && r.motivo).toBe("cor_distante");
  });

  it("o limite do Sem tom é configurável", () => {
    const l = linha([tom("t", 60, 10, 20)]);
    const a = ancora(tom("a", 64, 10, 20));
    expect(recomendarPorAncora(a, l).tipo).toBe("tom");
    expect(recomendarPorAncora(a, l, { limiteSemTom: 1 }).tipo).toBe("sem_tom");
  });

  it("corrige o swatch antes de comparar com uma cor medida", () => {
    const medido = tom("medido", 61, 10, 20);
    const swatch: Tom = {
      ...tom("swatch", 70, 10, 20),
      cor: { lab: { l: 70, a: 10, b: 20 }, origem: "swatch", confianca: 0.9 },
    };
    expect(comTom(recomendarPorAncora(ancora(swatch), linha([medido]))).deltaE).toBeLessThan(1);
    // Sem o escurecimento, a mesma comparação passa do limite.
    expect(recomendarPorAncora(ancora(swatch), linha([medido]), { escurecimentoSwatch: 0 }).tipo).toBe("sem_tom");
  });

  it("dá no máximo 2 alternativas, só dentro do limite, com o motivo", () => {
    const l = linha([
      tom("t0", 60, 10, 20),
      tom("t1", 63, 10, 20),
      tom("t2", 57, 10, 20),
      tom("t3", 64, 10, 20),
      tom("longe", 80, 10, 20),
    ]);
    const r = comTom(recomendarPorAncora(ancora(tom("a", 60, 10, 20)), l));
    expect(r.tom.id).toBe("t0");
    expect(r.alternativas.map((a) => [a.tom.id, a.motivo])).toEqual([
      ["t1", "Se você prefere mais claro."],
      ["t2", "Se você prefere mais escuro."],
    ]);
  });

  it("recusa Linha sem Tons", () => {
    expect(() => recomendarPorAncora(ancora(tom("a", 60, 10, 20)), linha([]))).toThrow("linha_sem_tons");
  });
});

describe("Recomendação: Confiança", () => {
  const a = tom("a", 60, 10, 20, "neutro");

  it("alta com cor quase igual, Cores de referência confiáveis e mesmo Subtom", () => {
    expect(comTom(recomendarPorAncora(ancora(a), linha([tom("t", 61, 10, 20)]))).confianca).toBe("alta");
  });

  it("cai com a distância", () => {
    expect(comTom(recomendarPorAncora(ancora(a), linha([tom("t", 64, 10, 20)]))).confianca).toBe("media");
    expect(comTom(recomendarPorAncora(ancora(a), linha([tom("t", 66.5, 10, 20)]))).confianca).toBe("baixa");
  });

  it("cai com a confiança da Cor de referência, da Âncora ou do Tom", () => {
    expect(comTom(recomendarPorAncora(ancora(a), linha([tom("t", 61, 10, 20, "neutro", 0.5)]))).confianca).toBe(
      "media",
    );
    const ancoraIncerta = tom("a", 60, 10, 20, "neutro", 0.2);
    expect(comTom(recomendarPorAncora(ancora(ancoraIncerta), linha([tom("t", 61, 10, 20)]))).confianca).toBe("baixa");
  });

  it("cai quando o Subtom não é o mesmo", () => {
    expect(comTom(recomendarPorAncora(ancora(a), linha([tom("t", 61, 10, 20, "quente")]))).confianca).toBe("media");
    const frio = tom("a", 60, 10, 20, "frio");
    expect(comTom(recomendarPorAncora(ancora(frio), linha([tom("t", 61, 10, 20, "quente")]))).confianca).toBe("baixa");
  });
});

describe("Recomendação: determinístico", () => {
  const infallible = linhaPudding("infallible");
  const fitMe = linhaPudding("fitMe");

  it("mesma entrada, mesma saída", () => {
    for (const t of fitMe.tons) {
      const a = { nomeDaLinha: "Fit Me", tom: t };
      expect(recomendarPorAncora(a, infallible)).toEqual(recomendarPorAncora(a, infallible));
    }
  });

  it("não depende da ordem dos Tons na Linha", () => {
    const invertida = { ...infallible, tons: [...infallible.tons].reverse() };
    const embaralhada = {
      ...infallible,
      tons: [...infallible.tons].sort((x, y) => (x.nome.length % 7) - (y.nome.length % 7)),
    };
    for (const t of fitMe.tons) {
      const a = { nomeDaLinha: "Fit Me", tom: t };
      const esperado = recomendarPorAncora(a, infallible);
      expect(recomendarPorAncora(a, invertida)).toEqual(esperado);
      expect(recomendarPorAncora(a, embaralhada)).toEqual(esperado);
    }
  });

  it("desempata Tons de cor idêntica pelo id", () => {
    const l = linha([tom("b", 60, 10, 20), tom("a", 60, 10, 20)]);
    expect(comTom(recomendarPorAncora(ancora(tom("x", 60, 10, 20)), l)).tom.id).toBe("a");
  });
});
