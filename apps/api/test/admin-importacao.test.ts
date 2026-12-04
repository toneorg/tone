// Plano da importação de catálogo do Admin tone (issue #31), sem banco: Tons por código, marca
// padrão, cor do catálogo, Variante repetida e a URL que a API aceita buscar.
import type { LinhaPublicada, ProdutoBruto } from "@tone/catalog/servidor";
import { describe, expect, it } from "vitest";
import { type CatalogoLido, planoDeImportacao, urlDeCatalogoAceita } from "../src/admin/importacao.ts";

const variante = (externoId: string, produtoExternoId = "p1") => ({
  externoId,
  produtoExternoId,
  sku: `SKU-${externoId}`,
  ean: null,
  disponivel: externoId !== "v3",
  precoCentavos: 5990,
  url: "https://loja.test/products/base",
});

const tom = (rotulo: string, codigo: string, variantes: ReturnType<typeof variante>[], hex: string | null = null) => ({
  codigo,
  nome: rotulo.split(" - ")[1] ?? rotulo,
  rotulo,
  ean: "7890000000001",
  imagens: [{ url: "https://cdn.loja.test/swatch.jpg", rotulo: "" }],
  hexPublicado: hex,
  variantes,
});

const linha: LinhaPublicada = {
  nome: "Base Matte",
  marca: null,
  plataforma: "shopify",
  url: "https://loja.test/products/base",
  produtoExternoIds: ["p1"],
  tons: [
    tom("10 - Bege", "10", [variante("v1")], "#C8A080"),
    tom("10 - Bege Claro", "10", [variante("v2")]),
    tom("20 - Médio", "20", [variante("v3"), variante("v1")]),
  ],
};

const produto: ProdutoBruto = {
  externoId: "p1",
  titulo: "Base Matte",
  handle: "base-matte",
  url: "https://loja.test/products/base-matte",
  marca: null,
  tipo: "Base",
  variantes: [],
};

const lido: CatalogoLido = {
  produtosLidos: 1,
  linhas: [linha],
  produtos: new Map([["p1", produto]]),
  avisos: ["aviso da leitura"],
  ignorados: [],
};

describe("planoDeImportacao", () => {
  it("um Tom por código, marca da Loja quando o catálogo não diz, cor do hex publicado", () => {
    const plano = planoDeImportacao(lido, "Minha Marca");
    expect(plano.linhas).toHaveLength(1);
    const [l] = plano.linhas;
    expect(l).toMatchObject({ marca: "Minha Marca", nome: "Base Matte" });
    expect(l?.tons.map((t) => [t.codigo, t.nome, t.posicao, t.profundidade])).toEqual([
      ["10", "Bege", 0, 0],
      ["20", "Médio", 1, 1],
    ]);
    expect(l?.tons[0]).toMatchObject({
      hex: "#c8a080",
      cor_confianca: 0.8,
      swatch_url: "https://cdn.loja.test/swatch.jpg",
    });
    expect(l?.tons[0]?.lab_l).toBeGreaterThan(0);
    expect(l?.tons[1]).toMatchObject({ hex: null, lab_l: null });
    expect(plano.avisos).toEqual([
      "aviso da leitura",
      'Base Matte: "10 - Bege" e "10 - Bege Claro" viraram o mesmo Tom 10',
    ]);
  });

  it("Variante do rótulo repetido vai para o mesmo Tom; Variante repetida vale a primeira", () => {
    const plano = planoDeImportacao(lido, "Minha Marca");
    expect(plano.variantes.map((v) => [v.externo_id, v.codigo, v.em_estoque])).toEqual([
      ["v1", "10", true],
      ["v2", "10", true],
      ["v3", "20", false],
    ]);
    expect(plano.produtos).toEqual([
      {
        externo_id: "p1",
        handle: "base-matte",
        titulo: "Base Matte",
        marca: "Minha Marca",
        linha: "Base Matte",
        imagem_url: null,
      },
    ]);
  });
});

describe("urlDeCatalogoAceita", () => {
  it("só https com nome de domínio público", () => {
    expect(urlDeCatalogoAceita("https://loja.com.br/products.json")).toBe(true);
    expect(urlDeCatalogoAceita("https://loja.com.br/feed.xml")).toBe(true);
    for (const url of [
      "http://loja.com.br",
      "https://localhost/x",
      "https://127.0.0.1/x",
      "https://[::1]/x",
      "https://tone-api.internal/x",
      "https://loja.com.br:8443/x",
      "https://user:senha@loja.com.br/x",
      "https://intranet/x",
      "nao é url",
    ]) {
      expect(urlDeCatalogoAceita(url), url).toBe(false);
    }
  });
});
