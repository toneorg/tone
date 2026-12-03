// Ferramenta do Admin tone (#31): formulários → corpos da API e as rotas `/admin/*` do cliente.
import { describe, expect, it } from "vitest";
import { criarClienteApi, PRAZO_IMPORTACAO_MS } from "../src/lib/cliente-api.ts";
import {
  configDoFormulario,
  dominiosDoTexto,
  importacaoDoFormulario,
  mapeamentoDoFormulario,
  novaLojaDoFormulario,
} from "../src/lib/formulario-loja.ts";

const form = (campos: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.append(k, v);
  return f;
};

const loja = {
  nome: " Vizzela ",
  dominios: "https://www.Vizzela.com.br/produtos\nvizzela.myshopify.com, ",
  plataforma: "shopify",
  controle_pct: "15",
  faixa: "piloto",
  faixa_teto: "",
  seletor_botao: ".product-form",
  seletor_posicao: "",
  seletor_produto: "",
};

describe("formulários do Admin tone", () => {
  it("domínios aceitam URL colada, vírgula e quebra de linha", () => {
    expect(dominiosDoTexto("https://a.com.br/x?y\n b.com , c.com")).toEqual(["a.com.br", "b.com", "c.com"]);
  });

  it("nova Loja: slug minúsculo, teto vazio = sem teto, seletores vazios saem", () => {
    const r = novaLojaDoFormulario(form({ ...loja, slug: "Vizzela" }));
    expect(r.success && r.data).toEqual({
      slug: "vizzela",
      nome: "Vizzela",
      dominios: ["www.vizzela.com.br", "vizzela.myshopify.com"],
      plataforma: "shopify",
      controle_pct: 15,
      faixa: "piloto",
      faixa_teto: null,
      seletores: { botao: ".product-form" },
    });
    expect(novaLojaDoFormulario(form({ ...loja, slug: "x", controle_pct: "60" })).success).toBe(false);
    expect(novaLojaDoFormulario(form({ ...loja, slug: "loja-a", controle_pct: "abc" })).success).toBe(false);
  });

  it("configuração leva o status", () => {
    const r = configDoFormulario(form({ ...loja, status: "ativa", seletor_posicao: "antes" }));
    expect(r.success && r.data).toMatchObject({
      status: "ativa",
      seletores: { botao: ".product-form", posicao: "antes" },
    });
    expect(configDoFormulario(form({ ...loja, status: "publicada" })).success).toBe(false);
  });

  it("importação pela URL ou pela Admin API, com filtros opcionais", () => {
    expect(importacaoDoFormulario(form({ fonte: "url", url: "https://loja.com.br", plataforma: "" })).data).toEqual({
      fonte: "url",
      url: "https://loja.com.br",
    });
    expect(importacaoDoFormulario(form({ fonte: "url", url: "http://loja.com.br" })).success).toBe(false);
    expect(
      importacaoDoFormulario(form({ fonte: "shopify_admin", url: "ignorada", titulo: "base", tons_por_produto: "on" }))
        .data,
    ).toEqual({ fonte: "shopify_admin", titulo: "base", tons_por_produto: true });
  });

  it("mapeamento: Linha e um Tom por Variante (vazio = sem Tom)", () => {
    const linha = "6f1c1d1e-3c3a-4f43-9a5b-2a3f1b9d8e70";
    const v1 = "7f1c1d1e-3c3a-4f43-9a5b-2a3f1b9d8e71";
    const v2 = "8f1c1d1e-3c3a-4f43-9a5b-2a3f1b9d8e72";
    const r = mapeamentoDoFormulario(form({ linha, [`tom:${v1}`]: linha, [`tom:${v2}`]: "" }));
    expect(r.data).toEqual({
      linha,
      variantes: [
        { id: v1, tom: linha },
        { id: v2, tom: null },
      ],
    });
    expect(mapeamentoDoFormulario(form({ linha: "" })).data).toEqual({ linha: null, variantes: [] });
  });
});

describe("cliente das rotas do Admin tone", () => {
  it("chama /admin/* com a Loja na query; a importação tem prazo longo", async () => {
    const pedidos: { url: string; init: RequestInit }[] = [];
    const respostas = [
      new Response(JSON.stringify({ slug: "loja-a" }), { status: 201 }),
      new Response(null, { status: 204 }),
      new Response(
        JSON.stringify({
          produtos_lidos: 1,
          linhas: { total: 1, novos: 1 },
          tons: { total: 2, novos: 2 },
          produtos: { total: 1, novos: 1 },
          variantes: { total: 2, novos: 2 },
          avisos: [],
          ignorados: [],
        }),
      ),
    ];
    const buscar = (async (url: string, init: RequestInit) => {
      pedidos.push({ url, init });
      return respostas.shift() as Response;
    }) as unknown as typeof fetch;
    const api = criarClienteApi({ urlApi: "https://api.tone.test", token: "tok", buscar });

    expect(
      await api.admin.criarLoja({
        slug: "loja-a",
        nome: "A",
        dominios: [],
        plataforma: "outra",
        controle_pct: 15,
        faixa: "piloto",
        faixa_teto: null,
        seletores: {},
      }),
    ).toEqual({ slug: "loja-a" });
    await api.admin.ativarLinha("loja-a", "6f1c1d1e-3c3a-4f43-9a5b-2a3f1b9d8e70", true);
    const espiao = AbortSignal.timeout;
    let prazo = 0;
    AbortSignal.timeout = (ms: number) => {
      prazo = ms;
      return espiao(ms);
    };
    try {
      await api.admin.importar("loja-a", { fonte: "shopify_admin" });
    } finally {
      AbortSignal.timeout = espiao;
    }

    expect(pedidos.map((p) => [p.init.method, p.url])).toEqual([
      ["POST", "https://api.tone.test/v1/painel/admin/lojas"],
      ["PUT", "https://api.tone.test/v1/painel/admin/linhas/6f1c1d1e-3c3a-4f43-9a5b-2a3f1b9d8e70?loja=loja-a"],
      ["POST", "https://api.tone.test/v1/painel/admin/catalogo/importacao?loja=loja-a"],
    ]);
    expect(JSON.parse(String(pedidos[1]?.init.body))).toEqual({ ativa: true });
    expect(prazo).toBe(PRAZO_IMPORTACAO_MS);
  });
});
