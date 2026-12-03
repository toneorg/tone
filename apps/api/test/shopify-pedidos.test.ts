// Pedidos da Shopify (issue #22): `orders/create` com atribuição, HMAC, webhook x script sem contar
// duas vezes, Cliente que apagou os dados, `fulfillments/*` e a reconciliação pela Admin API (com a
// Shopify de mentira), contra o banco de testes.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sortearGrupo } from "@tone/engine";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { type LojaPublica, repositorioLojas } from "../src/lojas/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { cifrar, decifrar, lerChave } from "../src/seguranca/cifra.ts";
import { assinarCorpo } from "../src/seguranca/hmac.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";
import { repositorioInstalacoes } from "../src/shopify/instalacoes.ts";
import { pedidoDoWebhook, repositorioPedidosShopify, TOPICOS_DE_PEDIDO } from "../src/shopify/pedidos.ts";
import { repositorioPrivacidade } from "../src/shopify/privacidade.ts";
import { CONSULTA_PEDIDOS, passarReconciliacao, reconciliarLoja } from "../src/shopify/reconciliacao.ts";

const sql = conectar(inject("urlBanco"), { max: 3 });
afterAll(() => sql.end());

const CHAVE = lerChave(Buffer.alloc(32, 9).toString("base64"));
const SEGREDO = "segredo-do-app-pedidos";
const SHOP = "sp-loja.myshopify.com";
const silencio = { info: () => {}, erro: () => {} };
/** Deps de `tokenValido` para a reconciliação. */
const TOKENS = { sql, chaveToken: CHAVE, app: { clienteId: "cliente-id", segredo: SEGREDO } };
const pedidos = repositorioPedidosShopify(sql);
const dados = dadosRuntime(sql);

const id = (prefixo: string, n: number) =>
  `00000000-0000-4000-8000-${prefixo}${String(n).padStart(12 - prefixo.length, "0")}`;
const LOJA = id("d", 1);
const LINHA = id("d", 2);
const tom = (n: number) => id("e", n);
const REC = id("f", 1); // Tom 1, alternativa Tom 2, do Visitante VID
const REC_VELHA = id("f", 2); // Tom 3, há 40 dias
const VID = "visitante-sp-0001";

const app = criarApp({
  log: silencio,
  versao: "teste",
  bancoResponde: async () => true,
  dados,
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(10_000, 60_000), porLoja: new LimiteDeRequisicoes(10_000, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
  shopify: {
    clienteId: "cliente-id",
    segredo: SEGREDO,
    chaveToken: CHAVE,
    urlApi: "https://api.tone.test",
    instalacoes: repositorioInstalacoes(sql),
    pedidos,
    privacidade: repositorioPrivacidade(sql),
  },
});

const webhook = (topico: string, corpo: unknown, opcoes: { shop?: string; assinatura?: string } = {}) => {
  const cru = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
  return app.request("/shopify/webhooks", {
    method: "POST",
    body: cru,
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Topic": topico,
      "X-Shopify-Shop-Domain": opcoes.shop ?? SHOP,
      "X-Shopify-Hmac-Sha256": opcoes.assinatura ?? assinarCorpo(cru, SEGREDO),
    },
  });
};

let seq = 1000;
/** Corpo de `orders/create` como a Shopify manda (só os campos que a tone lê, mais um de sobra). */
function order(o: {
  vid?: string | null;
  rec?: string;
  recNaLinha?: string;
  variantes?: number[];
  cliente?: number;
  criado?: Date;
  id?: number;
}) {
  const atributos = [
    ...(o.vid ? [{ name: "_tone_vid", value: o.vid }] : []),
    ...(o.rec ? [{ name: "_tone_rec", value: o.rec }] : []),
  ];
  return {
    id: o.id ?? ++seq,
    name: `#${seq}`,
    created_at: (o.criado ?? new Date()).toISOString(),
    currency: "BRL",
    total_price: "179.80",
    customer: o.cliente ? { id: o.cliente, email: "nao-guardar@exemplo.com" } : null,
    note_attributes: atributos,
    line_items: (o.variantes ?? [4001, 4003]).map((v, i) => ({
      variant_id: v,
      sku: `SKU-${v}`,
      quantity: 1,
      price: "89.90",
      properties: i === 0 && o.recNaLinha ? [{ name: "_tone_rec", value: o.recNaLinha }] : [],
    })),
  };
}

const pedidoNoBanco = async (externo: number | string) => {
  const [p] = await sql<
    {
      id: string;
      origem: string;
      visitante_id: string | null;
      cliente_externo_id: string | null;
      grupo: string | null;
      total: number;
      entregue_em: Date | null;
      itens: { variante: string; recomendacao: string | null }[];
    }[]
  >`
    select p.id, p.origem, p.visitante_id, p.cliente_externo_id, p.grupo, p.total::float8 as total, p.entregue_em,
      coalesce((select json_agg(json_build_object('variante', i.variante_externo_id, 'recomendacao', i.recomendacao_id)
        order by i.variante_externo_id) from public.pedido_itens i where i.pedido_id = p.id), '[]') as itens
    from public.pedidos p where p.loja_id = ${LOJA} and p.externo_id = ${String(externo)}`;
  return p ?? null;
};

beforeAll(async () => {
  await sql`
    insert into public.lojas (id, slug, nome, dominios, plataforma, status, controle_pct)
    values (${LOJA}, 'sp-loja', 'Loja SP', ${[SHOP]}, 'shopify', 'ativa', 0)`;
  await sql`
    insert into public.lojas_shopify (loja_id, shop, token_cifrado, token_expira_em, refresh_cifrado, refresh_expira_em, escopos)
    values (${LOJA}, ${SHOP}, ${cifrar("shpat_pedidos", CHAVE)}, '2100-01-01', ${cifrar("shprt_pedidos", CHAVE)},
      '2100-01-01', '{read_products,read_orders,read_fulfillments}')`;
  const [marca] = await sql`insert into public.marcas (nome) values ('Marca SP') returning id`;
  await sql`insert into public.linhas (id, marca_id, nome, loja_id, ativa) values (${LINHA}, ${marca?.id}, 'Base SP', ${LOJA}, true)`;
  await sql`insert into public.tons ${sql(
    [1, 2, 3].map((n) => ({
      id: tom(n),
      linha_id: LINHA,
      codigo: String(100 + n),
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
  )}`;
  const [produto] = await sql`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${LOJA}, '9001', 'base-sp', ${LINHA}) returning id`;
  await sql`insert into public.variantes_loja ${sql(
    [1, 2, 3].map((n) => ({
      loja_id: LOJA,
      externo_id: String(4000 + n),
      sku: `SKU-${4000 + n}`,
      produto_id: produto?.id,
      tom_id: tom(n),
    })),
  )}`;
  await sql`insert into public.visitantes (loja_id, id, grupo) values (${LOJA}, ${VID}, 'tone')`;
  await sql`
    insert into public.recomendacoes (id, loja_id, visitante_id, linha_id, entrada, tom_id, alternativas, confianca, criado_em) values
      (${REC}, ${LOJA}, ${VID}, ${LINHA}, 'quiz', ${tom(1)}, ${[tom(2)]}::uuid[], 'baixa', now() - interval '1 hour'),
      (${REC_VELHA}, ${LOJA}, ${VID}, ${LINHA}, 'quiz', ${tom(3)}, '{}', 'alta', now() - interval '40 days')`;
});

describe("HMAC dos webhooks de pedido", () => {
  it("recusa orders/create e fulfillments/* sem a assinatura certa, sem gravar nada", async () => {
    const corpo = order({ vid: VID, id: 777 });
    for (const topico of TOPICOS_DE_PEDIDO) {
      expect((await webhook(topico, corpo, { assinatura: "errada" })).status).toBe(401);
      expect((await webhook(topico, corpo, { assinatura: assinarCorpo(JSON.stringify(corpo), "outro") })).status).toBe(
        401,
      );
    }
    const r = await app.request("/shopify/webhooks", {
      method: "POST",
      body: JSON.stringify(corpo),
      headers: { "X-Shopify-Topic": "orders/create", "X-Shopify-Shop-Domain": SHOP },
    });
    expect(r.status).toBe(401);
    expect(await pedidoNoBanco(777)).toBeNull();
  });
});

describe("orders/create", () => {
  it("grava Pedido, itens, cliente e grupo; atribui o item da Variante recomendada pelo _tone_rec da linha", async () => {
    const corpo = order({ vid: VID, recNaLinha: REC, cliente: 555 });
    expect((await webhook("orders/create", corpo)).status).toBe(200);
    const p = await pedidoNoBanco(corpo.id);
    expect(p).toMatchObject({
      origem: "shopify",
      visitante_id: VID,
      cliente_externo_id: "555",
      grupo: "tone",
      total: 179.8,
    });
    expect(p?.itens).toEqual([
      { variante: "4001", recomendacao: REC },
      { variante: "4003", recomendacao: null },
    ]);
  });

  it("reentrega do mesmo webhook não duplica Pedido nem itens", async () => {
    const corpo = order({ vid: VID, rec: REC });
    await webhook("orders/create", corpo);
    await webhook("orders/create", corpo);
    const [n] = await sql`
      select count(distinct p.id)::int as pedidos, count(i.id)::int as itens
      from public.pedidos p join public.pedido_itens i on i.pedido_id = p.id
      where p.loja_id = ${LOJA} and p.externo_id = ${String(corpo.id)}`;
    expect(n).toEqual({ pedidos: 1, itens: 2 });
  });

  it("a alternativa recomendada também atribui; sem _tone_rec vale a janela de 30 dias", async () => {
    const corpo = order({ vid: VID, variantes: [4002, 4003] });
    await webhook("orders/create", corpo);
    // 4002 é alternativa da REC (1 h); 4003 só foi recomendado há 40 dias, fora da janela.
    expect((await pedidoNoBanco(corpo.id))?.itens).toEqual([
      { variante: "4002", recomendacao: REC },
      { variante: "4003", recomendacao: null },
    ]);
  });

  it("_tone_rec de outra Recomendação do Visitante vale mesmo fora da janela", async () => {
    const corpo = order({ vid: VID, rec: REC_VELHA, variantes: [4003] });
    await webhook("orders/create", corpo);
    expect((await pedidoNoBanco(corpo.id))?.itens).toEqual([{ variante: "4003", recomendacao: REC_VELHA }]);
  });

  it("_tone_rec de Recomendação que não é deste Visitante não atribui", async () => {
    await sql`insert into public.visitantes (loja_id, id, grupo) values (${LOJA}, 'visitante-sp-outro', 'tone')`;
    const corpo = order({ vid: "visitante-sp-outro", rec: REC, variantes: [4001] });
    await webhook("orders/create", corpo);
    expect((await pedidoNoBanco(corpo.id))?.itens).toEqual([{ variante: "4001", recomendacao: null }]);
  });

  it("Cliente que apagou os dados: Pedido só com o grupo, sem Visitante, cliente nem atribuição", async () => {
    const apagada = "visitante-sp-apagada";
    await sql`insert into public.visitantes (loja_id, id, grupo) values (${LOJA}, ${apagada}, 'tone')`;
    expect(await dados.apagarPerfil(LOJA, apagada)).toBe(1);
    const corpo = order({ vid: apagada, rec: REC, cliente: 556, variantes: [4001] });
    await webhook("orders/create", corpo);
    expect(await pedidoNoBanco(corpo.id)).toMatchObject({
      visitante_id: null,
      cliente_externo_id: null,
      grupo: sortearGrupo(apagada, LOJA, 0),
      itens: [{ variante: "4001", recomendacao: null }],
    });
    const [v] = await sql`select count(*)::int as n from public.visitantes where loja_id = ${LOJA} and id = ${apagada}`;
    expect(v?.n).toBe(0);
  });

  it("pedido sem _tone_vid (sem tone): gravado sem grupo e sem cliente", async () => {
    const corpo = order({ vid: null, cliente: 557 });
    await webhook("orders/create", corpo);
    expect(await pedidoNoBanco(corpo.id)).toMatchObject({ visitante_id: null, cliente_externo_id: null, grupo: null });
  });

  it("loja sem o app instalado e corpo fora do formato: 200, sem gravar", async () => {
    const corpo = order({ vid: VID, id: 778 });
    expect((await webhook("orders/create", corpo, { shop: "nao-instalou.myshopify.com" })).status).toBe(200);
    expect((await webhook("orders/create", "não é json")).status).toBe(200);
    expect((await webhook("orders/create", { id: 779 })).status).toBe(200);
    expect(await pedidoNoBanco(778)).toBeNull();
    expect(await pedidoNoBanco(779)).toBeNull();
  });

  it("pedidoDoWebhook ignora _tone_vid e _tone_rec fora do formato e itens sem variante nem SKU", () => {
    const corpo = order({ vid: "<script>", rec: "nao-uuid" });
    corpo.line_items.push({ variant_id: null as never, sku: "", quantity: 1, price: "5.00", properties: [] });
    const p = pedidoDoWebhook(corpo);
    expect(p).toMatchObject({ visitante: null, recomendacao: null });
    expect(p?.itens).toHaveLength(2);
  });
});

describe("webhook x tone.ordered (script)", () => {
  const loja = (): LojaPublica => ({
    id: LOJA,
    slug: "sp-loja",
    dominios: [],
    controlePct: 0,
    plataforma: "shopify",
    aparencia: {},
    seletores: {},
  });

  it("script antes: o webhook assume o Pedido e refaz os itens, sem duplicar", async () => {
    const corpo = order({ vid: VID, rec: REC });
    const doScript = await dados.registrarPedido(loja(), {
      visitante: VID,
      pedido: String(corpo.id),
      itens: [{ variante: "4001", qtd: 3, preco: 10 }],
      moeda: "BRL",
    });
    expect(doScript.novo).toBe(true);
    await webhook("orders/create", corpo);
    const p = await pedidoNoBanco(corpo.id);
    expect(p).toMatchObject({ id: doScript.id, origem: "shopify", total: 179.8 });
    expect(p?.itens).toEqual([
      { variante: "4001", recomendacao: REC },
      { variante: "4003", recomendacao: null },
    ]);
  });

  it("script depois: acha o Pedido do webhook e não duplica", async () => {
    const corpo = order({ vid: VID, rec: REC });
    await webhook("orders/create", corpo);
    const r = await dados.registrarPedido(loja(), {
      visitante: VID,
      pedido: String(corpo.id),
      itens: [{ variante: "4001", qtd: 1, preco: 89.9 }],
      moeda: "BRL",
    });
    expect(r).toMatchObject({ novo: false, atribuidos: 1 });
    expect((await pedidoNoBanco(corpo.id))?.origem).toBe("shopify");
  });
});

describe("fulfillments/create|update", () => {
  it("guarda a data de entregue quando o rastreio diz delivered, e só a primeira", async () => {
    const corpo = order({ vid: VID });
    await webhook("orders/create", corpo);
    const base = { id: 1, order_id: corpo.id };
    await webhook("fulfillments/create", { ...base, shipment_status: null, updated_at: "2026-12-01T10:00:00Z" });
    expect((await pedidoNoBanco(corpo.id))?.entregue_em).toBeNull();
    await webhook("fulfillments/update", { ...base, shipment_status: "delivered", updated_at: "2026-12-02T10:00:00Z" });
    await webhook("fulfillments/update", { ...base, shipment_status: "delivered", updated_at: "2026-12-05T10:00:00Z" });
    expect((await pedidoNoBanco(corpo.id))?.entregue_em?.toISOString()).toBe("2026-12-02T10:00:00.000Z");
  });

  it("entrega de pedido que não está no banco: 200 (a reconciliação completa depois)", async () => {
    const r = await webhook("fulfillments/update", { order_id: 999_999, shipment_status: "delivered" });
    expect(r.status).toBe(200);
  });
});

describe("reconciliação diária", () => {
  type Chamada = { url: string; token: string | null; variaveis: Record<string, unknown> };

  /** Admin GraphQL de mentira com os pedidos dados, em páginas de 1. */
  function shopifyComPedidos(nodes: unknown[], chamadas: Chamada[]): typeof fetch {
    return async (url, init) => {
      const corpo = JSON.parse(String(init?.body));
      chamadas.push({
        url: String(url),
        token: new Headers(init?.headers).get("x-shopify-access-token"),
        variaveis: corpo.variables,
      });
      const i = corpo.variables.depois ? Number(corpo.variables.depois) : 0;
      const pagina = {
        orders: {
          pageInfo: { hasNextPage: i + 1 < nodes.length, endCursor: String(i + 1) },
          nodes: nodes.slice(i, i + 1),
        },
      };
      return new Response(JSON.stringify({ data: pagina }), { headers: { "Content-Type": "application/json" } });
    };
  }

  const graphql = (o: { id: number; vid?: string; rec?: string; entregue?: string | null }) => ({
    legacyResourceId: String(o.id),
    createdAt: new Date().toISOString(),
    currencyCode: "BRL",
    totalPriceSet: { shopMoney: { amount: "89.90" } },
    customer: { legacyResourceId: "558" },
    customAttributes: o.vid ? [{ key: "_tone_vid", value: o.vid }] : [],
    lineItems: {
      nodes: [
        {
          quantity: 1,
          sku: "SKU-4001",
          variant: { legacyResourceId: "4001" },
          originalUnitPriceSet: { shopMoney: { amount: "89.90" } },
          customAttributes: o.rec ? [{ key: "_tone_rec", value: o.rec }] : [],
        },
      ],
    },
    fulfillments: o.entregue === undefined ? [] : [{ deliveredAt: o.entregue }],
  });

  it("grava o pedido que o webhook perdeu, completa a entrega e não duplica o que já existe", async () => {
    const jaTem = order({ vid: VID, rec: REC });
    await webhook("orders/create", jaTem);
    const chamadas: Chamada[] = [];
    const buscar = shopifyComPedidos(
      [graphql({ id: jaTem.id, entregue: "2026-12-03T12:00:00Z" }), graphql({ id: 880, vid: VID, rec: REC })],
      chamadas,
    );
    const agora = new Date("2026-12-04T03:00:00Z");
    const [inst] = (await pedidos.instalacoesAtivas()).filter((i) => i.shop === SHOP);
    const r = await reconciliarLoja({ pedidos, tokens: TOKENS, buscar, log: silencio, agora: () => agora }, inst!);

    expect(r).toEqual({ lidos: 2, novos: 1 });
    expect(chamadas).toHaveLength(2);
    expect(chamadas[0]?.url).toBe(`https://${SHOP}/admin/api/2026-10/graphql.json`);
    expect(chamadas[0]?.token).toBe("shpat_pedidos");
    expect(chamadas[0]?.variaveis.q).toBe("created_at:>='2026-12-02T03:00:00.000Z'");
    expect(chamadas[1]?.variaveis.depois).toBe("1");
    expect((await pedidoNoBanco(jaTem.id))?.entregue_em?.toISOString()).toBe("2026-12-03T12:00:00.000Z");
    expect(await pedidoNoBanco(880)).toMatchObject({
      origem: "shopify",
      visitante_id: VID,
      cliente_externo_id: "558",
      itens: [{ variante: "4001", recomendacao: REC }],
    });
  });

  it("entrega parcial (uma remessa sem deliveredAt) não marca entregue", async () => {
    const node = graphql({ id: 881, vid: VID });
    node.fulfillments = [{ deliveredAt: "2026-12-03T12:00:00Z" }, { deliveredAt: null as never }];
    await reconciliarLoja(
      { pedidos, tokens: TOKENS, buscar: shopifyComPedidos([node], []), log: silencio },
      { shop: SHOP },
    );
    expect((await pedidoNoBanco(881))?.entregue_em).toBeNull();
  });

  it("token perto de vencer: renova, grava o par novo e lê os pedidos com o token novo", async () => {
    const agora = new Date("2026-12-04T03:00:00Z");
    await sql`update public.lojas_shopify set token_expira_em = ${new Date(agora.getTime() + 60_000)} where shop = ${SHOP}`;
    const chamadas: Chamada[] = [];
    const graphqlFalso = shopifyComPedidos([graphql({ id: 882, vid: VID })], chamadas);
    const renovacoes: string[] = [];
    const buscar: typeof fetch = async (url, init) => {
      if (String(url).endsWith("/admin/oauth/access_token")) {
        renovacoes.push(String(init?.body));
        return Response.json({
          access_token: "shpat_renovado",
          expires_in: 3600,
          refresh_token: "shprt_renovado",
          refresh_token_expires_in: 7_776_000,
          scope: "read_products,read_orders,read_fulfillments",
        });
      }
      return graphqlFalso(url, init);
    };
    try {
      const r = await reconciliarLoja(
        { pedidos, tokens: TOKENS, buscar, log: silencio, agora: () => agora },
        {
          shop: SHOP,
        },
      );
      expect(r).toEqual({ lidos: 1, novos: 1 });
      expect(renovacoes).toHaveLength(1);
      expect(Object.fromEntries(new URLSearchParams(renovacoes[0]))).toEqual({
        grant_type: "refresh_token",
        client_id: "cliente-id",
        client_secret: SEGREDO,
        refresh_token: "shprt_pedidos",
      });
      expect(chamadas.map((c) => c.token)).toEqual(["shpat_renovado"]);
      const [linha] = await sql`
        select token_cifrado, token_expira_em, refresh_cifrado, refresh_expira_em
        from public.lojas_shopify where shop = ${SHOP}`;
      expect(decifrar(linha?.token_cifrado, CHAVE)).toBe("shpat_renovado");
      expect(decifrar(linha?.refresh_cifrado, CHAVE)).toBe("shprt_renovado");
      expect(linha?.token_expira_em.toISOString()).toBe("2026-12-04T04:00:00.000Z");
      expect(linha?.refresh_expira_em.toISOString()).toBe("2027-03-04T03:00:00.000Z");
    } finally {
      await sql`
        update public.lojas_shopify set token_cifrado = ${cifrar("shpat_pedidos", CHAVE)}, token_expira_em = '2100-01-01',
          refresh_cifrado = ${cifrar("shprt_pedidos", CHAVE)}, refresh_expira_em = '2100-01-01'
        where shop = ${SHOP}`;
    }
  });

  it("Admin API recusando (ex.: dados protegidos sem aprovação): registra no log e segue", async () => {
    const erros: Record<string, unknown>[] = [];
    const recusa: typeof fetch = async () =>
      new Response(JSON.stringify({ errors: [{ message: "This app is not approved to access the Order object." }] }));
    await passarReconciliacao({
      pedidos,
      tokens: TOKENS,
      buscar: recusa,
      log: { info: () => {}, erro: (_m, c) => erros.push(c ?? {}) },
    });
    expect(erros).toContainEqual(expect.objectContaining({ shop: SHOP, tipo: "ErroShopify" }));
  });

  it("a consulta pede os campos que pedidoDoGraphql lê", () => {
    for (const campo of ["legacyResourceId", "customAttributes", "originalUnitPriceSet", "deliveredAt", "customer"]) {
      expect(CONSULTA_PEDIDOS).toContain(campo);
    }
  });
});

describe("config do app em apps/shopify", () => {
  it("assina os tópicos de pedido e entrega no mesmo endpoint", () => {
    const toml = readFileSync(join(import.meta.dirname, "..", "..", "shopify", "shopify.app.toml"), "utf8");
    expect(toml).toContain(`topics = [ ${TOPICOS_DE_PEDIDO.map((t) => `"${t}"`).join(", ")} ]`);
  });
});
