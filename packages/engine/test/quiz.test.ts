import { describe, expect, it } from "vitest";
import {
  corNaPele,
  distribuicaoDeSubtom,
  type Linha,
  PERGUNTAS_DO_QUIZ,
  type RecomendacaoPorQuiz,
  type RespostasDoQuiz,
  recomendarPorQuiz,
  sanitizarRespostas,
  type Tom,
} from "../src/index.ts";
import { linhaPudding } from "./pudding.ts";

const fitMe = linhaPudding("fitMe");
const linhas = [fitMe, linhaPudding("infallible"), linhaPudding("colorStayLight")];

function tons(r: RecomendacaoPorQuiz): [Tom, Tom] {
  if (r.tipo !== "tons") throw new Error(`esperava dois Tons, veio ${r.tipo}: ${r.porque}`);
  return r.tons;
}

/** Todas as combinações de respostas, inclusive pergunta pulada. */
function todasAsRespostas(): RespostasDoQuiz[] {
  let combinacoes: Record<string, string | undefined>[] = [{}];
  for (const p of PERGUNTAS_DO_QUIZ) {
    const valores = [undefined, ...p.opcoes.map((o) => o.valor)];
    combinacoes = combinacoes.flatMap((c) => valores.map((v) => ({ ...c, [p.id]: v })));
  }
  return combinacoes as RespostasDoQuiz[];
}

const claridade = (t: Tom) => corNaPele(t.cor).l;

describe("perguntas do Quiz", () => {
  it("são no máximo 5, todas com 'não sei'", () => {
    expect(PERGUNTAS_DO_QUIZ.length).toBeLessThanOrEqual(5);
    for (const p of PERGUNTAS_DO_QUIZ) {
      expect(p.opcoes.some((o) => o.valor === "nao_sei" && o.rotulo === "Não sei")).toBe(true);
      expect(new Set(p.opcoes.map((o) => o.valor)).size).toBe(p.opcoes.length);
    }
  });

  it("nenhuma usa escala ou cor de pele: só texto, sem cor, sem tom de pele, sem foto", () => {
    const proibido = /tom de pele|cor d[ae] (sua )?pele|escala|monk|fitzpatrick|foto|selfie|câmera|#[0-9a-f]{3,6}\b/i;
    for (const p of PERGUNTAS_DO_QUIZ) {
      expect(Object.keys(p).sort()).toEqual(p.ajuda ? ["ajuda", "id", "opcoes", "titulo"] : ["id", "opcoes", "titulo"]);
      for (const texto of [p.titulo, p.ajuda ?? "", ...p.opcoes.flatMap((o) => [o.rotulo, o.dica ?? ""])]) {
        expect(texto).not.toMatch(proibido);
      }
      for (const o of p.opcoes) expect(Object.keys(o).every((k) => ["valor", "rotulo", "dica"].includes(k))).toBe(true);
    }
  });

  it("descarta respostas mal formadas", () => {
    expect(
      sanitizarRespostas({ sol: "queima", joias: "cobre", cobertura: 3, extra: "<script>", basesFicam: "nao_sei" }),
    ).toEqual({ sol: "queima", basesFicam: "nao_sei" });
    expect(sanitizarRespostas(null)).toEqual({});
    expect(sanitizarRespostas("sol")).toEqual({});
  });
});

describe("Quiz → 2 Tons", () => {
  it("sempre devolve exatamente 2 Tons diferentes com Confiança baixa, ou Sem tom", () => {
    const combinacoes = todasAsRespostas();
    expect(combinacoes.length).toBe(6 * 5 * 6 * 6 * 5);
    for (const linha of linhas) {
      let semTom = 0;
      for (const respostas of combinacoes) {
        const r = recomendarPorQuiz(respostas, linha);
        if (r.tipo === "sem_tom") {
          semTom++;
          continue;
        }
        expect(r.tons).toHaveLength(2);
        expect(r.tons[0].id).not.toBe(r.tons[1].id);
        expect(r.confianca).toBe("baixa");
        expect(r.porque).toMatch(/^Pelas suas respostas, o .+ e o .+ são os mais prováveis nesta base/);
      }
      // Linhas reais e amplas: Sem tom é exceção, não a regra.
      expect(semTom / combinacoes.length).toBeLessThan(linha.tons.length > 10 ? 0.01 : 0.3);
    }
  });

  it("com 'não sei' em tudo, ou nada respondido, nunca dá Sem tom", () => {
    const naoSei: RespostasDoQuiz = { sol: "nao_sei", joias: "nao_sei", basesFicam: "nao_sei" };
    for (const linha of linhas) {
      expect(recomendarPorQuiz(naoSei, linha).tipo).toBe("tons");
      expect(recomendarPorQuiz({}, linha).tipo).toBe("tons");
    }
  });

  it("a reação ao sol ordena a profundidade", () => {
    const media = (sol: RespostasDoQuiz["sol"]) => {
      const [a, b] = tons(recomendarPorQuiz({ sol }, fitMe));
      return (claridade(a) + claridade(b)) / 2;
    };
    const ordem = (["queima", "queima_e_bronzeia", "bronzeia", "quase_nunca_queima"] as const).map(media);
    expect([...ordem].sort((x, y) => y - x)).toEqual(ordem);
  });

  it("'bases ficam claras' puxa para mais escuro, e 'escuras' para mais claro", () => {
    const l = (basesFicam: RespostasDoQuiz["basesFicam"]) =>
      claridade(tons(recomendarPorQuiz({ sol: "bronzeia", basesFicam }, fitMe))[0]);
    expect(l("claras")).toBeLessThan(l("nao_sei"));
    expect(l("escuras")).toBeGreaterThan(l("nao_sei"));
  });

  it("joias douradas puxam para quente, prateadas para frio", () => {
    expect(distribuicaoDeSubtom({ joias: "douradas" }).quente).toBeGreaterThan(distribuicaoDeSubtom({}).quente);
    expect(distribuicaoDeSubtom({ joias: "prateadas" }).frio).toBeGreaterThan(distribuicaoDeSubtom({}).frio);
    const soma = Object.values(distribuicaoDeSubtom({ joias: "as_duas", sol: "bronzeia" })).reduce((a, b) => a + b);
    expect(soma).toBeCloseTo(1, 12);
  });

  it("com Subtons diferentes na Linha, escolhe pelo Subtom provável e diz no porquê", () => {
    const tom = (id: string, l: number, subtom: Tom["subtom"]): Tom => ({
      id,
      codigo: id,
      nome: id,
      profundidade: 0,
      subtom,
      cor: { lab: { l, a: 10, b: 20 }, origem: "medicao", confianca: 0.9 },
    });
    const linha: Linha = {
      id: "l",
      nome: "Linha",
      tons: [tom("60F", 60, "frio"), tom("61F", 61, "frio"), tom("60Q", 60, "quente"), tom("61Q", 61, "quente")],
    };
    const r = recomendarPorQuiz({ sol: "bronzeia", joias: "douradas" }, linha);
    expect(tons(r).map((t) => t.id)).toEqual(["60Q", "61Q"]);
    expect(r.porque).toBe(
      "Pelas suas respostas, o 60Q e o 61Q são os mais prováveis nesta base, os dois de subtom quente.",
    );
  });

  it("Sem tom quando nenhum Tom cai na faixa", () => {
    const tom = (id: string, l: number): Tom => ({
      id,
      codigo: id,
      nome: id,
      profundidade: 0,
      subtom: "neutro",
      cor: { lab: { l, a: 10, b: 20 }, origem: "medicao", confianca: 0.9 },
    });
    const escura: Linha = { id: "e", nome: "Escura", tons: [tom("a", 30), tom("b", 35)] };
    const clara: Linha = { id: "c", nome: "Clara", tons: [tom("a", 85), tom("b", 88)] };
    expect(recomendarPorQuiz({ sol: "queima" }, escura)).toEqual({
      tipo: "sem_tom",
      motivo: "linha_toda_mais_escura",
      porque: "Pelas suas respostas, esta base não tem um tom para você: os tons dela são mais escuros.",
    });
    const r = recomendarPorQuiz({ sol: "quase_nunca_queima" }, clara);
    expect(r.tipo === "sem_tom" && r.motivo).toBe("linha_toda_mais_clara");
  });

  it("um buraco na cartela não é Sem tom: com Tons dos dois lados da faixa, vêm os mais próximos", () => {
    const tom = (id: string, l: number): Tom => ({
      id,
      codigo: id,
      nome: id,
      profundidade: 0,
      subtom: "neutro",
      cor: { lab: { l, a: 10, b: 20 }, origem: "medicao", confianca: 0.9 },
    });
    const comBuraco: Linha = { id: "b", nome: "Com buraco", tons: [tom("claro", 92), tom("escuro", 40), tom("x", 20)] };
    const r = recomendarPorQuiz({ sol: "queima_e_bronzeia" }, comBuraco);
    expect(tons(r).map((t) => t.id)).toEqual(["claro", "escuro"]);
  });

  it("é determinístico e não depende da ordem dos Tons", () => {
    const respostas: RespostasDoQuiz = { sol: "bronzeia", joias: "as_duas", basesFicam: "alaranjadas" };
    const invertida = { ...fitMe, tons: [...fitMe.tons].reverse() };
    expect(recomendarPorQuiz(respostas, invertida)).toEqual(recomendarPorQuiz(respostas, fitMe));
  });

  it("Linha com um Tom só dá Sem tom, sem lançar erro", () => {
    const r = recomendarPorQuiz({ sol: "bronzeia" }, { ...fitMe, tons: fitMe.tons.slice(0, 1) });
    expect(r).toEqual({ tipo: "sem_tom", motivo: "linha_com_um_tom", porque: expect.stringContaining("um tom só") });
  });

  it("recusa Linha sem Tons", () => {
    expect(() => recomendarPorQuiz({}, { ...fitMe, tons: [] })).toThrow("linha_sem_tons");
  });
});
