// Rotas do painel (issue #27) contra o banco de testes: Lojas do usuário, isolamento entre Lojas,
// equipe (listar, convidar com e sem conta, remover) e a sessão do Supabase.
import { randomUUID } from "node:crypto";
import type { RespostaConvite, RespostaEquipe, RespostaLojasDoPainel } from "@tone/contracts";
import { Jwt } from "hono/utils/jwt";
import { afterAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioDevolucoes } from "../src/devolucoes/repositorio.ts";
import { repositorioAcesso } from "../src/lojas/acesso.ts";
import { repositorioAparencia } from "../src/lojas/aparencia.ts";
import { authAdminDoSupabase, cabecalhosDaChave, ErroAuthAdmin } from "../src/lojas/auth-admin.ts";
import { repositorioEquipe } from "../src/lojas/equipe.ts";
import { repositorioInstalacao } from "../src/lojas/instalacao.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { repositorioTonsEAncoras } from "../src/lojas/tons-e-ancoras.ts";
import { repositorioUso } from "../src/lojas/uso.ts";
import { repositorioResultados } from "../src/resultados/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const SEGREDO_JWT = "segredo-jwt-de-teste-do-painel-com-mais-de-32";
const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

/** Convites feitos pelo Auth de mentira: cria a conta em `auth.users`, como o Supabase faria. */
const convidados: string[] = [];
async function convidarDeMentira(email: string) {
  convidados.push(email);
  const id = randomUUID();
  await sql`insert into auth.users (id, email) values (${id}, ${email})`;
  return id;
}
/** Avisos (link de entrada) para quem já tinha conta. */
const avisados: string[] = [];
const auth = {
  convidar: convidarDeMentira,
  avisar: async (email: string) => {
    avisados.push(email);
  },
};

const base = {
  log: { info: () => {}, erro: () => {} },
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
};
const painel = {
  sessao: verificadorSupabase({ segredo: SEGREDO_JWT }),
  acesso: repositorioAcesso(sql),
  equipe: repositorioEquipe(sql),
  resultados: repositorioResultados(sql, repositorioDevolucoes(sql)),
  tonsEAncoras: repositorioTonsEAncoras(sql),
  aparencia: repositorioAparencia(sql),
  instalacao: repositorioInstalacao(sql),
  uso: repositorioUso(sql),
  auth,
  limite: new LimiteDeRequisicoes(10_000, 60_000),
  limiteConvite: new LimiteDeRequisicoes(10_000, 60_000),
  log: base.log,
};
const app = criarApp({ ...base, painel });

const jwt = (sub: string, extra: Record<string, unknown> = {}) =>
  Jwt.sign(
    { sub, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 600, ...extra },
    SEGREDO_JWT,
    "HS256",
  );

async function loja(slug: string, nome = slug) {
  const [l] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, plataforma) values (${slug}, ${nome}, 'shopify') returning id`;
  return l!.id;
}

async function usuario(lojas: string[], { admin = false, email = `${randomUUID()}@tone.test` } = {}) {
  const id = randomUUID();
  await sql`insert into auth.users (id, email, last_sign_in_at) values (${id}, ${email}, now())`;
  for (const l of lojas) await sql`insert into public.usuarios_loja (user_id, loja_id) values (${id}, ${l})`;
  if (admin) await sql`insert into public.admins_tone (user_id) values (${id})`;
  return { id, token: await jwt(id), email };
}

function pedir(token: string | null, caminho: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  if (init.body) headers.set("content-type", "application/json");
  return app.request(`/v1/painel${caminho}`, { ...init, headers });
}

const convidar = (token: string, slug: string, email: string) =>
  pedir(token, `/equipe?loja=${slug}`, { method: "POST", body: JSON.stringify({ email }) });

describe("GET /v1/painel/lojas", () => {
  it("Lojista vê só as Lojas dele, por nome; sem Loja, lista vazia", async () => {
    const a = await loja("painel-lojas-a", "Zeta");
    const b = await loja("painel-lojas-b", "Alfa");
    await loja("painel-lojas-c", "Outra");
    const lojista = await usuario([a, b]);

    const res = await pedir(lojista.token, "/lojas");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(await res.json()).toEqual<RespostaLojasDoPainel>({
      admin: false,
      lojas: [
        { slug: "painel-lojas-b", nome: "Alfa", status: "onboarding" },
        { slug: "painel-lojas-a", nome: "Zeta", status: "onboarding" },
      ],
    });

    const ninguem = await usuario([]);
    expect(await (await pedir(ninguem.token, "/lojas")).json()).toEqual({ admin: false, lojas: [] });
  });

  it("Admin tone vê todas as Lojas", async () => {
    await loja("painel-lojas-admin");
    const admin = await usuario([], { admin: true });
    const corpo = (await (await pedir(admin.token, "/lojas")).json()) as RespostaLojasDoPainel;
    expect(corpo.admin).toBe(true);
    expect(corpo.lojas.map((l) => l.slug)).toEqual(expect.arrayContaining(["painel-lojas-admin", "painel-lojas-a"]));
  });

  it("recusa sem sessão, com token de API da Loja, vencida ou de outro papel", async () => {
    const id = randomUUID();
    const ruins = [
      null,
      `tone_sk_${"x".repeat(43)}`,
      await jwt(id, { exp: Math.floor(Date.now() / 1000) - 10 }),
      await jwt(id, { role: "anon" }),
    ];
    for (const t of ruins) {
      const res = await pedir(t, "/lojas");
      expect(res.status).toBe(401);
      expect(await res.json()).toMatchObject({ erro: "nao_autorizado" });
    }
  });

  it("limita por usuário", async () => {
    const apertado = criarApp({ ...base, painel: { ...painel, limite: new LimiteDeRequisicoes(1, 60_000) } });
    const { token } = await usuario([]);
    const pedido = () => apertado.request("/v1/painel/lojas", { headers: { authorization: `Bearer ${token}` } });
    expect((await pedido()).status).toBe(200);
    const res = await pedido();
    expect(res.status).toBe(429);
    expect(res.headers.get("retry-after")).toBeTruthy();
  });
});

describe("GET /v1/painel/loja", () => {
  it("devolve a Loja aberta e se dá para trocar; Loja de outro, 403", async () => {
    const a = await loja("painel-loja-uma", "Uma");
    const b = await loja("painel-loja-duas");
    const ana = await usuario([a]);
    const bia = await usuario([a, b]);
    const admin = await usuario([], { admin: true });

    const res = await pedir(ana.token, "/loja?loja=painel-loja-uma");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      loja: { slug: "painel-loja-uma", nome: "Uma", status: "onboarding" },
      pode_trocar: false,
      admin: false,
    });
    expect(await (await pedir(bia.token, "/loja?loja=painel-loja-uma")).json()).toMatchObject({
      pode_trocar: true,
      admin: false,
    });
    expect(await (await pedir(admin.token, "/loja?loja=painel-loja-uma")).json()).toMatchObject({
      pode_trocar: true,
      admin: true,
    });
    expect((await pedir(ana.token, "/loja?loja=painel-loja-duas")).status).toBe(403);
  });
});

describe("equipe", () => {
  it("lista os Lojistas da Loja e marca quem pede; Lojista de outra Loja não vê", async () => {
    const a = await loja("painel-equipe-a");
    const b = await loja("painel-equipe-b");
    const ana = await usuario([a], { email: "ana@marca.test" });
    const bia = await usuario([a, b], { email: "bia@marca.test" });
    const outro = await usuario([b]);

    const res = await pedir(ana.token, "/equipe?loja=painel-equipe-a");
    expect(res.status).toBe(200);
    const { membros } = (await res.json()) as RespostaEquipe;
    expect(membros.map((m) => [m.email, m.voce, m.ja_entrou])).toEqual([
      ["ana@marca.test", true, true],
      ["bia@marca.test", false, true],
    ]);
    // Sem `?loja=`, a única Loja do Lojista; com duas, precisa dizer qual.
    expect((await pedir(ana.token, "/equipe")).status).toBe(200);
    expect((await pedir(bia.token, "/equipe")).status).toBe(400);

    const proibido = await pedir(outro.token, "/equipe?loja=painel-equipe-a");
    expect(proibido.status).toBe(403);
    expect(await proibido.json()).toMatchObject({ erro: "proibido" });
    expect((await pedir(outro.token, "/equipe?loja=Nao_E_Slug")).status).toBe(400);
  });

  it("convidar quem não tem conta cria a conta pelo Auth e põe na equipe", async () => {
    const a = await loja("painel-convite-novo");
    const ana = await usuario([a]);

    const res = await convidar(ana.token, "painel-convite-novo", "  Nova.Pessoa@Marca.test ");
    expect(res.status).toBe(201);
    const corpo = (await res.json()) as RespostaConvite;
    expect(corpo).toEqual({
      membro: {
        id: expect.any(String),
        email: "nova.pessoa@marca.test",
        desde: expect.any(String),
        ja_entrou: false,
        voce: false,
      },
    });
    expect(convidados).toContain("nova.pessoa@marca.test");

    const nova = await jwt(corpo.membro.id);
    const lojas = (await (await pedir(nova, "/lojas")).json()) as RespostaLojasDoPainel;
    expect(lojas.lojas.map((l) => l.slug)).toEqual(["painel-convite-novo"]);
  });

  it("convidar quem já tem conta (de outra Loja) põe na equipe e avisa, com a mesma resposta; repetir dá 409", async () => {
    const a = await loja("painel-convite-a");
    const b = await loja("painel-convite-b");
    const ana = await usuario([a]);
    const bia = await usuario([b], { email: "bia.convite@marca.test" });
    const antes = convidados.length;

    const res = await convidar(ana.token, "painel-convite-a", "BIA.convite@marca.test");
    expect(res.status).toBe(201);
    const corpo = (await res.json()) as RespostaConvite;
    expect(Object.keys(corpo)).toEqual(["membro"]);
    expect(corpo.membro.id).toBe(bia.id);
    expect(convidados.length).toBe(antes);
    expect(avisados).toContain("bia.convite@marca.test");

    const repetido = await convidar(ana.token, "painel-convite-a", "bia.convite@marca.test");
    expect(repetido.status).toBe(409);
    expect(await repetido.json()).toMatchObject({ erro: "ja_na_equipe" });
  });

  it("recusa e-mail inválido e convite para Loja de outro", async () => {
    const a = await loja("painel-convite-invalido");
    const b = await loja("painel-convite-alheia");
    const ana = await usuario([a]);
    await usuario([b]);
    expect((await convidar(ana.token, "painel-convite-invalido", "nao-e-email")).status).toBe(400);
    expect(
      (
        await pedir(ana.token, "/equipe?loja=painel-convite-invalido", {
          method: "POST",
          body: JSON.stringify({ email: "a@b.test", papel: "admin" }),
        })
      ).status,
    ).toBe(400);
    expect((await convidar(ana.token, "painel-convite-alheia", "x@marca.test")).status).toBe(403);
    expect(await sql`select 1 from auth.users where email = 'x@marca.test'`).toHaveLength(0);
  });

  it("sem a chave do Auth, convidar quem não tem conta responde 503; quem tem conta entra", async () => {
    const semConvite = criarApp({ ...base, painel: { ...painel, auth: undefined } });
    const a = await loja("painel-sem-chave");
    const ana = await usuario([a]);
    const bia = await usuario([]);
    const enviar = (email: string) =>
      semConvite.request("/v1/painel/equipe?loja=painel-sem-chave", {
        method: "POST",
        headers: { authorization: `Bearer ${ana.token}`, "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
    const res = await enviar("ninguem@marca.test");
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ erro: "convite_indisponivel" });
    expect((await enviar(bia.email)).status).toBe(201);
  });

  it("Supabase Auth fora do ar responde 503 sem pôr ninguém na equipe; aviso que falha não desfaz", async () => {
    const a = await loja("painel-auth-fora");
    const ana = await usuario([a]);
    const bia = await usuario([]);
    const quebrado = {
      convidar: async () => {
        throw new ErroAuthAdmin("fora");
      },
      avisar: async () => {
        throw new ErroAuthAdmin("fora");
      },
    };
    const fora = criarApp({ ...base, painel: { ...painel, auth: quebrado } });
    const enviar = (email: string) =>
      fora.request("/v1/painel/equipe?loja=painel-auth-fora", {
        method: "POST",
        headers: { authorization: `Bearer ${ana.token}`, "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
    const res = await enviar("ninguem.fora@marca.test");
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ erro: "convite_indisponivel" });
    expect((await enviar(bia.email)).status).toBe(201);
  });

  it("limita convites por usuário à parte das leituras", async () => {
    const a = await loja("painel-limite-convite");
    const ana = await usuario([a]);
    const apertado = criarApp({ ...base, painel: { ...painel, limiteConvite: new LimiteDeRequisicoes(1, 60_000) } });
    const enviar = (email: string) =>
      apertado.request("/v1/painel/equipe?loja=painel-limite-convite", {
        method: "POST",
        headers: { authorization: `Bearer ${ana.token}`, "content-type": "application/json" },
        body: JSON.stringify({ email }),
      });
    expect((await enviar("um.limite@marca.test")).status).toBe(201);
    expect((await enviar("dois.limite@marca.test")).status).toBe(429);
    expect(
      (
        await apertado.request("/v1/painel/equipe?loja=painel-limite-convite", {
          headers: { authorization: `Bearer ${ana.token}` },
        })
      ).status,
    ).toBe(200);
  });

  it("remove outro membro, não a si mesmo; Admin tone remove em qualquer Loja", async () => {
    const a = await loja("painel-remover");
    const ana = await usuario([a]);
    const bia = await usuario([a]);
    const caio = await usuario([a]);
    const admin = await usuario([], { admin: true });

    const remover = (token: string, id: string) =>
      pedir(token, `/equipe/${id}?loja=painel-remover`, { method: "DELETE" });
    expect((await remover(ana.token, bia.id)).status).toBe(204);
    expect((await remover(ana.token, bia.id)).status).toBe(404);
    expect((await remover(ana.token, "nao-e-uuid")).status).toBe(404);
    const si = await remover(ana.token, ana.id);
    expect(si.status).toBe(409);
    expect(await si.json()).toMatchObject({ erro: "nao_pode_remover_a_si" });

    // Fora da equipe, Bia não abre mais a Loja (a conta continua).
    expect((await pedir(bia.token, "/equipe?loja=painel-remover")).status).toBe(403);
    expect(await sql`select 1 from auth.users where id = ${bia.id}`).toHaveLength(1);

    expect((await remover(admin.token, caio.id)).status).toBe(204);
    const { membros } = (await (await pedir(ana.token, "/equipe?loja=painel-remover")).json()) as RespostaEquipe;
    expect(membros.map((m) => m.id)).toEqual([ana.id]);
  });

  it("sem rotas do painel quando a API sobe sem sessão", async () => {
    const semPainel = criarApp(base);
    expect((await semPainel.request("/v1/painel/lojas")).status).toBe(404);
  });
});

describe("authAdminDoSupabase", () => {
  const URL_SUPABASE = "https://projeto.supabase.co";

  it("chama /auth/v1/invite com a chave e o link do painel e devolve o id da conta", async () => {
    let pedido: { url: string; init: RequestInit } | undefined;
    const buscar = (async (url: URL, init: RequestInit) => {
      pedido = { url: url.toString(), init };
      return new Response(JSON.stringify({ id: "conta-1", email: "a@b.test" }));
    }) as unknown as typeof fetch;
    const { convidar: convidarNoAuth } = authAdminDoSupabase({
      url: `${URL_SUPABASE}/`,
      chave: "sb_secret_abcdefghijklmnopqrstuvwxyz",
      urlPainel: "https://painel.heytone.app",
      buscar,
    });
    expect(await convidarNoAuth("a@b.test")).toBe("conta-1");
    expect(pedido?.url).toBe(
      `${URL_SUPABASE}/auth/v1/invite?redirect_to=${encodeURIComponent("https://painel.heytone.app/entrar")}`,
    );
    expect(pedido?.init.method).toBe("POST");
    expect(JSON.parse(String(pedido?.init.body))).toEqual({ email: "a@b.test" });
    expect(new Headers(pedido?.init.headers).get("apikey")).toBe("sb_secret_abcdefghijklmnopqrstuvwxyz");
    expect(new Headers(pedido?.init.headers).get("authorization")).toBeNull();
  });

  it("422 (conta já existe) devolve null; outro erro lança", async () => {
    const com = (status: number) =>
      authAdminDoSupabase({
        url: URL_SUPABASE,
        chave: "chave-legada-service-role-jwt",
        buscar: (async () => new Response("{}", { status })) as unknown as typeof fetch,
      });
    expect(await com(422).convidar("a@b.test")).toBeNull();
    await expect(com(500).convidar("a@b.test")).rejects.toThrow(ErroAuthAdmin);
    await expect(com(500).avisar("a@b.test")).rejects.toThrow("500");
  });

  it("avisar manda o link de entrada sem criar conta, de volta a /auth/confirmar; rede fora vira ErroAuthAdmin", async () => {
    let pedido: { url: string; init: RequestInit } | undefined;
    const { avisar } = authAdminDoSupabase({
      url: URL_SUPABASE,
      chave: "sb_secret_abcdefghijklmnopqrstuvwxyz",
      urlPainel: "https://painel.heytone.app",
      buscar: (async (url: URL, init: RequestInit) => {
        pedido = { url: url.toString(), init };
        return new Response("{}");
      }) as unknown as typeof fetch,
    });
    await avisar("a@b.test");
    expect(pedido?.url).toBe(
      `${URL_SUPABASE}/auth/v1/otp?redirect_to=${encodeURIComponent("https://painel.heytone.app/auth/confirmar")}`,
    );
    expect(JSON.parse(String(pedido?.init.body))).toEqual({ email: "a@b.test", create_user: false });

    const semRede = authAdminDoSupabase({
      url: URL_SUPABASE,
      chave: "sb_secret_abcdefghijklmnopqrstuvwxyz",
      buscar: (async () => {
        throw new TypeError("rede");
      }) as unknown as typeof fetch,
    });
    await expect(semRede.convidar("a@b.test")).rejects.toThrow(ErroAuthAdmin);
  });

  it("a chave legada (JWT) vai também no Bearer", () => {
    expect(cabecalhosDaChave("eyJ.legada")).toEqual({ apikey: "eyJ.legada", authorization: "Bearer eyJ.legada" });
    expect(cabecalhosDaChave("sb_secret_x")).toEqual({ apikey: "sb_secret_x" });
  });
});
