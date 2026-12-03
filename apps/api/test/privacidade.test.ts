// Webhooks de privacidade da Shopify (issue #23) contra o banco de testes: `customers/redact`,
// `customers/data_request` e `shop/redact`, com HMAC, idempotência e nada de dado pessoal no log.
import { afterAll, beforeEach, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import type { Campos } from "../src/log.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { passarRetencao } from "../src/runtime/retencao.ts";
import { lerChave } from "../src/seguranca/cifra.ts";
import { assinarCorpo } from "../src/seguranca/hmac.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { repositorioInstalacoes } from "../src/shopify/instalacoes.ts";
import { repositorioPedidosShopify } from "../src/shopify/pedidos.ts";
import { repositorioPrivacidade } from "../src/shopify/privacidade.ts";

const SEGREDO = "segredo-privacidade";
const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const logs: ({ msg: string } & Campos)[] = [];
const log = { info: (msg: string, c?: Campos) => logs.push({ msg, ...c }), erro: () => {} };
beforeEach(() => {
  logs.length = 0;
});

const app = criarApp({
  log,
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
  shopify: {
    clienteId: "cliente-id",
    segredo: SEGREDO,
    chaveToken: lerChave(Buffer.alloc(32, 3).toString("base64")),
    urlApi: "https://api.tone.test",
    instalacoes: repositorioInstalacoes(sql),
    pedidos: repositorioPedidosShopify(sql),
    privacidade: repositorioPrivacidade(sql),
  },
});

const webhook = (topico: string, shop: string, corpo: unknown, assinatura?: string) => {
  const texto = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
  return app.request("/shopify/webhooks", {
    method: "POST",
    body: texto,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Topic": topico,
      "X-Shopify-Shop-Domain": shop,
      "X-Shopify-Hmac-Sha256": assinatura ?? assinarCorpo(texto, SEGREDO),
    },
  });
};

const CLIENTE = 7_362_001;

type Semeada = { loja: string; shop: string; tons: string[] };

/**
 * Loja instalada com uma Linha de 3 Tons e, para cada Visitante pedido, Perfil com Âncora e Quiz,
 * Recomendação, evento e um Pedido atribuído com Pergunta de acerto respondida.
 */
async function semear(nome: string, visitantes: { id: string; cliente?: string; grupo?: string }[]): Promise<Semeada> {
  const shop = `${nome}.myshopify.com`;
  const [loja] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, dominios, plataforma, status)
    values (${nome}, ${nome}, ${[shop]}, 'shopify', 'ativa') returning id`;
  const lojaId = loja!.id;
  await sql`insert into public.lojas_shopify (loja_id, shop, token_cifrado) values (${lojaId}, ${shop}, 'v1.x')`;
  const [marca] = await sql<
    { id: string }[]
  >`insert into public.marcas (nome) values (${`Marca ${nome}`}) returning id`;
  const [linha] = await sql<{ id: string }[]>`
    insert into public.linhas (marca_id, nome, loja_id) values (${marca!.id}, 'Cobertura', ${lojaId}) returning id`;
  const tons = await sql<{ id: string }[]>`
    insert into public.tons ${sql(
      [1, 2, 3].map((n) => ({
        linha_id: linha!.id,
        codigo: String(100 + n * 10),
        nome: `Tom ${n}`,
        posicao: n,
        subtom: "neutro",
        lab_l: 80 - n * 5,
        lab_a: 12,
        lab_b: 22,
        hex: "#c8a080",
        cor_origem: "swatch",
        cor_confianca: 0.9,
      })),
    )} returning id`;
  const [t1, t2, t3] = tons.map((t) => t.id) as [string, string, string];
  const [produto] = await sql<{ id: string }[]>`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${lojaId}, 'p-1', 'base', ${linha!.id}) returning id`;
  const [variante] = await sql<{ id: string }[]>`
    insert into public.variantes_loja (loja_id, externo_id, sku, produto_id, tom_id, em_estoque)
    values (${lojaId}, 'v-2', 'CT-2', ${produto!.id}, ${t2}, true) returning id`;

  for (const [n, v] of visitantes.entries()) {
    const grupo = v.grupo ?? "tone";
    await sql`
      insert into public.visitantes (loja_id, id, grupo, cliente_externo_id)
      values (${lojaId}, ${v.id}, ${grupo}, ${v.cliente ?? null})`;
    await sql`
      insert into public.perfis (loja_id, visitante_id, consentido_em, ancora_tom_id, quiz)
      values (${lojaId}, ${v.id}, now(), ${t1}, ${sql.json({ cobertura: "media" })})`;
    const [rec] = await sql<{ id: string }[]>`
      insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, ancora_tom_id, tom_id, alternativas, confianca)
      values (${lojaId}, ${v.id}, ${linha!.id}, 'ancora', ${t1}, ${t2}, ${[t3]}::uuid[], 'alta') returning id`;
    await sql`
      insert into public.eventos (loja_id, visitante_id, grupo, tipo, linha_id)
      values (${lojaId}, ${v.id}, ${grupo}, 'botao_visto', ${linha!.id})`;
    const [pedido] = await sql<{ id: string }[]>`
      insert into public.pedidos (loja_id, externo_id, origem, visitante_id, cliente_externo_id, grupo, total)
      values (${lojaId}, ${`ped-${nome}-${n}`}, 'shopify', ${v.id}, ${v.cliente ?? null}, ${grupo}, 89.9) returning id`;
    const [item] = await sql<{ id: string }[]>`
      insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
      values (${lojaId}, ${pedido!.id}, 'v-2', ${variante!.id}, 1, 89.9, ${rec!.id}) returning id`;
    await sql`
      insert into public.acertos (pedido_item_id, loja_id, resposta, respondido_em)
      values (${item!.id}, ${lojaId}, 'mais_claro', now())`;
    await sql`
      insert into public.evidencias (ancora_tom_id, tom_id, sinal, origem, pedido_item_id)
      values (${t1}, ${t2}, -1, 'acerto', ${item!.id})`;
  }
  await sql`insert into public.uso_mensal (loja_id, mes, recomendacoes_cobradas) values (${lojaId}, '2026-12-01', 5)`;
  return { loja: lojaId, shop, tons: [t1, t2, t3] };
}

const contar = async (tabela: string, lojaId: string) => {
  const [r] = await sql<{ n: number }[]>`select count(*)::int as n from ${sql(tabela)} where loja_id = ${lojaId}`;
  return r!.n;
};

/** Nenhuma linha de log traz o id da cliente nem ids de pedido. */
const logSemDadoPessoal = () => {
  const texto = JSON.stringify(logs);
  expect(texto).not.toContain(String(CLIENTE));
  expect(texto).not.toContain("ped-");
};

describe("HMAC e corpo", () => {
  it("recusa os três tópicos sem a assinatura certa, sem mexer em nada", async () => {
    const s = await semear("pv-hmac", [{ id: "visitante-hmac-1", cliente: String(CLIENTE) }]);
    for (const topico of ["customers/data_request", "customers/redact", "shop/redact"]) {
      expect((await webhook(topico, s.shop, { customer: { id: CLIENTE } }, "errada")).status).toBe(401);
    }
    expect(await contar("visitantes", s.loja)).toBe(1);
  });

  it("corpo assinado mas inválido: 400 (a Shopify reenvia)", async () => {
    const s = await semear("pv-invalido", []);
    expect((await webhook("customers/redact", s.shop, "não é json")).status).toBe(400);
    expect((await webhook("customers/redact", s.shop, { customer: {} })).status).toBe(400);
    expect((await webhook("customers/data_request", s.shop, { customer: { id: 1 } })).status).toBe(400);
  });

  it("loja desconhecida: 200, sem nada a fazer", async () => {
    for (const topico of ["customers/data_request", "customers/redact", "shop/redact"]) {
      const corpo = { customer: { id: 1 }, data_request: { id: 9 }, shop_domain: "x" };
      expect((await webhook(topico, "nunca-instalou.myshopify.com", corpo)).status).toBe(200);
    }
    expect(logs.filter((l) => l.msg === "shopify_privacidade").every((l) => l.loja === null)).toBe(true);
  });
});

describe("customers/redact", () => {
  it("apaga Visitantes, Perfil, Recomendações, eventos e itens dela; o Pedido fica só com grupo e total", async () => {
    const s = await semear("pv-redact", [
      { id: "visitante-logada-1", cliente: String(CLIENTE) },
      // Comprou deslogada num aparelho: o Visitante só aparece pelo pedido, que a Shopify lista.
      { id: "visitante-deslogada-1" },
      { id: "visitante-outra-1", cliente: "999" },
    ]);
    const corpo = {
      shop_id: 1,
      shop_domain: s.shop,
      customer: { id: CLIENTE, email: "ela@exemplo.com", phone: "+5511999999999" },
      orders_to_redact: [1, "ped-pv-redact-1"],
    };
    expect((await webhook("customers/redact", s.shop, corpo)).status).toBe(200);

    const visitantes = await sql`select id from public.visitantes where loja_id = ${s.loja} order by id`;
    expect(visitantes.map((v) => v.id)).toEqual(["visitante-outra-1"]);
    expect(await contar("perfis", s.loja)).toBe(1);
    expect(await contar("recomendacoes", s.loja)).toBe(1);
    expect(await contar("eventos", s.loja)).toBe(1);

    const pedidos = await sql`
      select externo_id, visitante_id, cliente_externo_id, grupo, total::float8 as total,
        (select count(*)::int from public.pedido_itens i where i.pedido_id = p.id) as itens
      from public.pedidos p where loja_id = ${s.loja} order by externo_id`;
    expect(pedidos).toHaveLength(3);
    const apagados = pedidos.filter((p) => String(p.externo_id).startsWith("apagado-"));
    expect(apagados).toHaveLength(2);
    for (const p of apagados) {
      expect(p).toMatchObject({ visitante_id: null, cliente_externo_id: null, grupo: "tone", total: 89.9, itens: 0 });
    }
    expect(pedidos.find((p) => p.externo_id === "ped-pv-redact-2")).toMatchObject({
      cliente_externo_id: "999",
      itens: 1,
    });
    expect(await contar("acertos", s.loja)).toBe(1);
    // A evidência Âncora→Tom fica, sem apontar para o item dela.
    const [ev] = await sql<{ soltas: number }[]>`
      select count(*)::int as soltas from public.evidencias where ancora_tom_id = ${s.tons[0]!} and pedido_item_id is null`;
    expect(ev!.soltas).toBe(2);
    expect(await contar("uso_mensal", s.loja)).toBe(1);

    const [registro] = logs.filter((l) => l.msg === "shopify_privacidade");
    expect(registro).toMatchObject({
      topico: "customers/redact",
      loja: "pv-redact",
      visitantes: 2,
      pedidos_anonimizados: 2,
      pedidos_apagados: 0,
    });
    logSemDadoPessoal();
    expect(JSON.stringify(logs)).not.toContain("ela@exemplo.com");
  });

  it("é idempotente e apaga o Pedido que fica sem grupo; não toca na mesma cliente em outra Loja", async () => {
    const s = await semear("pv-redact-2", [{ id: "visitante-r2-1", cliente: String(CLIENTE) }]);
    const outra = await semear("pv-redact-outra", [{ id: "visitante-r2-1", cliente: String(CLIENTE) }]);
    await sql`
      insert into public.pedidos (loja_id, externo_id, origem, cliente_externo_id, total)
      values (${s.loja}, 'ped-sem-grupo', 'shopify', ${String(CLIENTE)}, 50)`;
    const corpo = { customer: { id: String(CLIENTE) }, orders_to_redact: [] };
    expect((await webhook("customers/redact", s.shop, corpo)).status).toBe(200);
    expect((await webhook("customers/redact", s.shop, corpo)).status).toBe(200);

    expect(await contar("visitantes", s.loja)).toBe(0);
    const pedidos = await sql`select externo_id from public.pedidos where loja_id = ${s.loja}`;
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]?.externo_id).toMatch(/^apagado-/);
    expect(logs.filter((l) => l.msg === "shopify_privacidade")[1]).toMatchObject({
      visitantes: 0,
      pedidos_anonimizados: 0,
    });
    expect(await contar("visitantes", outra.loja)).toBe(1);
    expect(await contar("perfis", outra.loja)).toBe(1);
  });
});

describe("customers/data_request", () => {
  it("grava uma Solicitação de dados com Perfil, Recomendações, eventos e pedidos dela, uma vez só", async () => {
    const s = await semear("pv-dados", [
      { id: "visitante-dados-1", cliente: String(CLIENTE) },
      { id: "visitante-dados-2", cliente: "999" },
    ]);
    const corpo = {
      shop_id: 1,
      shop_domain: s.shop,
      orders_requested: [],
      customer: { id: CLIENTE, email: "ela@exemplo.com" },
      data_request: { id: 9999 },
    };
    expect((await webhook("customers/data_request", s.shop, corpo)).status).toBe(200);
    expect((await webhook("customers/data_request", s.shop, corpo)).status).toBe(200);

    const solicitacoes = await sql<{ externo_id: string; cliente_externo_id: string; dados: any; dias: number }[]>`
      select externo_id, cliente_externo_id, dados, round(extract(epoch from expira_em - criado_em) / 86400)::int as dias
      from public.solicitacoes_de_dados where loja_id = ${s.loja}`;
    expect(solicitacoes).toHaveLength(1);
    const [sol] = solicitacoes;
    expect(sol).toMatchObject({ externo_id: "9999", cliente_externo_id: String(CLIENTE), dias: 30 });
    expect(sol!.dados.cliente).toBe(String(CLIENTE));
    expect(sol!.dados.visitantes).toHaveLength(1);
    const [v] = sol!.dados.visitantes;
    expect(v).toMatchObject({ id: "visitante-dados-1", grupo: "tone" });
    expect(v.perfil).toMatchObject({
      ancora: { marca: "Marca pv-dados", linha: "Cobertura", codigo: "110", nome: "Tom 1" },
      quiz: { cobertura: "media" },
    });
    expect(v.recomendacoes).toEqual([
      expect.objectContaining({
        entrada: "ancora",
        linha: { marca: "Marca pv-dados", linha: "Cobertura" },
        tom: expect.objectContaining({ codigo: "120" }),
        alternativas: ["130"],
        confianca: "alta",
      }),
    ]);
    expect(v.eventos).toEqual([expect.objectContaining({ tipo: "botao_visto" })]);
    expect(sol!.dados.pedidos).toEqual([
      expect.objectContaining({
        pedido: "ped-pv-dados-0",
        itens: [expect.objectContaining({ variante: "v-2", recomendado: true, pergunta_de_acerto: expect.anything() })],
      }),
    ]);
    // E-mail e telefone que a Shopify manda não são guardados.
    expect(JSON.stringify(sol!.dados)).not.toContain("ela@exemplo.com");
    logSemDadoPessoal();
  });

  it("customers/redact apaga a Solicitação dela; a retenção apaga as vencidas", async () => {
    const s = await semear("pv-dados-2", [{ id: "visitante-d2-1", cliente: String(CLIENTE) }]);
    await webhook("customers/data_request", s.shop, { customer: { id: CLIENTE }, data_request: { id: 1 } });
    await webhook("customers/data_request", s.shop, { customer: { id: 555 }, data_request: { id: 2 } });
    expect(await contar("solicitacoes_de_dados", s.loja)).toBe(2);
    await webhook("customers/redact", s.shop, { customer: { id: CLIENTE } });
    expect(await contar("solicitacoes_de_dados", s.loja)).toBe(1);

    await sql`update public.solicitacoes_de_dados set expira_em = now() - interval '1 second' where loja_id = ${s.loja}`;
    await passarRetencao(dadosRuntime(sql), log);
    expect(await contar("solicitacoes_de_dados", s.loja)).toBe(0);
    expect(logs).toContainEqual(expect.objectContaining({ msg: "retencao_solicitacoes", apagados: 1 }));
  });
});

describe("shop/redact", () => {
  it("instalada (reinstalou antes das 48 h): não apaga nada", async () => {
    const s = await semear("pv-loja-instalada", [{ id: "visitante-li-1" }]);
    expect((await webhook("shop/redact", s.shop, { shop_id: 1, shop_domain: s.shop })).status).toBe(200);
    expect(await contar("visitantes", s.loja)).toBe(1);
    expect(logs.find((l) => l.msg === "shopify_privacidade")).toMatchObject({ loja: null });
  });

  it("desinstalada: apaga Visitantes, Pedidos, Solicitações e token; ficam Loja, catálogo e uso da Faixa", async () => {
    const s = await semear("pv-loja", [
      { id: "visitante-loja-1", cliente: String(CLIENTE) },
      { id: "visitante-loja-2", grupo: "controle" },
    ]);
    await webhook("customers/data_request", s.shop, { customer: { id: CLIENTE }, data_request: { id: 3 } });
    await webhook("app/uninstalled", s.shop, {});
    const corpo = { shop_id: 1, shop_domain: s.shop };
    expect((await webhook("shop/redact", s.shop, corpo)).status).toBe(200);
    expect((await webhook("shop/redact", s.shop, corpo)).status).toBe(200);

    for (const tabela of [
      "visitantes",
      "perfis",
      "recomendacoes",
      "eventos",
      "pedidos",
      "pedido_itens",
      "acertos",
      "solicitacoes_de_dados",
    ]) {
      expect(await contar(tabela, s.loja), tabela).toBe(0);
    }
    const [inst] = await sql`select token_cifrado, escopos from public.lojas_shopify where loja_id = ${s.loja}`;
    expect(inst).toEqual({ token_cifrado: "", escopos: [] });
    expect(await contar("produtos_loja", s.loja)).toBe(1);
    expect(await contar("uso_mensal", s.loja)).toBe(1);
    const [ev] = await sql<{ n: number }[]>`
      select count(*)::int as n from public.evidencias where ancora_tom_id = ${s.tons[0]!} and pedido_item_id is null`;
    expect(ev!.n).toBe(2);
    expect(logs.filter((l) => l.msg === "shopify_privacidade" && l.topico === "shop/redact")).toEqual([
      expect.objectContaining({ loja: "pv-loja", visitantes: 2, pedidos: 2 }),
      expect.objectContaining({ loja: "pv-loja", visitantes: 0, pedidos: 0 }),
    ]);
    logSemDadoPessoal();
  });
});
