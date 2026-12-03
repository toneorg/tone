// Pergunta de acerto (issue #24) contra o banco de testes, com relógio simulado: cada regra de janela
// (5 dias depois de entregue, 10 sem entrega, até 60), exibições por Pedido e por visita, fechar,
// "ainda não usei" em 7 dias, Grupo de controle, Devolução por tom, e o efeito da resposta no Perfil
// e nas evidências Âncora→Tom.
import { RespostaAcertoPendente, RespostaErro } from "@tone/contracts";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { dadosAcerto } from "../src/runtime/acerto.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";

const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const id = (prefixo: string, n: number) =>
  `00000000-0000-4000-8000-${prefixo}${String(n).padStart(12 - prefixo.length, "0")}`;
const LOJA = id("70", 1);
const LINHA = id("70", 2);
const BIBLIOTECA = id("70", 3);
const tom = (n: number) => id("71", n); // 1 a 3 da Linha da Loja; 9 da Biblioteca (Âncora)
const ANCORA = tom(9);

// O relógio da API nos testes: cada caso parte do dia do pedido e anda em dias e horas.
const DIA_DO_PEDIDO = new Date("2026-10-01T12:00:00Z");
let agora = DIA_DO_PEDIDO;
const DIA = 24 * 60 * 60 * 1000;
const HORA = 60 * 60 * 1000;
const irPara = (dias: number, horas = 0) => {
  agora = new Date(DIA_DO_PEDIDO.getTime() + dias * DIA + horas * HORA);
};
const desde = (dias: number) => new Date(DIA_DO_PEDIDO.getTime() + dias * DIA);

const app = criarApp({
  log: { info: () => {}, erro: () => {} },
  versao: "teste",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  acertos: dadosAcerto(sql, () => agora),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
});

const ROTA = "/v1/lojas/ac-loja";
const pendente = (visitante: string) => app.request(`${ROTA}/acerto/pendente?visitante=${visitante}`);
const agir = (corpo: Record<string, unknown>) =>
  app.request(`${ROTA}/acerto`, {
    method: "POST",
    body: JSON.stringify(corpo),
    headers: { "Content-Type": "application/json" },
  });

/** O item pendente do Visitante, ou `null` (404 `acerto_nao_encontrado`). */
async function itemPendente(visitante: string): Promise<string | null> {
  const r = await pendente(visitante);
  if (r.status === 404) {
    expect(RespostaErro.parse(await r.json()).erro).toBe("acerto_nao_encontrado");
    return null;
  }
  expect(r.status).toBe(200);
  return RespostaAcertoPendente.parse(await r.json()).item;
}

let seq = 0;
type Compra = {
  grupo?: "tone" | "controle";
  entregueEm?: Date;
  /** Tons comprados; `recomendado: false` = item sem Recomendação. */
  itens?: { tom: number; recomendado?: boolean }[];
  /** Com Perfil (consentimento) gravado antes da Recomendação. */
  perfil?: boolean;
};

/** Visitante com Recomendação por Âncora e um Pedido no `DIA_DO_PEDIDO`. Devolve o Visitante e os itens. */
async function comprar(c: Compra = {}): Promise<{ visitante: string; itens: [string, ...string[]] }> {
  const visitante = `visitante-ac-${++seq}-${Date.now()}`;
  const grupo = c.grupo ?? "tone";
  await sql`insert into public.visitantes (loja_id, id, grupo) values (${LOJA}, ${visitante}, ${grupo})`;
  const recEm = desde(-1);
  if (c.perfil) {
    await sql`
      insert into public.perfis (loja_id, visitante_id, consentido_em, ancora_tom_id, expira_em)
      values (${LOJA}, ${visitante}, ${recEm}, ${ANCORA}, ${desde(180)})`;
  }
  const [rec] = await sql<{ id: string }[]>`
    insert into public.recomendacoes (loja_id, visitante_id, linha_id, entrada, ancora_tom_id, tom_id, confianca, criado_em)
    values (${LOJA}, ${visitante}, ${LINHA}, 'ancora', ${ANCORA}, ${tom(2)}, 'alta', ${recEm}) returning id`;
  const [pedido] = await sql<{ id: string }[]>`
    insert into public.pedidos (loja_id, externo_id, origem, visitante_id, grupo, total, criado_em, entregue_em)
    values (${LOJA}, ${`ac-pedido-${seq}`}, 'script', ${visitante}, ${grupo}, 100, ${DIA_DO_PEDIDO},
      ${c.entregueEm ?? null}) returning id`;
  const itens: string[] = [];
  for (const i of c.itens ?? [{ tom: 2 }]) {
    const [item] = await sql<{ id: string }[]>`
      insert into public.pedido_itens (loja_id, pedido_id, variante_externo_id, variante_id, qtd, preco, recomendacao_id)
      select ${LOJA}, ${pedido?.id ?? null}, v.externo_id, v.id, 1, 100, ${i.recomendado === false ? null : (rec?.id ?? null)}
      from public.variantes_loja v where v.loja_id = ${LOJA} and v.tom_id = ${tom(i.tom)}
      returning id`;
    itens.push(item?.id as string);
  }
  return { visitante, itens: itens as [string, ...string[]] };
}

beforeAll(async () => {
  await sql`
    insert into public.lojas (id, slug, nome, dominios, plataforma, status, controle_pct)
    values (${LOJA}, 'ac-loja', 'Loja AC', '{ac.com.br}', 'outra', 'ativa', 0)`;
  const [marca] = await sql`insert into public.marcas (nome) values ('Marca AC') returning id`;
  await sql`
    insert into public.linhas (id, marca_id, nome, loja_id, ativa) values
      (${LINHA}, ${marca?.id}, 'Base AC', ${LOJA}, true),
      (${BIBLIOTECA}, ${marca?.id}, 'Âncora AC', null, true)`;
  const tons = [1, 2, 3, 9].map((n) => ({
    id: tom(n),
    linha_id: n === 9 ? BIBLIOTECA : LINHA,
    codigo: String(200 + n * 10),
    nome: `Tom ${n}`,
    posicao: n,
    subtom: "quente",
    lab_l: 80 - n * 5,
    lab_a: 12,
    lab_b: 22,
    hex: "#c8a080",
    cor_origem: "swatch",
    cor_confianca: 0.9,
    swatch_url: `https://cdn.ac/tom-${n}.png`,
  }));
  await sql`insert into public.tons ${sql(tons)}`;
  const [produto] = await sql`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${LOJA}, 'ac-p', 'base-ac', ${LINHA}) returning id`;
  await sql`insert into public.variantes_loja ${sql(
    [1, 2, 3].map((n) => ({
      loja_id: LOJA,
      externo_id: `ac-v-${n}`,
      sku: `AC-${n}`,
      produto_id: produto?.id,
      tom_id: tom(n),
      em_estoque: true,
    })),
  )}`;
});

beforeEach(() => irPara(0));

describe("GET acerto/pendente: janela (RF-601)", () => {
  it("sem data de entregue, pergunta a partir de 10 dias depois do pedido", async () => {
    const { visitante } = await comprar();
    irPara(9, 23);
    expect(await itemPendente(visitante)).toBeNull();
    irPara(10);
    expect(await itemPendente(visitante)).not.toBeNull();
  });

  it("entregue, pergunta a partir de 5 dias depois de entregue, mesmo antes de 10 do pedido", async () => {
    const { visitante } = await comprar({ entregueEm: desde(2) });
    irPara(6, 23);
    expect(await itemPendente(visitante)).toBeNull();
    irPara(7);
    expect(await itemPendente(visitante)).not.toBeNull();
  });

  it("entregue tarde, espera os 5 dias mesmo depois de 10 do pedido", async () => {
    const { visitante } = await comprar({ entregueEm: desde(12) });
    irPara(16);
    expect(await itemPendente(visitante)).toBeNull();
    irPara(17);
    expect(await itemPendente(visitante)).not.toBeNull();
  });

  it("para de perguntar 60 dias depois do pedido", async () => {
    const { visitante } = await comprar();
    irPara(59, 23);
    expect(await itemPendente(visitante)).not.toBeNull();
    irPara(60);
    expect(await itemPendente(visitante)).toBeNull();
  });

  it("entregue perto do fim, a janela fecha antes de abrir", async () => {
    const { visitante } = await comprar({ entregueEm: desde(57) });
    for (const d of [30, 59, 61, 62]) {
      irPara(d);
      expect(await itemPendente(visitante)).toBeNull();
    }
  });

  it("devolve Linha, Tom comprado e o item, sem cache; o 404 vem com cache privado", async () => {
    const { visitante, itens } = await comprar();
    irPara(10);
    const r = await pendente(visitante);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(RespostaAcertoPendente.parse(await r.json())).toEqual({
      item: itens[0],
      linha: { id: LINHA, nome: "Base AC", marca: "Marca AC" },
      tom: { id: tom(2), codigo: "220", nome: "Tom 2", hex: "#c8a080", swatch_url: "https://cdn.ac/tom-2.png" },
    });
    irPara(9);
    const vazio = await pendente(visitante);
    expect(vazio.status).toBe(404);
    expect(vazio.headers.get("cache-control")).toBe("private, max-age=3600");
  });
});

describe("GET acerto/pendente: quem recebe", () => {
  it("Grupo de controle nunca recebe (RF-105)", async () => {
    const { visitante } = await comprar({ grupo: "controle" });
    irPara(10);
    expect(await itemPendente(visitante)).toBeNull();
  });

  it("só item com Recomendação (G20), e só para o Visitante do Pedido", async () => {
    const { visitante } = await comprar({ itens: [{ tom: 1, recomendado: false }] });
    const outro = await comprar();
    irPara(10);
    expect(await itemPendente(visitante)).toBeNull();
    expect(await itemPendente(`${outro.visitante}x`)).toBeNull();
    expect(await itemPendente("visitante-sem-pedido")).toBeNull();
  });

  it("Devolução por tom do item prevalece (RF-702)", async () => {
    const { visitante, itens } = await comprar();
    await sql`
      insert into public.devolucoes (loja_id, pedido_item_id, motivo, data, origem)
      values (${LOJA}, ${itens[0]}, 'mais_claro', '2026-10-08', 'api')`;
    irPara(10);
    expect(await itemPendente(visitante)).toBeNull();
  });

  it("entrada inválida é 400", async () => {
    expect((await app.request(`${ROTA}/acerto/pendente?visitante=x`)).status).toBe(400);
    expect((await agir({ visitante: "visitante-ac-x", item: "nao-uuid", acao: "exibida" })).status).toBe(400);
    expect((await agir({ visitante: "visitante-ac-x", item: tom(1), acao: "respondida" })).status).toBe(400);
  });
});

describe("POST acerto: exibições e fechar (RF-605)", () => {
  const exibir = (visitante: string, item: string) => agir({ visitante, item, acao: "exibida" });
  const exibicoes = async (item: string) =>
    (await sql<{ exibicoes: number }[]>`select exibicoes from public.acertos where pedido_item_id = ${item}`)[0]
      ?.exibicoes ?? 0;

  it("duas exibições por Pedido; na mesma visita (12 h) não conta outra e segue pendente", async () => {
    const { visitante, itens } = await comprar();
    const item = itens[0];
    irPara(10);
    expect((await exibir(visitante, item)).status).toBe(204);
    irPara(10, 3);
    expect((await exibir(visitante, item)).status).toBe(204);
    expect(await exibicoes(item)).toBe(1);

    irPara(11);
    await exibir(visitante, item);
    expect(await exibicoes(item)).toBe(2);
    irPara(11, 11);
    expect(await itemPendente(visitante)).toBe(item); // ainda a visita da 2ª exibição
    irPara(11, 12);
    expect(await itemPendente(visitante)).toBeNull();
    expect((await exibir(visitante, item)).status).toBe(404);
  });

  it("as exibições somam os itens do Pedido", async () => {
    const { visitante, itens } = await comprar({ itens: [{ tom: 1 }, { tom: 2 }] });
    irPara(10);
    const a = (await itemPendente(visitante)) as string;
    const b = itens.find((i) => i !== a) as string;
    expect(itens).toContain(a);
    await exibir(visitante, a);
    await agir({ visitante, item: a, acao: "respondida", resposta: "certo" });
    irPara(11);
    expect(await itemPendente(visitante)).toBe(b);
    await exibir(visitante, b);
    irPara(12);
    expect(await itemPendente(visitante)).toBeNull();
  });

  it("fechar encerra o Pedido", async () => {
    const { visitante, itens } = await comprar({ itens: [{ tom: 1 }, { tom: 2 }] });
    irPara(10);
    expect((await agir({ visitante, item: itens[0], acao: "fechada" })).status).toBe(204);
    expect(await itemPendente(visitante)).toBeNull();
    irPara(20);
    expect(await itemPendente(visitante)).toBeNull();
  });

  it("item que não está pendente para o Visitante é 404", async () => {
    const { visitante, itens } = await comprar();
    const outro = await comprar();
    irPara(9);
    expect((await exibir(visitante, itens[0])).status).toBe(404);
    irPara(10);
    expect((await exibir(outro.visitante, itens[0])).status).toBe(404);
  });
});

describe("POST acerto: resposta (RF-604, RF-606)", () => {
  const responder = (visitante: string, item: string, resposta: string) =>
    agir({ visitante, item, acao: "respondida", resposta });
  const correcoes = async (visitante: string) =>
    (
      await sql<{ correcoes: unknown[] }[]>`
      select correcoes from public.perfis where loja_id = ${LOJA} and visitante_id = ${visitante}`
    )[0]?.correcoes;
  const evidencias = (item: string) =>
    sql<{ ancora_tom_id: string; tom_id: string; sinal: number; origem: string }[]>`
      select ancora_tom_id, tom_id, sinal, origem from public.evidencias where pedido_item_id = ${item}`;

  it("'ainda não usei' pergunta de novo em 7 dias, dentro da janela", async () => {
    const { visitante, itens } = await comprar();
    const item = itens[0];
    irPara(10);
    expect((await responder(visitante, item, "ainda_nao_usei")).status).toBe(204);
    expect(await itemPendente(visitante)).toBeNull();
    irPara(16, 23);
    expect(await itemPendente(visitante)).toBeNull();
    irPara(17);
    expect(await itemPendente(visitante)).toBe(item);
    expect((await responder(visitante, item, "certo")).status).toBe(204);
    expect(await itemPendente(visitante)).toBeNull();
    expect(await evidencias(item)).toHaveLength(1);
  });

  it("'ainda não usei' perto do fim não reabre depois de 60 dias", async () => {
    const { visitante, itens } = await comprar();
    irPara(55);
    await responder(visitante, itens[0], "ainda_nao_usei");
    irPara(62);
    expect(await itemPendente(visitante)).toBeNull();
  });

  it("'mais clara' corrige o Perfil e grava evidência contra o par Âncora→Tom", async () => {
    const { visitante, itens } = await comprar({ perfil: true });
    const item = itens[0];
    irPara(10);
    expect((await responder(visitante, item, "mais_claro")).status).toBe(204);
    expect(await correcoes(visitante)).toEqual([
      { resposta: "mais_claro", subtom: "quente", em: desde(10).toISOString() },
    ]);
    expect(await evidencias(item)).toEqual([{ ancora_tom_id: ANCORA, tom_id: tom(2), sinal: -1, origem: "acerto" }]);
    const [a] = await sql`select resposta, exibicoes from public.acertos where pedido_item_id = ${item}`;
    expect(a).toEqual({ resposta: "mais_claro", exibicoes: 1 });
    // Respondida, não se responde de novo.
    expect((await responder(visitante, item, "certo")).status).toBe(404);
  });

  it("'ficou certo' não muda o Perfil e grava evidência a favor", async () => {
    const { visitante, itens } = await comprar({ perfil: true });
    irPara(10);
    await responder(visitante, itens[0], "certo");
    expect(await correcoes(visitante)).toEqual([]);
    expect((await evidencias(itens[0])).map((e) => e.sinal)).toEqual([1]);
  });

  it("Perfil refeito depois da Recomendação não recebe a correção", async () => {
    const { visitante, itens } = await comprar({ perfil: true });
    await sql`update public.perfis set consentido_em = ${desde(3)} where visitante_id = ${visitante}`;
    irPara(10);
    await responder(visitante, itens[0], "subtom_rosado");
    expect(await correcoes(visitante)).toEqual([]);
  });
});
