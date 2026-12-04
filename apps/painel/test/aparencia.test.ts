// Aparência e instalação no painel (issue #30): o formulário vira o corpo do PUT, a validação diz o
// problema em frase, o cliente chama as rotas certas e o consumo da Faixa sai em pt-BR.
import type { RespostaAparencia, RespostaUso } from "@tone/contracts";
import { describe, expect, it } from "vitest";
import { FALTA_CONTRASTE, FONTE_GOOGLE_INVALIDA, FONTE_INVALIDA } from "../src/app/(painel)/[loja]/aparencia/campos.ts";
import { consumoDoMes, formatarMes } from "../src/app/(painel)/[loja]/aparencia/formatar.ts";
import { aparenciaDoFormulario, conferirAparencia } from "../src/app/(painel)/[loja]/aparencia/formulario.ts";
import { criarClienteApi } from "../src/lib/cliente-api.ts";

function formulario(campos: Record<string, string>) {
  const dados = new FormData();
  for (const [k, v] of Object.entries(campos)) dados.set(k, v);
  return dados;
}

const CAMPOS = {
  cor_primaria: "#7a1f3d",
  cor_texto_primaria: "#ffffff",
  fonte: "",
  raio_px: "12",
  posicao: "antes",
  texto_botao: " Ache seu tom ",
  texto_selo: "",
};

describe("formulário de Aparência", () => {
  it("vira o corpo do PUT, com texto vazio fora", () => {
    const a = aparenciaDoFormulario(formulario(CAMPOS));
    expect(a).toMatchObject({ cor_primaria: "#7a1f3d", raio_px: 12, posicao: "antes", fonte: "" });
    const r = conferirAparencia(a);
    expect(r.ok).toBe(true);
  });

  it("diz em frase o que falta: contraste, fonte, o resto", () => {
    const conferir = (extra: Record<string, string>) =>
      conferirAparencia(aparenciaDoFormulario(formulario({ ...CAMPOS, ...extra })));
    expect(conferir({ cor_texto_primaria: "#8a8a8a" })).toEqual({ ok: false, erro: FALTA_CONTRASTE });
    expect(conferir({ fonte: "Arial; x" })).toEqual({ ok: false, erro: FONTE_INVALIDA });
    expect(conferir({ fonte_google: "Fonte Inventada" })).toEqual({ ok: false, erro: FONTE_GOOGLE_INVALIDA });
    expect(conferir({ fonte_google: "Playfair Display" })).toMatchObject({
      ok: true,
      corpo: { fonte_google: "Playfair Display" },
    });
    expect(conferir({ raio_px: "abc" })).toMatchObject({ ok: false });
    expect(conferir({ posicao: "" })).toMatchObject({ ok: false });
  });
});

describe("consumo da Faixa", () => {
  const uso = (atual: number, teto: number | null, faixa = "essencial"): RespostaUso => ({
    faixa,
    teto,
    meses: [{ mes: "2026-12", recomendacoes_cobradas: atual }],
  });

  it("com teto: fração e frase; passou do teto: avisa", () => {
    expect(consumoDoMes(uso(1500, 2000))).toEqual({
      fracao: 0.75,
      frase: "1.500 Recomendações cobradas de 2.000 da Faixa essencial neste mês.",
    });
    expect(consumoDoMes(uso(2100, 2000)).frase).toMatch(/Passou do teto/);
  });

  it("Piloto: sem teto e sem barra", () => {
    expect(consumoDoMes(uso(1, null, "piloto"))).toEqual({
      fracao: null,
      frase: "1 Recomendação cobrada neste mês, sem teto no Piloto.",
    });
  });

  it("mês por extenso", () => {
    expect(formatarMes("2026-12")).toBe("dezembro de 2026");
  });
});

describe("cliente da API", () => {
  it("lê e salva a Aparência com a Loja na query; lê instalação e uso", async () => {
    const aparencia: RespostaAparencia["aparencia"] = {
      cor_primaria: "#292420",
      cor_texto_primaria: "#ffffff",
      fonte: null,
      fonte_google: null,
      raio_px: 8,
      textos: {},
      posicao: "depois",
      fotos_das_ancoras: false,
    };
    const pedidos: { url: string; init: RequestInit }[] = [];
    const respostas = [
      { aparencia },
      { aparencia },
      { faixa: "piloto", teto: null, meses: [{ mes: "2026-12", recomendacoes_cobradas: 0 }] },
    ];
    const buscar = (async (url: string, init: RequestInit) => {
      pedidos.push({ url, init });
      return new Response(JSON.stringify(respostas.shift()), { status: 200 });
    }) as unknown as typeof fetch;
    const api = criarClienteApi({ urlApi: "https://api.tone.test", token: "tok", buscar });

    expect(await api.aparencia("minha-loja")).toEqual({ aparencia });
    await api.salvarAparencia("minha-loja", aparencia);
    await api.uso("minha-loja");
    expect(pedidos.map((p) => [p.init.method, p.url])).toEqual([
      ["GET", "https://api.tone.test/v1/painel/aparencia?loja=minha-loja"],
      ["PUT", "https://api.tone.test/v1/painel/aparencia?loja=minha-loja"],
      ["GET", "https://api.tone.test/v1/painel/uso?loja=minha-loja"],
    ]);
    expect(JSON.parse(String(pedidos[1]?.init.body))).toEqual(aparencia);
  });
});
