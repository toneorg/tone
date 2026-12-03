// Devoluções por tom (issue #26) contra o banco de testes: CSV de exemplo refletido no Acerto de tom,
// relatório por linha, JSON, evidência Âncora→Tom, deduplicação com a Pergunta de acerto e
// autenticação (token de API da Loja e sessão do Supabase de Lojista e Admin tone).
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { RespostaImportacao } from "@tone/contracts";
import { Jwt } from "hono/utils/jwt";
import { afterAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioDevolucoes } from "../src/devolucoes/repositorio.ts";
import { repositorioAcesso } from "../src/lojas/acesso.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const SEGREDO_JWT = "segredo-jwt-de-teste-com-mais-de-32-caracteres";
const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const repositorio = repositorioDevolucoes(sql);
const acesso = repositorioAcesso(sql);
const deps = {
  log: { info: () => {}, erro: () => {} },
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
};
const app = criarApp({
  ...deps,
  devolucoes: {
    repositorio,
    acesso,
    sessao: verificadorSupabase({ segredo: SEGREDO_JWT }),
    limite: new LimiteDeRequisicoes(10_000, 60_000),
  },
});

const CSV_EXEMPLO = join(import.meta.dirname, "..", "..", "..", "docs", "exemplos", "devolucoes.csv");

type Semeada = { id: string; slug: string; token: string; tons: string[]; itens: string[] };

/**
 * Loja com os pedidos do CSV de exemplo (`5551000000001` a `…004`) e mais um (`…005`), cada um com
 * um item atribuído a uma Recomendação por Âncora. Perguntas de acerto `certo` nos pedidos 1, 4 e 5
 * (o 1 com evidência +1).
 */
async function semear(slug: string): Promise<Semeada> {
  const [loja] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, plataforma, status) values (${slug}, ${slug}, 'shopify', 'ativa') returning id`;
  const lojaId = loja!.id;
  const [marca] = await sql<
    { id: string }[]
  >`insert into public.marcas (nome) values (${`Marca ${slug}`}) returning id`;
  const [linha] = await sql<{ id: string }[]>`
    insert into public.linhas (marca_id, nome, loja_id) values (${marca!.id}, 'Fit', ${lojaId}) returning id`;
  const tons = (
    await sql<{ id: string }[]>`
      insert into public.tons ${sql([1, 2, 3, 4, 5].map((n) => ({ linha_id: linha!.id, codigo: String(100 + n * 10), posicao: n })))}
      returning id`
  ).map((t) => t.id);
  const [produto] = await sql<{ id: string }[]>`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id) values (${lojaId}, 'p-1', 'fit', ${linha!.id})
    returning id`;
  await sql`insert into public.visitantes (loja_id, id, grupo) values (${lojaId}, 'visitante-1', 'tone')`;
  const itens: string[] = [];
  for (let n = 1; n <= 5; n++) {
    const tom = tons[n - 1]!;
    const [variante] = await sql<{ id: string }[]>`
      insert into public.variantes_loja (loja_id, externo_id, sku, produto_id, tom_id)
      values (${lojaId}, ${`4500${n}`}, ${n === 2 ? "FM-230" : `FM-${n}`}, ${produto!.id}, ${tom}) returning id`;
    const [rec] = await sql<{ id: string }[]>`
      insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, ancora_tom_id, tom_id, confianca)
      values (${lojaId}, 'visitante-1', ${linha!.id}, 'ancora', ${tons[4]!}, ${tom}, 'alta') returning id`;
    const [pedido] = await sql<{ id: string }[]>`
      insert into public.pedidos (loja_id, externo_id, origem, visitante_id, grupo, total)
      values (${lojaId}, ${`555100000000${n}`}, 'shopify', 'visitante-1', 'tone', 89.9) returning id`;
    const [item] = await sql<{ id: string }[]>`
      insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
      values (${lojaId}, ${pedido!.id}, ${`4500${n}`}, ${variante!.id}, 1, 89.9, ${rec!.id}) returning id`;
    itens.push(item!.id);
    if ([1, 4, 5].includes(n)) {
      await sql`insert into public.acertos (pedido_item_id, loja_id, resposta, respondido_em)
        values (${item!.id}, ${lojaId}, 'certo', now())`;
    }
  }
  await sql`insert into public.evidencias (ancora_tom_id, tom_id, sinal, origem, pedido_item_id)
    values (${tons[4]!}, ${tons[0]!}, 1, 'acerto', ${itens[0]!})`;
  const token = await acesso.criarToken(slug, "ERP");
  return { id: lojaId, slug, token: token!, tons, itens };
}

const enviarCsv = (token: string, csv: string, query = "") =>
  app.request(`/v1/devolucoes/csv${query}`, {
    method: "POST",
    body: csv,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "text/csv" },
  });

const enviarJson = (token: string, corpo: unknown, query = "") =>
  app.request(`/v1/devolucoes${query}`, {
    method: "POST",
    body: JSON.stringify(corpo),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });

const evidencias = (itens: string[]) => sql<{ origem: string; sinal: number; pedido_item_id: string }[]>`
  select origem, sinal, pedido_item_id from public.evidencias where pedido_item_id = any (${itens}::uuid[])
  order by pedido_item_id, origem`;

describe("CSV de Devoluções por tom", () => {
  it("importa o CSV de exemplo e reflete no Acerto de tom, com a Devolução prevalecendo", async () => {
    const loja = await semear("dev-exemplo");
    expect(await repositorio.acertoDeTom(loja.id)).toEqual({ certos: 3, avaliados: 3, clientes: 1, fracao: 1 });

    const res = await enviarCsv(loja.token, await readFile(CSV_EXEMPLO, "utf8"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ linhas: 4, novas: 4, atualizadas: 0, com_evidencia: 3, erros: [] });

    // Itens 1-3 com motivo de tom contam como errados (o 1 apesar do "certo"); o 4 (`outro`) segue
    // a Pergunta de acerto; o 5 não tem Devolução.
    expect(await repositorio.acertoDeTom(loja.id)).toEqual({ certos: 2, avaliados: 5, clientes: 1, fracao: 0.4 });

    const gravadas =
      await sql`select motivo, data::text, origem from public.devolucoes where loja_id = ${loja.id} order by motivo`;
    expect(gravadas).toEqual([
      { motivo: "mais_claro", data: "2026-12-02", origem: "csv" },
      { motivo: "mais_escuro", data: "2026-12-01", origem: "csv" },
      { motivo: "outro", data: "2026-12-02", origem: "csv" },
      { motivo: "subtom", data: "2026-12-02", origem: "csv" },
    ]);
    // A evidência +1 da Pergunta do item 1 sai; cada item de tom ganha uma -1 (Âncora → Tom comprado).
    const ev = await evidencias(loja.itens);
    expect(ev.map((e) => [e.origem, e.sinal])).toEqual([
      ["devolucao", -1],
      ["devolucao", -1],
      ["devolucao", -1],
    ]);
    expect(new Set(ev.map((e) => e.pedido_item_id))).toEqual(new Set(loja.itens.slice(0, 3)));
    const [par] =
      await sql`select ancora_tom_id, tom_id from public.evidencias where pedido_item_id = ${loja.itens[1]!}`;
    expect(par).toEqual({ ancora_tom_id: loja.tons[4], tom_id: loja.tons[1] });

    // Mandar de novo atualiza sem duplicar nada.
    const de_novo = await enviarCsv(loja.token, await readFile(CSV_EXEMPLO, "utf8"));
    expect(await de_novo.json()).toMatchObject({ novas: 0, atualizadas: 4, com_evidencia: 3 });
    expect(await evidencias(loja.itens)).toHaveLength(3);
    expect(await repositorio.acertoDeTom(loja.id)).toEqual({ certos: 2, avaliados: 5, clientes: 1, fracao: 0.4 });
  });

  it("relata o erro de cada linha e grava as válidas", async () => {
    const loja = await semear("dev-erros");
    const csv = [
      "Pedido,Variante,Motivo,Data",
      "5551000000001,45001,mais_claro,2026-12-01",
      "9999,45001,mais_claro,2026-12-01",
      "5551000000002,45009,mais_claro,2026-12-01",
      "5551000000003,45003,cor errada,2026-12-01",
      "5551000000003,45003,subtom,31/02/2026",
      ",45003,subtom,2026-12-01",
      "",
      '"5551000000001","45001","Mais escuro","03/12/2026"',
    ].join("\r\n");
    const res = await enviarCsv(loja.token, csv);
    expect(res.status).toBe(200);
    const r = (await res.json()) as RespostaImportacao;
    expect(r).toEqual({
      linhas: 7,
      novas: 1,
      atualizadas: 0,
      com_evidencia: 1,
      erros: [
        { linha: 2, erro: "item_repetido" },
        { linha: 3, erro: "pedido_nao_encontrado" },
        { linha: 4, erro: "item_nao_encontrado" },
        { linha: 5, erro: "campo_invalido", campo: "motivo" },
        { linha: 6, erro: "campo_invalido", campo: "data" },
        { linha: 7, erro: "campo_invalido", campo: "pedido" },
      ],
    });
    const [d] = await sql`select motivo, data::text from public.devolucoes where loja_id = ${loja.id}`;
    expect(d).toEqual({ motivo: "mais_escuro", data: "2026-12-03" });
  });

  it("aceita o arquivo por multipart e recusa CSV sem as colunas, vazio ou com aspas abertas", async () => {
    const loja = await semear("dev-formatos");
    const form = new FormData();
    form.append(
      "arquivo",
      new File(["pedido,sku,motivo,data\n5551000000002,FM-230,mais_escuro,2026-12-01\n"], "d.csv"),
    );
    const multipart = await app.request("/v1/devolucoes/csv", {
      method: "POST",
      body: form,
      headers: { Authorization: `Bearer ${loja.token}` },
    });
    expect(await multipart.json()).toMatchObject({ novas: 1, erros: [] });

    for (const ruim of ["pedido,motivo,data\n1,outro,2026-12-01", "pedido,variante,motivo,data\n", '"1,2,3']) {
      const res = await enviarCsv(loja.token, ruim);
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ erro: "csv_invalido" });
    }
  });
});

describe("POST /v1/devolucoes", () => {
  it("grava (201), atualiza (200) e diz por que não casou (422)", async () => {
    const loja = await semear("dev-json");
    const corpo = { pedido: "5551000000003", variante: "45003", motivo: "mais_claro", data: "2026-12-02" };
    const nova = await enviarJson(loja.token, corpo);
    expect(nova.status).toBe(201);
    expect(await nova.json()).toMatchObject({ nova: true, evidencia: true });
    const atualizada = await enviarJson(loja.token, { ...corpo, motivo: "outro" });
    expect(atualizada.status).toBe(200);
    expect(await atualizada.json()).toMatchObject({ nova: false, evidencia: false });
    // Trocar para `outro` tira a evidência da Devolução.
    expect(await evidencias([loja.itens[2]!])).toEqual([]);
    const [d] = await sql`select origem from public.devolucoes where pedido_item_id = ${loja.itens[2]!}`;
    expect(d).toEqual({ origem: "api" });

    const semPedido = await enviarJson(loja.token, { ...corpo, pedido: "1" });
    expect(semPedido.status).toBe(422);
    expect(await semPedido.json()).toMatchObject({ erro: "pedido_nao_encontrado" });
    const semItem = await enviarJson(loja.token, { ...corpo, variante: undefined, sku: "NAO-EXISTE" });
    expect(await semItem.json()).toMatchObject({ erro: "item_nao_encontrado" });
    for (const ruim of [
      { ...corpo, variante: undefined },
      { ...corpo, data: "02/12/2026" },
      { ...corpo, extra: 1 },
    ]) {
      expect((await enviarJson(loja.token, ruim)).status).toBe(400);
    }
  });

  it("apagar o item (redact da Cliente) leva a Devolução e deixa a evidência sem o item", async () => {
    const loja = await semear("dev-redact");
    await enviarJson(loja.token, { pedido: "5551000000002", sku: "FM-230", motivo: "mais_escuro", data: "2026-12-02" });
    await sql`delete from public.pedido_itens where id = ${loja.itens[1]!}`;
    expect(await sql`select 1 from public.devolucoes where loja_id = ${loja.id}`).toHaveLength(0);
    const [ev] =
      await sql`select pedido_item_id from public.evidencias where origem = 'devolucao' and tom_id = ${loja.tons[1]!}`;
    expect(ev).toEqual({ pedido_item_id: null });
  });
});

describe("autenticação", () => {
  const corpo = { pedido: "5551000000001", variante: "45001", motivo: "subtom", data: "2026-12-02" };
  const jwt = (sub: string, extra: Record<string, unknown> = {}, segredo = SEGREDO_JWT) =>
    Jwt.sign(
      { sub, role: "authenticated", aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 600, ...extra },
      segredo,
      "HS256",
    );
  const usuario = async (lojas: string[], admin = false) => {
    const id = randomUUID();
    await sql`insert into auth.users (id, email) values (${id}, ${`${id}@tone.test`})`;
    for (const l of lojas) await sql`insert into public.usuarios_loja (user_id, loja_id) values (${id}, ${l})`;
    if (admin) await sql`insert into public.admins_tone (user_id) values (${id})`;
    return id;
  };

  it("recusa sem credencial, token inventado ou revogado", async () => {
    const loja = await semear("dev-token");
    const sem = await app.request("/v1/devolucoes", { method: "POST", body: JSON.stringify(corpo) });
    expect(sem.status).toBe(401);
    expect(await sem.json()).toMatchObject({ erro: "nao_autorizado" });
    expect((await enviarJson(`tone_sk_${"x".repeat(43)}`, corpo)).status).toBe(401);
    await sql`update private.tokens_api set revogado_em = now() where loja_id = ${loja.id}`;
    expect((await enviarJson(loja.token, corpo)).status).toBe(401);
  });

  it("o token de uma Loja não alcança os pedidos de outra", async () => {
    const a = await semear("dev-token-a");
    const b = await semear("dev-token-b");
    await sql`update public.pedidos set externo_id = 'so-da-b' where loja_id = ${b.id} and externo_id = '5551000000001'`;
    const res = await enviarJson(a.token, { ...corpo, pedido: "so-da-b" });
    expect(res.status).toBe(422);
    expect(await sql`select 1 from public.devolucoes where loja_id = ${b.id}`).toHaveLength(0);
  });

  it("Lojista grava só na própria Loja; Admin tone em qualquer uma, dizendo qual", async () => {
    const a = await semear("dev-sessao-a");
    const b = await semear("dev-sessao-b");
    const lojista = await jwt(await usuario([a.id]));
    expect((await enviarJson(lojista, corpo)).status).toBe(201);
    expect((await enviarJson(lojista, corpo, "?loja=dev-sessao-a")).status).toBe(200);
    const outra = await enviarJson(lojista, corpo, "?loja=dev-sessao-b");
    expect(outra.status).toBe(403);
    expect(await outra.json()).toMatchObject({ erro: "proibido" });
    expect((await enviarJson(lojista, corpo, "?loja=Nao_E_Slug")).status).toBe(400);

    const admin = await jwt(await usuario([], true));
    expect((await enviarJson(admin, corpo)).status).toBe(400);
    expect((await enviarJson(admin, corpo, "?loja=dev-sessao-b")).status).toBe(201);
    expect(
      (
        await enviarCsv(
          admin,
          "pedido,variante,motivo,data\n5551000000002,45002,outro,2026-12-01",
          "?loja=dev-sessao-b",
        )
      ).status,
    ).toBe(200);
    expect(await sql`select 1 from public.devolucoes where loja_id = ${b.id}`).toHaveLength(2);

    const ninguem = await jwt(await usuario([]));
    expect((await enviarJson(ninguem, corpo, "?loja=dev-sessao-a")).status).toBe(403);
  });

  it("recusa sessão com outra assinatura, vencida ou sem o papel authenticated", async () => {
    await semear("dev-sessao-ruim");
    const id = await usuario([]);
    const ruins = [
      await jwt(id, {}, "outro-segredo-qualquer-com-mais-de-32-caracteres"),
      await jwt(id, { exp: Math.floor(Date.now() / 1000) - 10 }),
      await jwt(id, { role: "anon" }),
      await jwt(id, { aud: "outra" }),
      "nao.e.jwt",
    ];
    for (const t of ruins) expect((await enviarJson(t, corpo, "?loja=dev-sessao-ruim")).status).toBe(401);
  });

  it("sem rotas de Devolução quando a API sobe sem elas", async () => {
    const semDevolucoes = criarApp(deps);
    expect((await semDevolucoes.request("/v1/devolucoes", { method: "POST" })).status).toBe(404);
  });
});
