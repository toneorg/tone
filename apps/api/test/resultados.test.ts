// Resultados do painel (issue #28) contra o banco de testes: os números da rota batem com consultas
// SQL diretas numa Loja de fixture, as células com menos de 20 Clientes somem (RF-805), o período
// respeita o fuso de São Paulo, e o cálculo puro (período, Uplift, amostra insuficiente).
import { randomUUID } from "node:crypto";
import { MINIMO_POR_CELULA, type RespostaResultados, resolverPeriodo } from "@tone/contracts";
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
import { intervaloDoPeriodo, montarResultados } from "../src/resultados/calculo.ts";
import { type ContagensResultados, repositorioResultados } from "../src/resultados/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const SEGREDO_JWT = "segredo-jwt-de-teste-dos-resultados-com-mais-de-32";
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

async function lojista(lojas: string[]) {
  const id = randomUUID();
  await sql`insert into auth.users (id, email) values (${id}, ${`${id}@tone.test`})`;
  for (const l of lojas) await sql`insert into public.usuarios_loja (user_id, loja_id) values (${id}, ${l})`;
  const exp = Math.floor(Date.now() / 1000) + 600;
  return Jwt.sign({ sub: id, role: "authenticated", aud: "authenticated", exp }, SEGREDO_JWT, "HS256");
}

async function resultados(token: string, query: string) {
  const res = await app.request(`/v1/painel/resultados?${query}`, { headers: { authorization: `Bearer ${token}` } });
  return { status: res.status, corpo: (await res.json()) as RespostaResultados };
}

/** Novembro de 2026 em São Paulo. */
const PERIODO = "de=2026-11-01&ate=2026-11-30";
const INICIO = "2026-11-01T00:00:00-03:00";
const FIM = "2026-12-01T00:00:00-03:00";

async function criarLoja(slug: string) {
  const [l] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, plataforma, status) values (${slug}, ${slug}, 'shopify', 'ativa') returning id`;
  return l!.id;
}

/** Linha, Tom e Variante da Loja, para Recomendações e itens atribuídos. */
async function catalogo(loja: string) {
  const [marca] = await sql<
    { id: string }[]
  >`insert into public.marcas (nome) values (${`Marca ${loja}`}) returning id`;
  const [linha] = await sql<{ id: string }[]>`
    insert into public.linhas (marca_id, nome, loja_id) values (${marca!.id}, 'Fit', ${loja}) returning id`;
  const [tom] = await sql<{ id: string }[]>`
    insert into public.tons (linha_id, codigo, posicao) values (${linha!.id}, '230', 1) returning id`;
  const [produto] = await sql<{ id: string }[]>`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id) values (${loja}, 'p-1', 'fit', ${linha!.id})
    returning id`;
  const [variante] = await sql<{ id: string }[]>`
    insert into public.variantes_loja (loja_id, externo_id, produto_id, tom_id) values (${loja}, 'v-1', ${produto!.id}, ${tom!.id})
    returning id`;
  return { linha: linha!.id, tom: tom!.id, variante: variante!.id };
}

type Visitante = { id: string; grupo: "tone" | "controle" };

async function visitantes(loja: string, prefixo: string, grupo: Visitante["grupo"], n: number): Promise<Visitante[]> {
  const lista = Array.from({ length: n }, (_, i) => ({ loja_id: loja, id: `${prefixo}-${grupo}-${i}`, grupo }));
  await sql`insert into public.visitantes ${sql(lista)}`;
  return lista.map(({ id }) => ({ id, grupo }));
}

async function evento(loja: string, v: Visitante, tipo: string, em: string) {
  await sql`insert into public.eventos (loja_id, visitante_id, grupo, tipo, em) values (${loja}, ${v.id}, ${v.grupo}, ${tipo}, ${em})`;
}

let numeroPedido = 0;
async function pedido(loja: string, v: Visitante | null, total: number, em: string, grupo = v?.grupo, moeda = "BRL") {
  numeroPedido += 1;
  const [p] = await sql<{ id: string }[]>`
    insert into public.pedidos (loja_id, externo_id, origem, visitante_id, grupo, total, moeda, criado_em)
    values (${loja}, ${`pedido-${numeroPedido}`}, 'shopify', ${v?.id ?? null}, ${grupo ?? null}, ${total}, ${moeda}, ${em})
    returning id`;
  return p!.id;
}

/**
 * Loja de fixture com números acima do mínimo e casos de borda: Pedido antes da primeira PDP (não
 * converte), evento e Pedido fora do período, Pedido em outra moeda (não soma), Visitante do controle com evento do funil (não entra
 * no funil), Loja vizinha com dados (não vaza), Devolução por tom que prevalece sobre a Pergunta.
 */
async function semear(slug: string) {
  const loja = await criarLoja(slug);
  const cat = await catalogo(loja);
  const tone = await visitantes(loja, slug, "tone", 60);
  const controle = await visitantes(loja, slug, "controle", 120);
  const dia = (d: number, h = 12) => `2026-11-${String(d).padStart(2, "0")}T${String(h).padStart(2, "0")}:00:00-03:00`;

  for (const [i, v] of tone.entries()) {
    await evento(loja, v, "botao_elegivel", dia(5));
    if (i < 45) await evento(loja, v, i % 2 ? "botao_visto" : "selo_visto", dia(5));
    if (i < 35) await evento(loja, v, "widget_aberto", dia(5));
    if (i < 30) {
      const [rec] = await sql<{ id: string }[]>`
        insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, tom_id, confianca, criado_em)
        values (${loja}, ${v.id}, ${cat.linha}, 'quiz', ${cat.tom}, 'media', ${dia(5)}) returning id`;
      if (i < 26) await evento(loja, v, "carrinho", dia(5));
      if (i < 24) {
        const p = await pedido(loja, v, 100 + i, dia(6));
        const [item] = await sql<{ id: string }[]>`
          insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
          values (${loja}, ${p}, 'v-1', ${cat.variante}, 1, 100, ${rec!.id}) returning id`;
        // 22 respondem: 18 certo, 3 mais_claro, 1 ainda_nao_usei; o item 0 tem Devolução por tom.
        if (i < 22) {
          const resposta = i < 18 ? "certo" : i < 21 ? "mais_claro" : "ainda_nao_usei";
          await sql`insert into public.acertos (pedido_item_id, loja_id, resposta, respondido_em)
            values (${item!.id}, ${loja}, ${resposta}, now())`;
        }
        if (i === 0) {
          await sql`insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem)
            values (${loja}, ${item!.id}, 'mais_escuro', '2026-11-20', 'csv')`;
        }
      }
    }
    // Compra sem Recomendação: converte, não é atribuída.
    if (i >= 50 && i < 54) await pedido(loja, v, 80, dia(7));
  }
  for (const [i, v] of controle.entries()) {
    await evento(loja, v, "botao_elegivel", dia(10));
    if (i < 24) await pedido(loja, v, 90, dia(11));
  }

  // Bordas: Pedido antes da primeira PDP; evento do funil no controle; fora do período; Pedido sem Visitante.
  await pedido(loja, controle[10]!, 500, dia(2));
  await evento(loja, controle[11]!, "widget_aberto", dia(10));
  await evento(loja, tone[59]!, "botao_elegivel", "2026-12-01T00:00:00-03:00");
  await pedido(loja, tone[58]!, 300, "2026-12-01T00:00:00-03:00");
  await pedido(loja, null, 70, dia(15), "controle");
  await pedido(loja, controle[30]!, 40, dia(12), "controle", "USD");

  const vizinha = await criarLoja(`${slug}-vizinha`);
  const [v] = await visitantes(vizinha, slug, "tone", 1);
  await evento(vizinha, v!, "botao_elegivel", dia(5));
  await pedido(vizinha, v!, 999, dia(6));
  return loja;
}

/** As mesmas métricas, escritas de novo em SQL direto, sem passar pela API. */
async function direto(loja: string) {
  const grupo = async (g: string) => {
    const [r] = await sql<{ visitantes: number; compradores: number; receita: number }[]>`
      select
        (select count(distinct visitante_id) from public.eventos
          where loja_id = ${loja} and grupo = ${g} and tipo = 'botao_elegivel' and em >= ${INICIO} and em < ${FIM})::int as visitantes,
        (select count(distinct p.visitante_id) from public.pedidos p
          where p.loja_id = ${loja} and p.moeda = 'BRL' and p.criado_em < ${FIM} and p.criado_em >= (
            select min(e.em) from public.eventos e where e.loja_id = p.loja_id and e.visitante_id = p.visitante_id
              and e.tipo = 'botao_elegivel' and e.em >= ${INICIO} and e.em < ${FIM}) and p.grupo = ${g})::int as compradores,
        (select coalesce(sum(p.total), 0) from public.pedidos p
          where p.loja_id = ${loja} and p.moeda = 'BRL' and p.criado_em < ${FIM} and p.criado_em >= (
            select min(e.em) from public.eventos e where e.loja_id = p.loja_id and e.visitante_id = p.visitante_id
              and e.tipo = 'botao_elegivel' and e.em >= ${INICIO} and e.em < ${FIM}) and p.grupo = ${g})::float8 as receita`;
    return r!;
  };
  const funil = async (tipos: string[]) => {
    const [r] = await sql<{ n: number }[]>`
      select count(distinct visitante_id)::int as n from public.eventos
      where loja_id = ${loja} and grupo = 'tone' and tipo = any (${tipos}) and em >= ${INICIO} and em < ${FIM}`;
    return r!.n;
  };
  const [rec] = await sql<{ n: number }[]>`
    select count(distinct visitante_id)::int as n from public.recomendacoes
    where loja_id = ${loja} and criado_em >= ${INICIO} and criado_em < ${FIM}`;
  const [atr] = await sql<{ n: number; receita: number }[]>`
    select count(*)::int as n, coalesce(sum(total), 0)::float8 as receita from public.pedidos
    where loja_id = ${loja} and criado_em >= ${INICIO} and criado_em < ${FIM}
      and id in (select pedido_id from public.pedido_itens where loja_id = ${loja} and recomendacao_id is not null)`;
  const [acerto] = await sql<{ certos: number; avaliados: number }[]>`
    select (count(*) filter (where d.id is null and a.resposta = 'certo'))::int as certos,
      (count(*) filter (where d.motivo in ('mais_claro', 'mais_escuro', 'subtom')
        or (a.resposta is not null and a.resposta <> 'ainda_nao_usei')))::int as avaliados
    from public.pedido_itens pi
    join public.pedidos p on p.id = pi.pedido_id
    left join public.acertos a on a.pedido_item_id = pi.id
    left join public.devolucoes d on d.pedido_item_id = pi.id
    where pi.loja_id = ${loja} and pi.recomendacao_id is not null and p.criado_em >= ${INICIO} and p.criado_em < ${FIM}`;
  return {
    tone: await grupo("tone"),
    controle: await grupo("controle"),
    expostos: await funil(["botao_visto", "selo_visto"]),
    aberturas: await funil(["widget_aberto"]),
    carrinho: await funil(["carrinho"]),
    recomendacoes: rec!.n,
    atribuidos: atr!,
    acerto: acerto!,
  };
}

describe("GET /v1/painel/resultados", () => {
  let loja: string;
  let token: string;
  beforeAll(async () => {
    loja = await semear("resultados-fixture");
    token = await lojista([loja]);
  });

  it("bate com as consultas SQL diretas na Loja de fixture", async () => {
    const { status, corpo } = await resultados(token, `loja=resultados-fixture&${PERIODO}`);
    expect(status).toBe(200);
    const d = await direto(loja);

    // Conferência da própria fixture, para o teste não passar com as duas contas erradas do mesmo jeito.
    expect(d.tone).toEqual({ visitantes: 60, compradores: 28, receita: expect.closeTo(24 * 100 + 276 + 4 * 80, 6) });
    expect(d.controle).toEqual({ visitantes: 120, compradores: 24, receita: 2160 });

    expect(corpo.periodo).toEqual({ de: "2026-11-01", ate: "2026-11-30" });
    expect(corpo.moeda).toBe("BRL");
    expect(corpo.funil).toEqual({
      expostos: d.expostos,
      aberturas: d.aberturas,
      recomendacoes: d.recomendacoes,
      carrinho: d.carrinho,
      pedidos_atribuidos: d.atribuidos.n,
      receita: d.atribuidos.receita,
    });
    for (const g of ["tone", "controle"] as const) {
      expect(corpo[g].visitantes).toBe(d[g].visitantes);
      expect(corpo[g].conversao?.taxa).toBeCloseTo(d[g].compradores / d[g].visitantes, 9);
      expect(corpo[g].receita_por_visitante).toBeCloseTo(d[g].receita / d[g].visitantes, 9);
    }
    expect(corpo.uplift.conversao?.diferenca).toBeCloseTo(28 / 60 - 24 / 120, 9);
    expect(corpo.uplift.conversao!.baixo).toBeGreaterThan(0);
    expect(corpo.uplift.receita_por_visitante?.diferenca).toBeCloseTo(d.tone.receita / 60 - 2160 / 120, 9);
    // 20% de conversão no controle pede ~1.700 Visitantes por grupo para ver 20%: amostra insuficiente.
    expect(corpo.uplift.amostra.suficiente).toBe(false);
    expect(corpo.uplift.amostra.necessaria_por_grupo).toBeGreaterThan(120);
    expect(d.acerto).toEqual({ certos: 17, avaliados: 21 });
    // As 21 avaliações vêm de 21 Visitantes distintas.
    expect(corpo.acerto_de_tom).toEqual({ avaliados: 21, fracao: 17 / 21 });
  });

  it("esconde as células com menos de 20 Clientes", async () => {
    const pequena = await criarLoja("resultados-pequena");
    const t = await visitantes(pequena, "pq", "tone", 45);
    const c = await visitantes(pequena, "pq", "controle", MINIMO_POR_CELULA - 1);
    for (const v of t) await evento(pequena, v, "botao_elegivel", "2026-11-05T12:00:00-03:00");
    for (const v of t.slice(0, 5)) await evento(pequena, v, "botao_visto", "2026-11-05T12:00:00-03:00");
    for (const v of c) await evento(pequena, v, "botao_elegivel", "2026-11-05T12:00:00-03:00");
    // 19 compradoras: taxa × Visitantes as revelaria, então conversão e receita somem.
    for (const v of t.slice(0, MINIMO_POR_CELULA - 1)) await pedido(pequena, v, 50, "2026-11-06T12:00:00-03:00");

    const { corpo } = await resultados(await lojista([pequena]), PERIODO);
    expect(corpo.tone).toEqual({ visitantes: 45, conversao: null, receita_por_visitante: null });
    expect(corpo.controle).toEqual({ visitantes: null, conversao: null, receita_por_visitante: null });
    expect(corpo.funil).toEqual({
      expostos: null,
      aberturas: null,
      recomendacoes: null,
      carrinho: null,
      pedidos_atribuidos: null,
      receita: null,
    });
    expect(corpo.uplift).toEqual({
      conversao: null,
      receita_por_visitante: null,
      amostra: { suficiente: false, necessaria_por_grupo: null },
    });
    expect(corpo.acerto_de_tom).toEqual({ avaliados: null, fracao: null });
  });

  it("o dia de `ate` vai até a meia-noite de São Paulo", async () => {
    const dias = await criarLoja("resultados-fuso");
    const vs = await visitantes(dias, "fz", "tone", 25);
    // 23:30 de 30/11 em São Paulo é 02:30 de 01/12 em UTC: entra.
    for (const v of vs) await evento(dias, v, "botao_elegivel", "2026-11-30T23:30:00-03:00");
    const t = await lojista([dias]);
    expect((await resultados(t, PERIODO)).corpo.tone.visitantes).toBe(25);
    expect((await resultados(t, "de=2026-12-01&ate=2026-12-01")).corpo.tone.visitantes).toBeNull();
  });

  it("recusa período inválido e Loja de outro", async () => {
    for (const q of ["de=2026-11-30&ate=2026-11-01", "de=2026-02-30", "de=2025-01-01&ate=2026-11-30", "ate=amanha"]) {
      expect((await resultados(token, q)).status).toBe(400);
    }
    const outra = await criarLoja("resultados-outra");
    expect((await resultados(await lojista([outra]), "loja=resultados-fixture")).status).toBe(403);
  });
});

describe("cálculo dos Resultados", () => {
  it("período padrão: os últimos 30 dias até hoje em São Paulo", () => {
    // 02:00 UTC de 01/12 ainda é 30/11 em São Paulo.
    expect(resolverPeriodo({}, new Date("2026-12-01T02:00:00Z"))).toEqual({ de: "2026-11-01", ate: "2026-11-30" });
    expect(resolverPeriodo({ ate: "2026-03-01" })).toEqual({ de: "2026-01-31", ate: "2026-03-01" });
    expect(resolverPeriodo({ de: "2026-01-01", ate: "2027-01-01" })).not.toBeNull();
    expect(resolverPeriodo({ de: "2026-01-01", ate: "2027-01-02" })).toBeNull();
    expect(intervaloDoPeriodo({ de: "2026-11-01", ate: "2026-11-30" })).toEqual({ inicio: INICIO, fim: FIM });
  });

  it("amostra suficiente quando os dois grupos passam do tamanho necessário", () => {
    const contagens = (n: number): ContagensResultados => ({
      moeda: "BRL",
      funil: {
        expostos: 0,
        aberturas: 0,
        recomendacoes: 0,
        carrinho: 0,
        pedidos_atribuidos: 0,
        clientes_atribuidos: 0,
        receita: 0,
      },
      grupos: {
        tone: { visitantes: n, compradores: Math.round(n * 0.3), media: 30, variancia: 100 },
        controle: { visitantes: n, compradores: Math.round(n * 0.2), media: 20, variancia: 100 },
      },
      acerto: { certos: 0, avaliados: 0, clientes: 0, fracao: null },
    });
    const periodo = { de: "2026-11-01", ate: "2026-11-30" };
    const pouco = montarResultados(periodo, contagens(100)).uplift.amostra;
    expect(pouco.suficiente).toBe(false);
    const necessaria = pouco.necessaria_por_grupo!;
    expect(montarResultados(periodo, contagens(necessaria)).uplift.amostra).toEqual({
      suficiente: true,
      necessaria_por_grupo: necessaria,
    });

    // Acerto de tom: 21 itens de 3 Clientes ainda é amostra pequena (RF-805 conta Clientes).
    const poucasClientes = { ...contagens(100), acerto: { certos: 20, avaliados: 21, clientes: 3, fracao: 20 / 21 } };
    expect(montarResultados(periodo, poucasClientes).acerto_de_tom).toEqual({ avaliados: null, fracao: null });
  });
});
