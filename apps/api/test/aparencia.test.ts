// Aparência e instalação no painel (issue #30) contra o banco de testes: ler e salvar a Aparência
// (sem perder o que é do Admin tone), contrato do PUT, cache do loader, status da instalação e
// consumo da Faixa.
import { randomUUID } from "node:crypto";
import type { CorpoAparencia, RespostaAparencia, RespostaInstalacao, RespostaUso } from "@tone/contracts";
import { Jwt } from "hono/utils/jwt";
import { afterAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioDevolucoes } from "../src/devolucoes/repositorio.ts";
import { repositorioAcesso } from "../src/lojas/acesso.ts";
import { aparenciaDoPainel, repositorioAparencia, temaDaAparencia } from "../src/lojas/aparencia.ts";
import { repositorioEquipe } from "../src/lojas/equipe.ts";
import { repositorioInstalacao } from "../src/lojas/instalacao.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { repositorioTonsEAncoras } from "../src/lojas/tons-e-ancoras.ts";
import { repositorioUso } from "../src/lojas/uso.ts";
import { repositorioResultados } from "../src/resultados/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const SEGREDO_JWT = "segredo-jwt-de-teste-da-aparencia-com-mais-de-32";
const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const log = { info: () => {}, erro: () => {} };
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
    urlApi: "https://api.tone.test/",
    aoSalvarAparencia: (slug) => esquecidas.push(slug),
    limite: new LimiteDeRequisicoes(10_000, 60_000),
    limiteConvite: new LimiteDeRequisicoes(10_000, 60_000),
    log,
  },
});

type Json = Parameters<typeof sql.json>[0];

async function criarLoja(slug: string, extra: { aparencia?: Json; seletores?: Json } = {}) {
  const [l] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, plataforma, aparencia, seletores)
    values (${slug}, ${slug}, 'shopify', ${sql.json(extra.aparencia ?? {})}, ${sql.json(extra.seletores ?? {})})
    returning id`;
  return l!.id;
}

async function lojista(lojas: string[]) {
  const id = randomUUID();
  await sql`insert into auth.users (id, email) values (${id}, ${`${id}@tone.test`})`;
  for (const l of lojas) await sql`insert into public.usuarios_loja (user_id, loja_id) values (${id}, ${l})`;
  const exp = Math.floor(Date.now() / 1000) + 600;
  return Jwt.sign({ sub: id, role: "authenticated", aud: "authenticated", exp }, SEGREDO_JWT, "HS256");
}

function pedir(token: string, caminho: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${token}`);
  if (init.body) headers.set("content-type", "application/json");
  return app.request(`/v1/painel${caminho}`, { ...init, headers });
}

const salvar = (token: string, slug: string, corpo: unknown) =>
  pedir(token, `/aparencia?loja=${slug}`, { method: "PUT", body: JSON.stringify(corpo) });

const VALIDA: CorpoAparencia = {
  cor_primaria: "#7A1F3D",
  cor_texto_primaria: "#FFFFFF",
  fonte: "  'Host Grotesk', sans-serif ",
  fonte_google: " Playfair Display ",
  raio_px: 16,
  textos: { botao: " Ache seu tom ", selo: "", lead_inicio: "Leva um minuto." },
  posicao: "antes",
};

describe("GET|PUT /v1/painel/aparencia", () => {
  it("Loja nova lê o tema padrão, com o Botão depois do botão de compra", async () => {
    const slug = "ap-nova";
    const token = await lojista([await criarLoja(slug)]);
    const res = await pedir(token, `/aparencia?loja=${slug}`);
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual<RespostaAparencia>({
      aparencia: {
        cor_primaria: "#292420",
        cor_texto_primaria: "#ffffff",
        fonte: null,
        fonte_google: null,
        raio_px: 8,
        textos: {},
        posicao: "depois",
        fotos_das_ancoras: false,
      },
    });
  });

  it("salva, normaliza e mantém os textos e seletores do Admin tone; o loader vê o tema novo", async () => {
    const slug = "ap-salva";
    const loja = await criarLoja(slug, {
      aparencia: { textos: { consentimento: "Texto do Admin", botao: "Antigo" }, outra: 1 },
      seletores: { botao: "form.produto", produto: "#p" },
    });
    const token = await lojista([loja]);

    const res = await salvar(token, slug, VALIDA);
    expect(res.status).toBe(200);
    const esperada: RespostaAparencia = {
      aparencia: {
        cor_primaria: "#7a1f3d",
        cor_texto_primaria: "#ffffff",
        fonte: "'Host Grotesk', sans-serif",
        fonte_google: "Playfair Display",
        raio_px: 16,
        textos: { botao: "Ache seu tom", lead_inicio: "Leva um minuto." },
        posicao: "antes",
        fotos_das_ancoras: false,
      },
    };
    expect(await res.json()).toEqual(esperada);
    expect(await (await pedir(token, `/aparencia?loja=${slug}`)).json()).toEqual(esperada);
    expect(esquecidas).toContain(slug);

    const [l] = await sql<{ aparencia: Record<string, unknown>; seletores: unknown }[]>`
      select aparencia, seletores from public.lojas where id = ${loja}`;
    expect(l!.seletores).toEqual({ botao: "form.produto", produto: "#p", posicao: "antes" });
    expect(l!.aparencia.outra).toBe(1);
    expect(temaDaAparencia(l!.aparencia)).toEqual({
      cor_primaria: "#7a1f3d",
      cor_texto_primaria: "#ffffff",
      fonte: "'Host Grotesk', sans-serif",
      fonte_google: "Playfair Display",
      raio_px: 16,
      textos: { consentimento: "Texto do Admin", botao: "Ache seu tom", lead_inicio: "Leva um minuto." },
      fotos_das_ancoras: false,
    });

    // Fotos das Âncoras (G37): ligar fica salvo; sem o campo (painel de antes dele), fica como está.
    expect((await salvar(token, slug, { ...VALIDA, fotos_das_ancoras: true })).status).toBe(200);
    expect(
      ((await (await pedir(token, `/aparencia?loja=${slug}`)).json()) as RespostaAparencia).aparencia.fotos_das_ancoras,
    ).toBe(true);
    const { fotos_das_ancoras: __, ...semFotos } = { ...VALIDA, fotos_das_ancoras: true };
    expect((await salvar(token, slug, semFotos)).status).toBe(200);
    expect(
      ((await (await pedir(token, `/aparencia?loja=${slug}`)).json()) as RespostaAparencia).aparencia.fotos_das_ancoras,
    ).toBe(true);

    // Sem `fonte_google` (painel de antes do campo), a família salva fica.
    const { fonte_google: _, ...semGoogle } = VALIDA;
    expect((await salvar(token, slug, semGoogle)).status).toBe(200);
    const [mantida] = await sql<{ aparencia: { fonte_google: unknown } }[]>`
      select aparencia from public.lojas where id = ${loja}`;
    expect(mantida!.aparencia.fonte_google).toBe("Playfair Display");

    // Apagar um texto volta ao padrão; o do Admin fica.
    await salvar(token, slug, { ...VALIDA, fonte: null, fonte_google: "", textos: {} });
    const [depois] = await sql<{ aparencia: { textos: unknown; fonte: unknown; fonte_google: unknown } }[]>`
      select aparencia from public.lojas where id = ${loja}`;
    expect(depois!.aparencia.textos).toEqual({ consentimento: "Texto do Admin" });
    expect(depois!.aparencia.fonte).toBeNull();
    expect(depois!.aparencia.fonte_google).toBeNull();
  });

  it("recusa o que sai do contrato, sem gravar nada", async () => {
    const slug = "ap-recusa";
    const loja = await criarLoja(slug);
    const token = await lojista([loja]);
    const ruins: unknown[] = [
      null,
      { ...VALIDA, cor_texto_primaria: "#8a8a8a" }, // contraste 3,3:1 sobre o vinho
      { ...VALIDA, cor_primaria: "#fff" },
      { ...VALIDA, cor_primaria: "red" },
      { ...VALIDA, raio_px: 25 },
      { ...VALIDA, raio_px: 4.5 },
      { ...VALIDA, fonte: "Arial; background:url(x)" },
      { ...VALIDA, fonte: "Lató" },
      { ...VALIDA, fonte_google: "Fonte Que Nao Existe" },
      { ...VALIDA, fonte_google: "playfair display" }, // o nome do catálogo, exato
      { ...VALIDA, textos: { botao: "x".repeat(41) } },
      { ...VALIDA, textos: { consentimento: "Sem pedir" } },
      { ...VALIDA, posicao: "meio" },
      { ...VALIDA, extra: true },
    ];
    for (const corpo of ruins) {
      const res = await salvar(token, slug, corpo);
      expect(res.status, JSON.stringify(corpo)).toBe(400);
      expect(await res.json()).toMatchObject({ erro: "requisicao_invalida" });
    }
    const [l] = await sql`select aparencia, seletores from public.lojas where id = ${loja}`;
    expect(l).toEqual({ aparencia: {}, seletores: {} });
  });

  it("Lojista de outra Loja não lê nem salva", async () => {
    const slug = "ap-alheia";
    const loja = await criarLoja(slug);
    const outro = await lojista([await criarLoja("ap-vizinha")]);
    expect((await pedir(outro, `/aparencia?loja=${slug}`)).status).toBe(403);
    expect((await salvar(outro, slug, VALIDA)).status).toBe(403);
    const [l] = await sql`select aparencia from public.lojas where id = ${loja}`;
    expect(l!.aparencia).toEqual({});
  });
});

describe("aparenciaDoPainel", () => {
  it("leva o que veio de antes do painel para os limites do formulário", () => {
    expect(
      aparenciaDoPainel(
        {
          cor_primaria: "#C33",
          cor_texto_primaria: "azul",
          fonte: "Lató",
          raio_px: 40,
          textos: { botao: "  ", selo: "Oi" },
        },
        { posicao: "meio" },
      ),
    ).toEqual({
      cor_primaria: "#cc3333",
      cor_texto_primaria: "#ffffff",
      fonte: null,
      fonte_google: null,
      raio_px: 24,
      textos: { selo: "Oi" },
      posicao: "depois",
      fotos_das_ancoras: false,
    });
  });
});

describe("GET /v1/painel/instalacao", () => {
  it("Loja sem app nem catálogo: tudo vazio, com a URL do loader", async () => {
    const slug = "ap-inst-vazia";
    const token = await lojista([await criarLoja(slug)]);
    const res = await pedir(token, `/instalacao?loja=${slug}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual<RespostaInstalacao>({
      status: "onboarding",
      plataforma: "shopify",
      url_loader: `https://api.tone.test/l/${slug}.js`,
      shopify: null,
      ultimo_carregamento: null,
      produtos: { com_botao: 0, sem_linha: 0 },
      linhas: [],
    });
  });

  it("mostra o app Shopify, o último carregamento e as PDPs com Botão por Linha", async () => {
    const slug = "ap-inst";
    const loja = await criarLoja(slug);
    const vizinha = await criarLoja("ap-inst-vizinha");
    const token = await lojista([loja]);
    await sql`
      insert into public.lojas_shopify (loja_id, shop, token_cifrado, instalado_em, reautorizar_desde)
      values (${loja}, 'ap-inst.myshopify.com', 'v1.x', '2026-11-20T12:00:00Z', now())`;

    const [marca] = await sql<{ id: string }[]>`insert into public.marcas (nome) values ('Marca ap-inst') returning id`;
    const linha = async (l: string, nome: string) =>
      (
        await sql<{ id: string }[]>`
          insert into public.linhas (marca_id, nome, loja_id) values (${marca!.id}, ${nome}, ${l}) returning id`
      )[0]!.id;
    const fit = await linha(loja, "Fit");
    const cover = await linha(loja, "Cover");
    await linha(loja, "Sem produto");
    const daVizinha = await linha(vizinha, "Vizinha");
    await sql`
      insert into public.produtos_loja (loja_id, externo_id, linha_id) values
        (${loja}, 'p1', ${fit}), (${loja}, 'p2', ${fit}), (${loja}, 'p3', ${cover}), (${loja}, 'p4', null),
        (${vizinha}, 'p1', ${daVizinha})`;
    await sql`
      insert into public.visitantes (loja_id, id, grupo) values
        (${loja}, 'vis-ap-inst-1', 'controle'), (${vizinha}, 'vis-ap-inst-2', 'tone')`;
    await sql`
      insert into public.eventos (loja_id, visitante_id, grupo, tipo, linha_id, em) values
        (${loja}, 'vis-ap-inst-1', 'controle', 'botao_elegivel', ${fit}, now() - interval '2 hours'),
        (${loja}, 'vis-ap-inst-1', 'controle', 'botao_elegivel', ${cover}, now() - interval '40 days'),
        (${loja}, 'vis-ap-inst-1', 'controle', 'widget_aberto', ${fit}, now()),
        (${vizinha}, 'vis-ap-inst-2', 'tone', 'botao_elegivel', ${daVizinha}, now())`;

    const corpo = (await (await pedir(token, `/instalacao?loja=${slug}`)).json()) as RespostaInstalacao;
    expect(corpo.shopify).toEqual({
      shop: "ap-inst.myshopify.com",
      instalado_em: "2026-11-20T12:00:00.000Z",
      desinstalado_em: null,
      reautorizar: true,
    });
    expect(Date.now() - Date.parse(corpo.ultimo_carregamento ?? "")).toBeGreaterThan(110 * 60_000);
    expect(Date.now() - Date.parse(corpo.ultimo_carregamento ?? "")).toBeLessThan(130 * 60_000);
    expect(corpo.produtos).toEqual({ com_botao: 3, sem_linha: 1 });
    expect(corpo.linhas.map(({ ultimo_sinal, ...l }) => ({ ...l, sinal: ultimo_sinal !== null }))).toEqual([
      { id: cover, nome: "Cover", produtos: 1, sinal: false },
      { id: fit, nome: "Fit", produtos: 2, sinal: true },
    ]);
  });
});

describe("GET /v1/painel/uso", () => {
  it("seis meses do atual para trás, com zero nos sem uso, a Faixa e o teto", async () => {
    const slug = "ap-uso";
    const loja = await criarLoja(slug);
    await sql`update public.lojas set faixa = 'essencial', faixa_teto = 2000 where id = ${loja}`;
    const token = await lojista([loja]);
    const [{ atual, anterior, velho } = { atual: "", anterior: "", velho: "" }] = await sql<
      { atual: string; anterior: string; velho: string }[]
    >`
      with m as (select date_trunc('month', now() at time zone 'America/Sao_Paulo')::date as mes)
      select mes::text as atual, (mes - interval '1 month')::date::text as anterior,
        (mes - interval '6 months')::date::text as velho from m`;
    await sql`
      insert into public.uso_mensal (loja_id, mes, recomendacoes_cobradas) values
        (${loja}, ${atual}, 321), (${loja}, ${anterior}, 40), (${loja}, ${velho}, 999)`;

    const res = await pedir(token, `/uso?loja=${slug}`);
    expect(res.status).toBe(200);
    const corpo = (await res.json()) as RespostaUso;
    expect(corpo.faixa).toBe("essencial");
    expect(corpo.teto).toBe(2000);
    expect(corpo.meses).toHaveLength(6);
    expect(corpo.meses[0]).toEqual({ mes: atual.slice(0, 7), recomendacoes_cobradas: 321 });
    expect(corpo.meses[1]).toEqual({ mes: anterior.slice(0, 7), recomendacoes_cobradas: 40 });
    expect(corpo.meses.slice(2).every((m) => m.recomendacoes_cobradas === 0)).toBe(true);
  });

  it("Piloto: sem teto", async () => {
    const slug = "ap-uso-piloto";
    const token = await lojista([await criarLoja(slug)]);
    const corpo = (await (await pedir(token, `/uso?loja=${slug}`)).json()) as RespostaUso;
    expect(corpo).toMatchObject({ faixa: "piloto", teto: null });
    expect(corpo.meses[0]?.recomendacoes_cobradas).toBe(0);
  });
});
