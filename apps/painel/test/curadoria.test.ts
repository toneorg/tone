// Curadoria de cor no painel (issue #32): o formulário do Tom vira o corpo do PUT, a URL do swatch só
// passa se for https pública, a cor sai da imagem com a área em frações, e o cliente chama as rotas
// certas.
import type { RespostaLinhaDaCuradoria } from "@tone/contracts";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { conferirTom } from "../src/app/(painel)/admin/curadoria/formulario.ts";
import { criarClienteApi } from "../src/lib/cliente-api.ts";
import { corDoSwatch, corDosPixels, ipInterno, urlDeImagemAceita } from "../src/lib/swatch.ts";

const publico = async () => ["93.184.216.34"];

function formulario(campos: Record<string, string>) {
  const dados = new FormData();
  for (const [k, v] of Object.entries(campos)) dados.set(k, v);
  return dados;
}

const CAMPOS = {
  nome: " Bege Claro ",
  ean: "7899706201414",
  profundidade: "0,25",
  subtom: "quente",
  hex: "C8A080",
  origem: "swatch",
  confianca: "0,6",
  swatch_url: "https://cdn.loja.com.br/110.jpg",
};

describe("formulário do Tom", () => {
  it("vira o corpo do PUT: vírgula decimal, hex sem # e em caixa alta", () => {
    expect(conferirTom(formulario(CAMPOS))).toEqual({
      ok: true,
      corpo: {
        nome: "Bege Claro",
        ean: "7899706201414",
        profundidade: 0.25,
        subtom: "quente",
        cor: { hex: "#c8a080", origem: "swatch", confianca: 0.6 },
        swatch_url: "https://cdn.loja.com.br/110.jpg",
      },
    });
  });

  it("vazio vira nulo; sem hex, o Tom fica sem cor", () => {
    const r = conferirTom(
      formulario({ ...CAMPOS, nome: "", ean: "", profundidade: "", subtom: "", hex: "", swatch_url: "" }),
    );
    expect(r).toEqual({
      ok: true,
      corpo: { nome: null, ean: null, profundidade: null, subtom: null, cor: null, swatch_url: null },
    });
  });

  it("diz o campo do problema", () => {
    expect(conferirTom(formulario({ ...CAMPOS, profundidade: "2" }))).toEqual({
      ok: false,
      erro: "A Profundidade vai de 0 (mais clara) a 1 (mais escura).",
    });
    expect(conferirTom(formulario({ ...CAMPOS, profundidade: "meio" })).ok).toBe(false);
    expect(conferirTom(formulario({ ...CAMPOS, ean: "12 34" }))).toMatchObject({ ok: false, erro: /EAN/ });
    expect(conferirTom(formulario({ ...CAMPOS, confianca: "" }))).toMatchObject({ ok: false, erro: /hex/ });
    expect(conferirTom(formulario({ ...CAMPOS, swatch_url: "http://x.com/a.jpg" }))).toMatchObject({
      ok: false,
      erro: /https/,
    });
  });
});

describe("URL do swatch", () => {
  it("só https de site público", () => {
    expect(urlDeImagemAceita("https://epocacosmeticos.vteximg.com.br/arquivos/ids/1/a.jpg")).not.toBeNull();
    for (const ruim of [
      "http://cdn.loja.com.br/a.jpg",
      "https://localhost/a.jpg",
      "https://127.0.0.1/a.jpg",
      "https://[::1]/a.jpg",
      "https://metadata.internal/a.jpg",
      "https://intranet/a.jpg",
      "https://user:senha@cdn.loja.com.br/a.jpg",
      "https://cdn.loja.com.br:8443/a.jpg",
      "não é url",
    ]) {
      expect(urlDeImagemAceita(ruim), ruim).toBeNull();
    }
  });
});

/** Imagem 100×100 de fundo branco com um quadrado cor de base em (20,30)–(60,80). */
function swatch(): { dados: Uint8Array; largura: number; altura: number } {
  const largura = 100;
  const altura = 100;
  const dados = new Uint8Array(largura * altura * 4);
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      const i = (y * largura + x) * 4;
      const dentro = x >= 20 && x < 60 && y >= 30 && y < 80;
      dados.set(dentro ? [200, 160, 128, 255] : [250, 250, 250, 255], i);
    }
  }
  return { dados, largura, altura };
}

describe("IP interno", () => {
  it("privado, loopback, link-local, CGNAT, multicast, ULA e v4 mapeado em v6", () => {
    for (const ip of [
      "10.1.2.3",
      "127.0.0.1",
      "169.254.169.254",
      "172.20.0.1",
      "192.168.0.10",
      "100.64.0.1",
      "0.0.0.0",
      "224.0.0.1",
      "::1",
      "fd00::1",
      "fe80::1",
      "::ffff:10.0.0.1",
    ]) {
      expect(ipInterno(ip), ip).toBe(true);
    }
    for (const ip of ["93.184.216.34", "172.32.0.1", "2606:4700::1111"]) expect(ipInterno(ip), ip).toBe(false);
  });
});

describe("cor do swatch", () => {
  it("a área amostrada sai em frações da imagem", () => {
    const cor = corDosPixels(swatch());
    expect(cor?.hex).toBe("#c8a080");
    expect(cor?.area).toEqual({ x: 0.2, y: 0.3, largura: 0.4, altura: 0.5 });
    expect(cor?.soSwatch).toBe(true);
  });

  it("baixa a imagem, segue redirecionamento só para URL aceita e devolve a imagem lida", async () => {
    const { dados, largura, altura } = swatch();
    const png = await sharp(Buffer.from(dados), { raw: { width: largura, height: altura, channels: 4 } })
      .png()
      .toBuffer();
    const pedidos: string[] = [];
    const buscar = (async (url: URL | string) => {
      pedidos.push(String(url));
      if (String(url).includes("velha")) {
        return new Response(null, { status: 301, headers: { location: "https://cdn.loja.com.br/nova.png" } });
      }
      return new Response(new Uint8Array(png), { headers: { "content-type": "image/png" } });
    }) as typeof fetch;
    const r = await corDoSwatch("https://cdn.loja.com.br/velha.png", { buscar: buscar, resolver: publico });
    expect(r).toMatchObject({ hex: "#c8a080", imagem: "https://cdn.loja.com.br/nova.png" });
    expect(pedidos).toEqual(["https://cdn.loja.com.br/velha.png", "https://cdn.loja.com.br/nova.png"]);

    const paraDentro = (async () =>
      new Response(null, { status: 302, headers: { location: "https://169.254.169.254/x" } })) as typeof fetch;
    expect(await corDoSwatch("https://cdn.loja.com.br/a.png", { buscar: paraDentro, resolver: publico })).toBe(
      "url_invalida",
    );
    const html = (async () => new Response("<html>", { headers: { "content-type": "text/html" } })) as typeof fetch;
    expect(await corDoSwatch("https://cdn.loja.com.br/a.png", { buscar: html, resolver: publico })).toBe(
      "nao_e_imagem",
    );
    expect(await corDoSwatch("http://cdn.loja.com.br/a.png", { buscar: html, resolver: publico })).toBe("url_invalida");
    // Nome público que aponta para a rede interna: nem chega a pedir.
    const interno = async () => ["169.254.169.254"];
    expect(await corDoSwatch("https://cdn.loja.com.br/a.png", { buscar: html, resolver: interno })).toBe(
      "url_invalida",
    );
    const semLocation = (async () =>
      new Response(null, { status: 302, headers: { location: "http://[" } })) as typeof fetch;
    expect(await corDoSwatch("https://cdn.loja.com.br/a.png", { buscar: semLocation, resolver: publico })).toBe(
      "url_invalida",
    );
    const grande = (async () =>
      new Response(new Uint8Array(8 * 1024 * 1024 + 1), { headers: { "content-type": "image/png" } })) as typeof fetch;
    expect(await corDoSwatch("https://cdn.loja.com.br/a.png", { buscar: grande, resolver: publico })).toBe(
      "nao_e_imagem",
    );
  });
});

describe("cliente da Curadoria", () => {
  it("chama as rotas do Admin tone", async () => {
    const chamadas: { url: string; metodo: string; corpo?: unknown }[] = [];
    const linha: RespostaLinhaDaCuradoria = {
      linha: { id: crypto.randomUUID(), marca: "M", nome: "L", ativa: true, loja: null },
      tons: [],
    };
    const buscar = (async (url: string, init: RequestInit) => {
      chamadas.push({
        url,
        metodo: init.method ?? "GET",
        corpo: init.body ? JSON.parse(String(init.body)) : undefined,
      });
      const corpo = url.includes("/linhas/") || url.includes("/tons/") ? linha : { linhas: [] };
      return Response.json(corpo);
    }) as typeof fetch;
    const api = criarClienteApi({ urlApi: "https://api.tone.test/", token: "t", buscar });
    await api.curadoria.biblioteca();
    await api.curadoria.linhas("minha-loja");
    await api.curadoria.linha("abc");
    await api.curadoria.ativarLinha("abc", true);
    await api.curadoria.salvarTom("t1", {
      nome: null,
      ean: null,
      profundidade: null,
      subtom: null,
      cor: null,
      swatch_url: null,
    });
    expect(chamadas.map((c) => `${c.metodo} ${c.url}`)).toEqual([
      "GET https://api.tone.test/v1/painel/admin/curadoria/biblioteca",
      "GET https://api.tone.test/v1/painel/admin/curadoria/linhas?loja=minha-loja",
      "GET https://api.tone.test/v1/painel/admin/curadoria/linhas/abc",
      "PUT https://api.tone.test/v1/painel/admin/curadoria/linhas/abc",
      "PUT https://api.tone.test/v1/painel/admin/curadoria/tons/t1",
    ]);
    expect(chamadas[3]?.corpo).toEqual({ ativa: true });
  });
});
