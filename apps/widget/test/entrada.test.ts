import { contraste } from "@tone/contracts/tema";
import { describe, expect, it, vi } from "vitest";
import { criarApi, ErroApi } from "../src/api.ts";
import { falhaDa, SEM_CONEXAO } from "../src/erros.ts";
import { lerParametros } from "../src/parametros.ts";
import { aplicarNoDocumento, aplicarTema, TEMA_PADRAO, variaveisDoTema } from "../src/tema.ts";

const TEMA_DO_TESTE = { cor_primaria: "#7a1f3d", cor_texto_primaria: "#ffffff", fonte: null, raio_px: 8, textos: {} };

import { lerTextos, TEXTOS_PADRAO } from "../src/textos.ts";

const LINHA = "0b7c1f7e-2a4b-4c55-9d1e-3f2a1b0c9d8e";
const P = { loja: "loja-teste", visitante: "visitante_123", linha: LINHA };

describe("parâmetros da URL", () => {
  it("aceita os quatro, com `cliente` opcional", () => {
    expect(lerParametros(`?loja=loja-teste&visitante=visitante_123&linha=${LINHA}`)).toEqual(P);
    expect(lerParametros(`?loja=loja-teste&visitante=visitante_123&linha=${LINHA}&cliente=gid:1`)).toEqual({
      ...P,
      cliente: "gid:1",
    });
  });

  it("recusa o que foge da regra", () => {
    expect(lerParametros(`?visitante=visitante_123&linha=${LINHA}`)).toBeNull();
    expect(lerParametros(`?loja=Loja&visitante=visitante_123&linha=${LINHA}`)).toBeNull();
    expect(lerParametros(`?loja=loja-teste&visitante=curto&linha=${LINHA}`)).toBeNull();
    expect(lerParametros("?loja=loja-teste&visitante=visitante_123&linha=nao-uuid")).toBeNull();
    expect(lerParametros(`?loja=loja-teste&visitante=visitante_123&linha=${LINHA}&cliente=<x>`)).toBeNull();
  });
});

describe("tema da Loja", () => {
  it("usa o tema quando é válido", () => {
    expect(
      aplicarTema({ cor_primaria: "#7a1f3d", cor_texto_primaria: "#ffffff", fonte: "Lato", raio_px: 20, textos: {} }),
    ).toEqual({ cor: "#7a1f3d", corTexto: "#ffffff", fonte: "Lato", fonteGoogle: null, raio: 20 });
  });

  it("fonte do Google: vai na frente da fonte da página, e a folha vem da API uma vez", () => {
    const t = aplicarTema({
      cor_primaria: "#7a1f3d",
      cor_texto_primaria: "#ffffff",
      fonte: "Lato",
      fonte_google: "Playfair Display",
      raio_px: 20,
      textos: {},
    });
    expect(variaveisDoTema(t)["--fonte"]).toBe('"Playfair Display", Lato, system-ui, sans-serif');
    // Os testes do Widget rodam sem DOM: um documento mínimo basta.
    const links: { rel?: string; href?: string }[] = [];
    const doc = {
      documentElement: { style: { setProperty: () => {} } },
      head: { appendChild: (l: { rel?: string; href?: string }) => links.push(l) },
      querySelector: () => links[0] ?? null,
      createElement: () => ({ setAttribute: () => {} }),
    } as unknown as Document;
    aplicarNoDocumento(t, "https://api.tone.test", doc);
    aplicarNoDocumento(t, "https://api.tone.test", doc);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatchObject({
      rel: "stylesheet",
      href: "https://api.tone.test/fontes/css?familia=Playfair%20Display",
    });
    expect(aplicarTema({ ...TEMA_DO_TESTE, fonte_google: "x;}body{display:none" }).fonteGoogle).toBeNull();
  });

  it("descarta valor que poderia virar CSS arbitrário", () => {
    const t = aplicarTema({
      cor_primaria: "red;background:url(x)",
      cor_texto_primaria: "#fff",
      fonte: "x;}body{display:none",
      raio_px: 999,
      textos: {},
    });
    expect(t).toEqual({ ...TEMA_PADRAO, corTexto: "#fff", raio: 24 });
  });

  it("troca o texto do botão quando o contraste não chega a 4,5:1", () => {
    const t = aplicarTema({
      cor_primaria: "#f7c6d9",
      cor_texto_primaria: "#ffffff",
      fonte: null,
      raio_px: 8,
      textos: {},
    });
    expect(t.corTexto).toBe("#000000");
    expect(contraste(t.cor, t.corTexto)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("textos da Loja", () => {
  it("troca só chaves conhecidas, não vazias e com link https", () => {
    const t = lerTextos({
      botao_comecar: "Achar meu tom",
      outra: "x",
      titulo_inicio: "  ",
      politica_url: "javascript:alert(1)",
    });
    expect(t).toEqual({ ...TEXTOS_PADRAO, botao_comecar: "Achar meu tom" });
  });
});

describe("cliente da API", () => {
  const resposta = (status: number, corpo?: unknown) =>
    new Response(corpo === undefined ? null : JSON.stringify(corpo), { status });

  it("monta o pedido de Recomendação com consentimento e cliente", async () => {
    const fetcher = vi.fn(async () => resposta(201, { id: "r" }));
    const api = criarApi("https://api.exemplo/", { ...P, cliente: "c1" }, fetcher as unknown as typeof fetch);
    await api.recomendar({ tipo: "ancora", tom: LINHA }, true);
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.exemplo/v1/lojas/loja-teste/recomendacoes");
    expect(JSON.parse(init.body as string)).toEqual({
      visitante: "visitante_123",
      cliente: "c1",
      linha: LINHA,
      consentimento: true,
      entrada: { tipo: "ancora", tom: LINHA },
    });
  });

  it("traz o código de `{ erro }` e trata 204", async () => {
    const api = criarApi("https://api.exemplo", P, (async () =>
      resposta(404, { erro: "perfil_nao_encontrado", request_id: "x" })) as unknown as typeof fetch);
    await expect(api.recomendar({ tipo: "perfil" }, true)).rejects.toMatchObject({ codigo: "perfil_nao_encontrado" });
    const apagar = criarApi("https://api.exemplo", P, (async () => resposta(204)) as unknown as typeof fetch);
    await expect(apagar.apagarPerfil()).resolves.toBeUndefined();
  });

  it("sem rede vira `sem_conexao`, e a mensagem não mostra código", async () => {
    const api = criarApi("https://api.exemplo", P, (async () => {
      throw new TypeError("offline");
    }) as unknown as typeof fetch);
    const erro = await api.ancoras("fit").catch((e) => e);
    expect(erro).toBeInstanceOf(ErroApi);
    expect(falhaDa(erro)).toEqual({ mensagem: SEM_CONEXAO, acao: "repetir" });
    expect(falhaDa(new ErroApi("linha_nao_encontrada", 404)).acao).toBeNull();
    expect(falhaDa(new ErroApi("ancora_nao_encontrada", 404)).acao).toBe("escolher_outra");
  });
});

describe("nomeDoTom", () => {
  it("nome igual ao código sai uma vez; nome diferente vem depois do código", async () => {
    const { nomeDoTom } = await import("../src/ui.tsx");
    expect(nomeDoTom({ codigo: "225N", nome: "225N" })).toBe("225N");
    expect(nomeDoTom({ codigo: "110", nome: " 110 " })).toBe("110");
    expect(nomeDoTom({ codigo: "230", nome: "Bege médio" })).toBe("230 Bege médio");
    expect(nomeDoTom({ codigo: "01", nome: null })).toBe("01");
  });
});
