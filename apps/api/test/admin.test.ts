// Ferramenta do Admin tone (issue #31) contra o banco de testes: Loja criada, configurada, catálogo
// importado (Shopify `products.json` de mentira), mapeada e publicada só pelas rotas do painel.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  RespostaCatalogo as EsquemaCatalogo,
  RespostaConfigDaLoja as EsquemaConfig,
  RespostaImportacaoDeCatalogo as EsquemaImportacao,
  RespostaLojasDoAdmin as EsquemaLojas,
  type RespostaCatalogo,
  type RespostaConfigDaLoja,
  type RespostaImportacaoDeCatalogo,
  type RespostaLojasDoAdmin,
} from "@tone/contracts";
import { Jwt } from "hono/utils/jwt";
import { afterAll, describe, expect, inject, it } from "vitest";
import { repositorioCatalogo } from "../src/admin/catalogo.ts";
import { repositorioImportacao } from "../src/admin/gravar-importacao.ts";
import { lerCatalogo, type PedidoDeLeitura } from "../src/admin/importacao.ts";
import { repositorioLojasDoAdmin } from "../src/admin/lojas.ts";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioDevolucoes } from "../src/devolucoes/repositorio.ts";
import { repositorioAcesso } from "../src/lojas/acesso.ts";
import { repositorioAparencia } from "../src/lojas/aparencia.ts";
import { repositorioEquipe } from "../src/lojas/equipe.ts";
import { repositorioInstalacao } from "../src/lojas/instalacao.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { repositorioTonsEAncoras } from "../src/lojas/tons-e-ancoras.ts";
import { repositorioUso } from "../src/lojas/uso.ts";
import { repositorioResultados } from "../src/resultados/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const SEGREDO_JWT = "segredo-jwt-de-teste-do-admin-com-mais-de-32";
const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const VIZZELA = readFileSync(
  join(
    import.meta.dirname,
    "..",
    "..",
    "..",
    "packages",
    "catalog",
    "test",
    "fixtures",
    "shopify-vizzela-products.json",
  ),
  "utf8",
);

/** A loja de mentira: `products.json` da Vizzela; `fora` simula a loja fora do ar. */
let lojaFora = false;
const pedidosDeLeitura: PedidoDeLeitura[] = [];
const buscar = async (url: string) => {
  if (lojaFora) throw new TypeError("fetch failed");
  return /\/products\.json\?/.test(url)
    ? new Response(VIZZELA, { headers: { "content-type": "application/json" } })
    : new Response("nao", { status: 404 });
};

const log = { info: () => {}, erro: () => {} };
/** Lojas que a configuração salva mandou esquecer no cache da API. */
const esquecidas: string[] = [];
const app = criarApp({
  log,
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
  painel: {
    sessao: verificadorSupabase({ segredo: SEGREDO_JWT }),
    acesso: repositorioAcesso(sql),
    equipe: repositorioEquipe(sql),
    resultados: repositorioResultados(sql, repositorioDevolucoes(sql)),
    tonsEAncoras: repositorioTonsEAncoras(sql),
    aparencia: repositorioAparencia(sql),
    instalacao: repositorioInstalacao(sql),
    uso: repositorioUso(sql),
    limite: new LimiteDeRequisicoes(10_000, 60_000),
    limiteConvite: new LimiteDeRequisicoes(10_000, 60_000),
    admin: {
      lojas: repositorioLojasDoAdmin(sql),
      catalogo: repositorioCatalogo(sql),
      importacao: repositorioImportacao(sql),
      lerCatalogo: (pedido) => {
        pedidosDeLeitura.push(pedido);
        return lerCatalogo(pedido, buscar);
      },
      tokenShopify: async () => "shpat_teste",
      urlApi: "https://api.tone.test/",
      aoSalvarConfig: (slug) => esquecidas.push(slug),
    },
    log,
  },
});

async function usuario({ admin = false, lojas = [] as string[] } = {}) {
  const id = randomUUID();
  await sql`insert into auth.users (id, email) values (${id}, ${`${id}@tone.test`})`;
  for (const l of lojas) await sql`insert into public.usuarios_loja (user_id, loja_id) values (${id}, ${l})`;
  if (admin) await sql`insert into public.admins_tone (user_id) values (${id})`;
  return Jwt.sign(
    { sub: id, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 600 },
    SEGREDO_JWT,
    "HS256",
  );
}

function pedir(token: string, caminho: string, init: { method?: string; corpo?: unknown } = {}) {
  const headers = new Headers({ authorization: `Bearer ${token}` });
  if (init.corpo !== undefined) headers.set("content-type", "application/json");
  return app.request(`/v1/painel/admin${caminho}`, {
    method: init.method ?? "GET",
    headers,
    body: init.corpo === undefined ? undefined : JSON.stringify(init.corpo),
  });
}

const novaLoja = (slug: string) => ({
  slug,
  nome: "Vizzela",
  dominios: ["Vizzela.com.br", "vizzela.myshopify.com"],
  plataforma: "shopify",
  controle_pct: 15,
  faixa: "piloto",
  faixa_teto: null,
  seletores: {},
});

describe("acesso", () => {
  it("só Admin tone entra; Lojista e sem sessão, não", async () => {
    const [l] = await sql<{ id: string }[]>`
      insert into public.lojas (slug, nome, plataforma) values ('admin-acesso', 'A', 'shopify') returning id`;
    const lojista = await usuario({ lojas: [l!.id] });
    expect((await pedir(lojista, "/lojas")).status).toBe(403);
    expect((await pedir(lojista, "/config?loja=admin-acesso")).status).toBe(403);
    expect((await app.request("/v1/painel/admin/lojas")).status).toBe(401);
  });
});

describe("GET /lojas", () => {
  it("lista todas, marca a demo e deixa ela fora do resumo", async () => {
    await sql`insert into public.lojas (slug, nome, plataforma, status) values ('demo', 'Demo', 'outra', 'ativa')
      on conflict (slug) do nothing`;
    const admin = await usuario({ admin: true });
    const res = await pedir(admin, "/lojas");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const corpo: RespostaLojasDoAdmin = EsquemaLojas.parse(await res.json());
    expect(corpo.lojas.find((l) => l.slug === "demo")).toMatchObject({ demo: true, produtos_no_ar: 0 });
    const ativasSemDemo = corpo.lojas.filter((l) => !l.demo && l.status === "ativa").length;
    expect(corpo.resumo.ativa).toBe(ativasSemDemo);
  });
});

describe("de criada a publicada só pelo painel", () => {
  it("cria, configura, importa, mapeia, liga a Linha e publica", async () => {
    const admin = await usuario({ admin: true });
    const slug = "admin-vizzela";

    // Criar: slug repetido é 409; corpo inválido, 400.
    expect((await pedir(admin, "/lojas", { method: "POST", corpo: novaLoja(slug) })).status).toBe(201);
    expect((await pedir(admin, "/lojas", { method: "POST", corpo: novaLoja(slug) })).status).toBe(409);
    expect(
      (await pedir(admin, "/lojas", { method: "POST", corpo: { ...novaLoja("x-1"), controle_pct: 80 } })).status,
    ).toBe(400);

    const config: RespostaConfigDaLoja = EsquemaConfig.parse(await (await pedir(admin, `/config?loja=${slug}`)).json());
    expect(config).toMatchObject({
      slug,
      script: `https://api.tone.test/l/${slug}.js`,
      shopify: null,
      config: { status: "onboarding", dominios: ["vizzela.com.br", "vizzela.myshopify.com"], controle_pct: 15 },
      catalogo: { linhas: 0, produtos: 0 },
    });

    // Importar: só a base vira Linha (corretivo e gel ficam fora); Linha nasce inativa.
    const imp = await pedir(admin, `/catalogo/importacao?loja=${slug}`, {
      method: "POST",
      corpo: { fonte: "url", url: "https://vizzela.com.br", plataforma: "shopify" },
    });
    expect(imp.status).toBe(200);
    const primeira: RespostaImportacaoDeCatalogo = EsquemaImportacao.parse(await imp.json());
    expect(primeira).toMatchObject({
      produtos_lidos: 3,
      linhas: { total: 1, novos: 1 },
      tons: { total: 18, novos: 18 },
      produtos: { total: 1, novos: 1 },
      variantes: { total: 18, novos: 18 },
    });

    let catalogo: RespostaCatalogo = EsquemaCatalogo.parse(await (await pedir(admin, `/catalogo?loja=${slug}`)).json());
    const [linha] = catalogo.linhas;
    const [produto] = catalogo.produtos;
    expect(linha).toMatchObject({ ativa: false, marca: "Vizzela" });
    expect(produto?.linha).toBe(linha?.id);
    expect(produto?.handle).toBe("base-liquida-fix-vizzela");
    expect(produto?.variantes.every((v) => v.tom !== null && v.rotulo?.startsWith("Cor "))).toBe(true);

    // Publicar sem produto no ar: 409. Ligar Linha sem cor: 409.
    const publicar = { ...config.config, status: "ativa" as const };
    expect((await pedir(admin, `/config?loja=${slug}`, { method: "PUT", corpo: publicar })).status).toBe(409);
    expect(
      (await pedir(admin, `/linhas/${linha?.id}?loja=${slug}`, { method: "PUT", corpo: { ativa: true } })).status,
    ).toBe(409);

    // Mapeamento manual: tirar o Tom de uma Variante; Tom de fora da Linha é 400.
    const [v1, v2] = produto?.variantes ?? [];
    const mapa = (tom: string | null) => ({ linha: linha?.id, variantes: [{ id: v1?.id, tom }] });
    expect(
      (await pedir(admin, `/produtos/${produto?.id}?loja=${slug}`, { method: "PUT", corpo: mapa(null) })).status,
    ).toBe(204);
    expect(
      (await pedir(admin, `/produtos/${produto?.id}?loja=${slug}`, { method: "PUT", corpo: mapa(randomUUID()) }))
        .status,
    ).toBe(400);
    expect(
      (await pedir(admin, `/produtos/${randomUUID()}?loja=${slug}`, { method: "PUT", corpo: mapa(null) })).status,
    ).toBe(404);

    // Importar de novo: nada novo, e o mapeamento manual fica (a Variante segue sem Tom).
    const segunda = EsquemaImportacao.parse(
      await (
        await pedir(admin, `/catalogo/importacao?loja=${slug}`, {
          method: "POST",
          corpo: { fonte: "url", url: "https://vizzela.com.br", plataforma: "shopify" },
        })
      ).json(),
    );
    expect(segunda.tons.novos + segunda.variantes.novos + segunda.linhas.novos).toBe(0);
    catalogo = EsquemaCatalogo.parse(await (await pedir(admin, `/catalogo?loja=${slug}`)).json());
    const variantes = catalogo.produtos[0]?.variantes ?? [];
    expect(variantes.find((v) => v.id === v1?.id)?.tom).toBeNull();
    expect(variantes.find((v) => v.id === v2?.id)?.tom).toBe(v2?.tom);

    // Curadoria de cor (#32) de mentira: um Tom com cor. Liga a Linha e publica.
    await sql`update public.tons set lab_l = 70, lab_a = 10, lab_b = 20, cor_origem = 'manual' where id = ${v2?.tom ?? ""}`;
    expect(
      (await pedir(admin, `/linhas/${linha?.id}?loja=${slug}`, { method: "PUT", corpo: { ativa: true } })).status,
    ).toBe(204);
    const publicada = await pedir(admin, `/config?loja=${slug}`, {
      method: "PUT",
      corpo: { ...publicar, seletores: { botao: ".product-form", posicao: "antes", produto: "" } },
    });
    expect(publicada.status).toBe(200);
    expect(esquecidas).toEqual([slug]);
    expect(EsquemaConfig.parse(await publicada.json())).toMatchObject({
      config: { status: "ativa", seletores: { botao: ".product-form", posicao: "antes" } },
      catalogo: { linhas_ativas: 1, produtos_no_ar: 1, tons_com_cor: 1, variantes_mapeadas: 17 },
    });

    // O runtime público agora acha o produto (o loader mostra o Botão).
    const [l] = await sql<{ id: string }[]>`select id from public.lojas where slug = ${slug}`;
    expect(await dadosRuntime(sql).linhaDoProduto(l!.id, { handle: "base-liquida-fix-vizzela" })).toBe(linha?.id);
  });
});

describe("POST /catalogo/importacao", () => {
  it("recusa URL interna, Shopify sem app instalado e loja fora do ar", async () => {
    const admin = await usuario({ admin: true });
    await pedir(admin, "/lojas", { method: "POST", corpo: novaLoja("admin-erros") });
    const importar = (corpo: unknown) =>
      pedir(admin, "/catalogo/importacao?loja=admin-erros", { method: "POST", corpo });

    expect((await importar({ fonte: "url", url: "https://localhost/products.json" })).status).toBe(400);
    expect((await importar({ fonte: "url", url: "https://10.0.0.1/products.json" })).status).toBe(400);
    expect((await importar({ fonte: "url", url: "http://loja.com.br" })).status).toBe(400);
    const semApp = await importar({ fonte: "shopify_admin" });
    expect(semApp.status).toBe(409);
    expect(await semApp.json()).toMatchObject({ erro: "shopify_nao_instalado" });

    lojaFora = true;
    try {
      const fora = await importar({ fonte: "url", url: "https://loja.com.br", plataforma: "shopify" });
      expect(fora.status).toBe(502);
      expect(await fora.json()).toMatchObject({ erro: "catalogo_indisponivel" });
    } finally {
      lojaFora = false;
    }
  });

  it("com o app instalado, lê pela Admin API do shop da Loja", async () => {
    const admin = await usuario({ admin: true });
    await pedir(admin, "/lojas", { method: "POST", corpo: novaLoja("admin-shopify") });
    await sql`
      insert into public.lojas_shopify (loja_id, shop, token_cifrado)
      select id, 'admin-shopify.myshopify.com', 'cifrado' from public.lojas where slug = 'admin-shopify'`;
    pedidosDeLeitura.length = 0;
    // A loja de mentira não responde à Admin API: basta ver que o pedido saiu com o shop e o token.
    lojaFora = true;
    try {
      await pedir(admin, "/catalogo/importacao?loja=admin-shopify", {
        method: "POST",
        corpo: { fonte: "shopify_admin" },
      });
    } finally {
      lojaFora = false;
    }
    expect(pedidosDeLeitura[0]?.fonte).toEqual({ shop: "admin-shopify.myshopify.com", token: "shpat_teste" });
  });
});
