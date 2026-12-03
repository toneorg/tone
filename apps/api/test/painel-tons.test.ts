// "Tons e âncoras" do painel (issue #29) contra o banco de testes: Tons mais recomendados por
// Linha, rupturas, fração de Sem tom e Âncoras citadas, contando Clientes (não Recomendações), com
// "amostra pequena" abaixo de 20 (RF-805), só a janela de 30 dias e só a Loja da sessão.
import { randomUUID } from "node:crypto";
import type { RespostaAncorasDoPainel, RespostaTonsDoPainel } from "@tone/contracts";
import { RespostaAncorasDoPainel as EsquemaAncoras, RespostaTonsDoPainel as EsquemaTons } from "@tone/contracts";
import { Jwt } from "hono/utils/jwt";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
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

const SEGREDO_JWT = "segredo-jwt-de-teste-dos-tons-com-mais-de-32";
const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const log = { info: () => {}, erro: () => {} };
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
    log,
  },
});

async function loja(slug: string) {
  const [l] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, plataforma) values (${slug}, ${slug}, 'shopify') returning id`;
  return l!.id;
}

async function lojista(lojaId: string) {
  const id = randomUUID();
  await sql`insert into auth.users (id, email) values (${id}, ${`${id}@tone.test`})`;
  await sql`insert into public.usuarios_loja (user_id, loja_id) values (${id}, ${lojaId})`;
  return Jwt.sign(
    { sub: id, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 600 },
    SEGREDO_JWT,
    "HS256",
  );
}

async function marca(nome: string) {
  const [m] = await sql<{ id: string }[]>`insert into public.marcas (nome) values (${nome}) returning id`;
  return m!.id;
}

async function linha(marcaId: string, nome: string, lojaId: string | null) {
  const [l] = await sql<{ id: string }[]>`
    insert into public.linhas (marca_id, nome, loja_id) values (${marcaId}, ${nome}, ${lojaId}) returning id`;
  return l!.id;
}

async function tom(linhaId: string, codigo: string, posicao: number, hex: string | null = null) {
  const [t] = await sql<{ id: string }[]>`
    insert into public.tons (linha_id, codigo, posicao, hex) values (${linhaId}, ${codigo}, ${posicao}, ${hex})
    returning id`;
  return t!.id;
}

const visitante = (n: number) => `visitante-${String(n).padStart(2, "0")}`;
const faixa = (de: number, ate: number) => Array.from({ length: ate - de + 1 }, (_, i) => de + i);

type Rec = { v: number; linha: string; tom?: string; ancora?: string; dias?: number };

/** Grava as Recomendações; devolve os ids na mesma ordem. */
async function recomendar(lojaId: string, recs: Rec[]) {
  const linhas = recs.map((r) => ({
    loja_id: lojaId,
    visitante_id: visitante(r.v),
    linha_id: r.linha,
    entrada: r.ancora ? "ancora" : "quiz",
    ancora_tom_id: r.ancora ?? null,
    tom_id: r.tom ?? null,
    confianca: r.tom ? "alta" : null,
    sem_tom: !r.tom,
    criado_em: new Date(Date.now() - (r.dias ?? 1) * 24 * 60 * 60_000),
  }));
  return (await sql<{ id: string }[]>`insert into public.recomendacoes ${sql(linhas)} returning id`).map((r) => r.id);
}

async function rupturas(lojaId: string, recomendacoes: { id: string; v: number }[]) {
  const linhas = recomendacoes.map((r) => ({
    loja_id: lojaId,
    visitante_id: visitante(r.v),
    grupo: "tone",
    tipo: "ruptura",
    recomendacao_id: r.id,
    // No passado, como as Recomendações: o relógio do Postgres pode andar à frente do da API.
    em: new Date(Date.now() - 24 * 60 * 60_000),
  }));
  await sql`insert into public.eventos ${sql(linhas)}`;
}

async function variante(lojaId: string, produto: string, tomId: string, emEstoque: boolean) {
  await sql`
    insert into public.variantes_loja (loja_id, externo_id, produto_id, tom_id, em_estoque)
    values (${lojaId}, ${randomUUID()}, ${produto}, ${tomId}, ${emEstoque})`;
}

function pedir(token: string, caminho: string) {
  return app.request(`/v1/painel${caminho}`, { headers: { authorization: `Bearer ${token}` } });
}

let tokenA: string;
let tokenVazia: string;
const ids: Record<string, string> = {};

beforeAll(async () => {
  const a = await loja("tons-a");
  const b = await loja("tons-b");
  tokenA = await lojista(a);
  tokenVazia = await lojista(await loja("tons-vazia"));

  const daLoja = await marca("Marca Tons A");
  const matte = await linha(daLoja, "Matte", a);
  const glow = await linha(daLoja, "Glow", a);
  ids.t110 = await tom(matte, "110", 1, "#e8c4a8");
  ids.t120 = await tom(matte, "120", 2);
  const t210 = await tom(glow, "210", 1);
  const ancoraA = await linha(await marca("Âncora A"), "A1", null);
  const marcaB = await marca("Âncora B");
  const ancoraB1 = await tom(await linha(marcaB, "B1", null), "1", 1);
  const ancoraB2 = await tom(await linha(marcaB, "B2", null), "2", 1);
  const ancoraA1 = await tom(ancoraA, "10", 1);

  await sql`
    insert into public.visitantes ${sql(faixa(0, 29).map((n) => ({ loja_id: a, id: visitante(n), grupo: "tone" })))}`;
  // Matte: 25 Clientes com 110 (uma delas duas vezes), 2 com 120, 3 Sem tom. Glow: 5 com 210.
  // Âncoras: 20 citam A1, 5 citam B1, 1 cita B2. Uma Recomendação de 40 dias atrás não conta.
  const r110 = await recomendar(a, [
    ...faixa(0, 19).map((v) => ({ v, linha: matte, tom: ids.t110, ancora: ancoraA1 })),
    ...faixa(20, 24).map((v) => ({ v, linha: matte, tom: ids.t110, ancora: ancoraB1 })),
  ]);
  const r120 = await recomendar(a, [
    { v: 25, linha: matte, tom: ids.t120, ancora: ancoraB2 },
    { v: 26, linha: matte, tom: ids.t120 },
  ]);
  await recomendar(a, [
    { v: 0, linha: matte, tom: ids.t110 },
    ...faixa(27, 29).map((v) => ({ v, linha: matte })),
    ...faixa(0, 4).map((v) => ({ v, linha: glow, tom: t210 })),
    { v: 29, linha: matte, tom: ids.t110, ancora: ancoraB1, dias: 40 },
  ]);
  // Rupturas: 110 para 22 Clientes, 120 para 1.
  await rupturas(a, [...r110.slice(0, 22).map((id, v) => ({ id, v })), { id: r120[0]!, v: 25 }]);
  const [produto] = await sql<{ id: string }[]>`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${a}, 'p-matte', 'matte', ${matte}) returning id`;
  await variante(a, produto!.id, ids.t110, false);
  await variante(a, produto!.id, ids.t120, true);

  // Outra Loja, com as mesmas Âncoras: não entra nas contas da A.
  const outraLinha = await linha(await marca("Marca Tons B"), "Outra", b);
  const outroTom = await tom(outraLinha, "900", 1);
  await sql`
    insert into public.visitantes ${sql(faixa(0, 29).map((n) => ({ loja_id: b, id: visitante(n), grupo: "tone" })))}`;
  await recomendar(
    b,
    faixa(0, 29).map((v) => ({ v, linha: outraLinha, tom: outroTom, ancora: ancoraB2 })),
  );
});

describe("GET /v1/painel/tons", () => {
  it("Tons mais recomendados por Linha, Sem tom e rupturas, em Clientes, com amostra pequena abaixo de 20", async () => {
    const res = await pedir(tokenA, "/tons?loja=tons-a");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const corpo = EsquemaTons.parse(await res.json());

    expect(corpo.clientes).toBe(30);
    // 3 Clientes com Sem tom em 30: a fração diria o número escondido.
    expect(corpo.fracao_sem_tom).toBeNull();
    expect(corpo.linhas).toEqual<RespostaTonsDoPainel["linhas"]>([
      {
        id: expect.any(String),
        nome: "Glow",
        clientes: null,
        fracao_sem_tom: null,
        tons: [{ id: expect.any(String), codigo: "210", nome: null, hex: null, clientes: null }],
      },
      {
        id: expect.any(String),
        nome: "Matte",
        clientes: 30,
        fracao_sem_tom: null,
        tons: [
          { id: ids.t110!, codigo: "110", nome: null, hex: "#e8c4a8", clientes: 25 },
          { id: ids.t120!, codigo: "120", nome: null, hex: null, clientes: null },
        ],
      },
    ]);
    expect(corpo.rupturas).toEqual<RespostaTonsDoPainel["rupturas"]>([
      {
        id: ids.t110!,
        codigo: "110",
        nome: null,
        hex: "#e8c4a8",
        linha: "Matte",
        clientes: 22,
        em_estoque_agora: false,
      },
      { id: ids.t120!, codigo: "120", nome: null, hex: null, linha: "Matte", clientes: null, em_estoque_agora: true },
    ]);
    const { de, ate } = corpo.periodo;
    expect(new Date(ate).getTime() - new Date(de).getTime()).toBe(30 * 24 * 60 * 60_000);
  });

  it("fração de Sem tom aparece com as duas pontas de 20 ou mais, ou com zero Sem tom", async () => {
    const c = await loja("tons-c");
    const token = await lojista(c);
    const m = await marca("Marca Tons C");
    const meio = await linha(m, "Meio", c);
    const certa = await linha(m, "Certa", c);
    const tomMeio = await tom(meio, "1", 1);
    const tomCerta = await tom(certa, "1", 1);
    await sql`
      insert into public.visitantes ${sql(faixa(0, 39).map((n) => ({ loja_id: c, id: visitante(n), grupo: "tone" })))}`;
    // Meio: 20 com Tom e 20 Sem tom. Certa: 20 com Tom, nenhuma Sem tom.
    await recomendar(c, [
      ...faixa(0, 19).map((v) => ({ v, linha: meio, tom: tomMeio })),
      ...faixa(20, 39).map((v) => ({ v, linha: meio })),
      ...faixa(0, 19).map((v) => ({ v, linha: certa, tom: tomCerta })),
    ]);
    const corpo = EsquemaTons.parse(await (await pedir(token, "/tons")).json());
    expect(corpo).toMatchObject({ clientes: 40, fracao_sem_tom: 0.5 });
    expect(corpo.linhas.map((l) => [l.nome, l.fracao_sem_tom])).toEqual([
      ["Certa", 0],
      ["Meio", 0.5],
    ]);
  });

  it("Loja sem Recomendação: tudo vazio, sem número", async () => {
    const corpo = EsquemaTons.parse(await (await pedir(tokenVazia, "/tons")).json());
    expect(corpo).toMatchObject({ clientes: null, fracao_sem_tom: null, linhas: [], rupturas: [] });
  });

  it("Lojista não abre os Tons de outra Loja", async () => {
    expect((await pedir(tokenA, "/tons?loja=tons-b")).status).toBe(403);
    expect((await app.request("/v1/painel/tons?loja=tons-a")).status).toBe(401);
  });
});

describe("GET /v1/painel/ancoras", () => {
  it("marcas e Linhas mais citadas como Âncora, em Clientes, só desta Loja e dos últimos 30 dias", async () => {
    const res = await pedir(tokenA, "/ancoras?loja=tons-a");
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    const corpo = EsquemaAncoras.parse(await res.json());
    expect(corpo).toEqual<RespostaAncorasDoPainel>({
      periodo: expect.any(Object),
      clientes: 26,
      marcas: [
        { nome: "Âncora A", clientes: 20 },
        { nome: "Âncora B", clientes: null },
      ],
      linhas: [
        { marca: "Âncora A", nome: "A1", clientes: 20 },
        { marca: "Âncora B", nome: "B1", clientes: null },
        { marca: "Âncora B", nome: "B2", clientes: null },
      ],
    });
  });

  it("Loja sem Âncora citada: listas vazias", async () => {
    const corpo = EsquemaAncoras.parse(await (await pedir(tokenVazia, "/ancoras")).json());
    expect(corpo).toMatchObject({ clientes: null, marcas: [], linhas: [] });
  });

  it("Lojista não abre as Âncoras de outra Loja", async () => {
    expect((await pedir(tokenA, "/ancoras?loja=tons-b")).status).toBe(403);
  });
});
