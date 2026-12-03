// Pedidos da Shopify (RF-501, RF-503, RF-504, issue #22). O webhook `orders/create` e a reconciliação
// diária (reconciliacao.ts) traduzem o pedido para `PedidoShopify` e gravam pelo mesmo `registrar`, que
// é idempotente. `fulfillments/create|update` guardam a data de entregue.
//
// Atribuição: um item é atribuído quando a Variante é de um Tom recomendado ao Visitante de
// `_tone_vid` (Tom ou alternativa). Vale primeiro a Recomendação de `_tone_rec` (propriedade da linha,
// gravada pelo Widget no `/cart/add.js`, ou atributo do carrinho); sem ela, a mais recente dentro da
// janela de atribuição, como no Pedido do script.
//
// Webhook x script (`tone.ordered`, RF-502): a mesma chave `(loja, externo_id)` com o id do pedido da
// Shopify. O webhook é a fonte da verdade: se o script chegou antes, o Pedido vira `origem = 'shopify'`
// e os itens são refeitos; se o script chega depois, `registrarPedido` acha o Pedido e não duplica.
//
// Cliente que pediu "apagar meus dados" (RF-404): o Visitante não existe mais no banco. O Pedido é
// gravado sem Visitante, sem cliente e sem atribuição, só com o grupo (o mesmo sorteio por hash do
// id, ADR 0006), para contar no Uplift. Nunca recria o Visitante.
import { IdCliente, IdVisitante } from "@tone/contracts";
import { type Grupo, sortearGrupo } from "@tone/engine";
import { z } from "zod";
import type { Sql, Transacao } from "../banco.ts";
import type { Log } from "../log.ts";
import { contarAtribuidos, gravarItensAtribuidos } from "../runtime/atribuicao.ts";

export type ItemShopify = {
  variante: string | null;
  sku: string | null;
  qtd: number;
  preco: number;
  /** `_tone_rec` da linha do pedido. */
  recomendacao: string | null;
};

/** Pedido da Shopify no formato comum ao webhook (REST) e à reconciliação (GraphQL). */
export type PedidoShopify = {
  externoId: string;
  criadoEm: string;
  moeda: string;
  total: number;
  cliente: string | null;
  /** `_tone_vid` e `_tone_rec` dos atributos do carrinho (`note_attributes`). */
  visitante: string | null;
  recomendacao: string | null;
  itens: ItemShopify[];
  /** Entregue segundo o rastreio (só a reconciliação traz junto com o pedido). */
  entregueEm: string | null;
};

const Uuid = z.uuid();

const atributo = (lista: { chave: string; valor: unknown }[], nome: string): string | null => {
  const valor = lista.find((a) => a.chave === nome)?.valor;
  return typeof valor === "string" && valor !== "" ? valor : null;
};

/** `_tone_vid` só no formato do loader; `_tone_rec` só uuid. Fora disso, ignorado (não recusa o pedido). */
const visitanteValido = (v: string | null) => (v && IdVisitante.safeParse(v).success ? v : null);
const recomendacaoValida = (r: string | null) => (r && Uuid.safeParse(r).success ? r : null);
const clienteValido = (c: string | number | null | undefined) => {
  const s = c == null ? null : String(c);
  return s && IdCliente.safeParse(s).success ? s : null;
};

const Id = z.union([z.number().int(), z.string().min(1)]).transform(String);
const Dinheiro = z.union([z.string(), z.number()]).transform(Number).pipe(z.number().nonnegative());
const NomeValor = z.array(z.object({ name: z.string(), value: z.unknown() })).nullish();
const comoAtributos = (l: z.infer<typeof NomeValor>) => (l ?? []).map((a) => ({ chave: a.name, valor: a.value }));

/** O que a tone lê do corpo do `orders/create` (REST). O resto do pedido é ignorado. */
const OrderWebhook = z.object({
  id: Id,
  created_at: z.string(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  total_price: Dinheiro,
  customer: z.object({ id: Id }).nullish(),
  note_attributes: NomeValor,
  line_items: z.array(
    z.object({
      variant_id: Id.nullish(),
      sku: z.string().nullish(),
      quantity: z.number().int(),
      price: Dinheiro,
      properties: NomeValor,
    }),
  ),
});

/** Itens sem variante nem SKU (item personalizado, gorjeta) e sem quantidade não entram. */
const itemValido = (i: ItemShopify) => (i.variante !== null || i.sku !== null) && i.qtd > 0;

/** Corpo do `orders/create` → `PedidoShopify`; `null` se não tiver o formato esperado. */
export function pedidoDoWebhook(corpo: unknown): PedidoShopify | null {
  const r = OrderWebhook.safeParse(corpo);
  if (!r.success) return null;
  const o = r.data;
  const atributos = comoAtributos(o.note_attributes);
  return {
    externoId: o.id,
    criadoEm: o.created_at,
    moeda: o.currency,
    total: o.total_price,
    cliente: clienteValido(o.customer?.id),
    visitante: visitanteValido(atributo(atributos, "_tone_vid")),
    recomendacao: recomendacaoValida(atributo(atributos, "_tone_rec")),
    itens: o.line_items
      .map((l) => ({
        variante: l.variant_id ?? null,
        sku: l.sku || null,
        qtd: l.quantity,
        preco: l.price,
        recomendacao: recomendacaoValida(atributo(comoAtributos(l.properties), "_tone_rec")),
      }))
      .filter(itemValido),
    entregueEm: null,
  };
}

/** Pedido da Admin GraphQL (campos de `CONSULTA_PEDIDOS` em reconciliacao.ts). */
export type PedidoGraphql = {
  legacyResourceId: string;
  createdAt: string;
  currencyCode: string;
  totalPriceSet: { shopMoney: { amount: string } };
  customer: { legacyResourceId: string } | null;
  customAttributes: { key: string; value: string | null }[];
  lineItems: {
    nodes: {
      quantity: number;
      sku: string | null;
      variant: { legacyResourceId: string } | null;
      originalUnitPriceSet: { shopMoney: { amount: string } };
      customAttributes: { key: string; value: string | null }[];
    }[];
  };
  fulfillments: { deliveredAt: string | null }[];
};

const deChaveValor = (l: { key: string; value: string | null }[]) => l.map((a) => ({ chave: a.key, valor: a.value }));

export function pedidoDoGraphql(o: PedidoGraphql): PedidoShopify {
  const atributos = deChaveValor(o.customAttributes);
  const entregas = o.fulfillments.map((f) => f.deliveredAt).filter((d): d is string => Boolean(d));
  return {
    externoId: o.legacyResourceId,
    criadoEm: o.createdAt,
    moeda: o.currencyCode,
    total: Number(o.totalPriceSet.shopMoney.amount),
    cliente: clienteValido(o.customer?.legacyResourceId),
    visitante: visitanteValido(atributo(atributos, "_tone_vid")),
    recomendacao: recomendacaoValida(atributo(atributos, "_tone_rec")),
    itens: o.lineItems.nodes
      .map((l) => ({
        variante: l.variant?.legacyResourceId ?? null,
        sku: l.sku || null,
        qtd: l.quantity,
        preco: Number(l.originalUnitPriceSet.shopMoney.amount),
        recomendacao: recomendacaoValida(atributo(deChaveValor(l.customAttributes), "_tone_rec")),
      }))
      .filter(itemValido),
    // Entregue quando todas as remessas chegaram: a Pergunta de acerto espera o pedido inteiro.
    entregueEm:
      entregas.length > 0 && entregas.length === o.fulfillments.length ? (entregas.sort().at(-1) ?? null) : null,
  };
}

const Fulfillment = z.object({ order_id: Id, shipment_status: z.string().nullish(), updated_at: z.string().nullish() });

/** Corpo de `fulfillments/create|update` → pedido e data de entregue; `null` se não foi entregue. */
export function entregaDoWebhook(corpo: unknown): { externoId: string; entregueEm: string } | null {
  const r = Fulfillment.safeParse(corpo);
  if (!r.success || r.data.shipment_status !== "delivered") return null;
  return { externoId: r.data.order_id, entregueEm: r.data.updated_at ?? new Date().toISOString() };
}

export type InstalacaoAtiva = { shop: string };

export type ResultadoDoPedido = { id: string; novo: boolean; atribuidos: number };

export type RepositorioPedidosShopify = {
  /** Grava o Pedido da Loja instalada em `shop`; `null` se a loja não tem o app instalado. */
  registrar(shop: string, p: PedidoShopify): Promise<ResultadoDoPedido | null>;
  /** Data de entregue (a primeira que chegar). `false` se o Pedido ainda não está no banco. */
  marcarEntregue(shop: string, externoId: string, entregueEm: string): Promise<boolean>;
  /** Instalações com token, `read_orders` e sem reautorização pendente, para a reconciliação. */
  instalacoesAtivas(): Promise<InstalacaoAtiva[]>;
};

type LojaDoShop = { id: string; controlePct: number };

async function lojaInstalada(tx: Sql | Transacao, shop: string): Promise<LojaDoShop | null> {
  const [loja] = await tx<LojaDoShop[]>`
    select l.id, l.controle_pct as "controlePct"
    from public.lojas_shopify s join public.lojas l on l.id = s.loja_id
    where s.shop = ${shop} and s.desinstalado_em is null`;
  return loja ?? null;
}

type Quem = { visitante: string | null; grupo: Grupo | null; cliente: string | null };

/** Visitante, grupo e cliente do Pedido (ver o topo do arquivo: Visitante apagado conta só no grupo). */
async function quemComprou(tx: Transacao, loja: LojaDoShop, p: PedidoShopify): Promise<Quem> {
  if (!p.visitante) return { visitante: null, grupo: null, cliente: null };
  const [v] = await tx<{ grupo: Grupo }[]>`
    select grupo from public.visitantes where loja_id = ${loja.id} and id = ${p.visitante}`;
  if (v) return { visitante: p.visitante, grupo: v.grupo, cliente: p.cliente };
  return { visitante: null, grupo: sortearGrupo(p.visitante, loja.id, loja.controlePct), cliente: null };
}

type PedidoExistente = { id: string; origem: "shopify" | "script" };

/** Grava o Pedido novo ou assume o do script (o webhook é a fonte da verdade, os itens do script saem). */
async function assumirOuInserir(
  tx: Transacao,
  loja: LojaDoShop,
  existente: PedidoExistente | undefined,
  quem: Quem,
  p: PedidoShopify,
): Promise<string> {
  const colunas = {
    origem: "shopify",
    visitante_id: quem.visitante,
    cliente_externo_id: quem.cliente,
    grupo: quem.grupo,
    total: p.total,
    moeda: p.moeda,
    criado_em: p.criadoEm,
    entregue_em: p.entregueEm,
  };
  if (existente) {
    await tx`update public.pedidos set ${tx(colunas)} where id = ${existente.id}`;
    await tx`delete from public.pedido_itens where loja_id = ${loja.id} and pedido_id = ${existente.id}`;
    return existente.id;
  }
  // Script e webhook inserindo o mesmo pedido ao mesmo tempo: este insert perde no índice único, a
  // requisição responde 500 e a Shopify reenvia, caindo no caminho de assumir.
  const [novo] = await tx<{ id: string }[]>`
    insert into public.pedidos ${tx({ ...colunas, loja_id: loja.id, externo_id: p.externoId })}
    returning id`;
  if (!novo) throw new Error("pedido_nao_gravado");
  return novo.id;
}

export function repositorioPedidosShopify(sql: Sql): RepositorioPedidosShopify {
  return {
    registrar: (shop, p) =>
      sql.begin(async (tx) => {
        const loja = await lojaInstalada(tx, shop);
        if (!loja) return null;
        const [existente] = await tx<PedidoExistente[]>`
          select id, origem from public.pedidos
          where loja_id = ${loja.id} and externo_id = ${p.externoId}
          for update`;
        if (existente?.origem === "shopify") {
          // Reentrega do webhook ou reconciliação de um Pedido já gravado: só completa a entrega.
          if (p.entregueEm) {
            await tx`update public.pedidos set entregue_em = coalesce(entregue_em, ${p.entregueEm}::timestamptz)
              where id = ${existente.id}`;
          }
          return { id: existente.id, novo: false, atribuidos: await contarAtribuidos(tx, loja.id, existente.id) };
        }
        const quem = await quemComprou(tx, loja, p);
        const pedidoId = await assumirOuInserir(tx, loja, existente, quem, p);
        const atribuidos = await gravarItensAtribuidos(tx, {
          lojaId: loja.id,
          pedidoId,
          visitante: quem.visitante,
          pedidoEm: p.criadoEm,
          itens: p.itens.map((i) => ({ ...i, recomendacao: i.recomendacao ?? p.recomendacao })),
        });
        return { id: pedidoId, novo: !existente, atribuidos };
      }),

    async marcarEntregue(shop, externoId, entregueEm) {
      const r = await sql`
        update public.pedidos p set entregue_em = coalesce(p.entregue_em, ${entregueEm}::timestamptz)
        from public.lojas_shopify s
        where s.shop = ${shop} and s.desinstalado_em is null and p.loja_id = s.loja_id and p.externo_id = ${externoId}`;
      return r.count > 0;
    },

    instalacoesAtivas: () => sql<InstalacaoAtiva[]>`
      select shop
      from public.lojas_shopify
      where desinstalado_em is null and token_cifrado <> '' and reautorizar_desde is null
        and 'read_orders' = any (escopos)
      order by shop`,
  };
}

/** Tópicos de webhook desta issue, declarados em apps/shopify/shopify.app.toml. */
export const TOPICOS_DE_PEDIDO = ["orders/create", "fulfillments/create", "fulfillments/update"] as const;
type TopicoDePedido = (typeof TOPICOS_DE_PEDIDO)[number];

export const ehTopicoDePedido = (t: string): t is TopicoDePedido =>
  (TOPICOS_DE_PEDIDO as readonly string[]).includes(t);

const lerJson = (texto: string): unknown => {
  try {
    return JSON.parse(texto);
  } catch {
    return null;
  }
};

/**
 * Trata um webhook de pedido ou entrega já com o HMAC conferido. Corpo fora do formato só vai para o
 * log (200: a Shopify reenviaria o mesmo corpo); erro de banco lança e vira 500, e a Shopify reenvia.
 */
export async function tratarWebhookDePedido(
  pedidos: RepositorioPedidosShopify,
  log: Log,
  topico: TopicoDePedido,
  shop: string,
  corpoCru: string,
): Promise<void> {
  const corpo = lerJson(corpoCru);
  if (topico === "orders/create") {
    const p = pedidoDoWebhook(corpo);
    if (!p) return log.info("shopify_pedido_invalido", { topico });
    const r = await pedidos.registrar(shop, p);
    log.info("shopify_pedido", { shop, novo: r?.novo ?? null, atribuidos: r?.atribuidos ?? null });
    return;
  }
  const entrega = entregaDoWebhook(corpo);
  if (!entrega) return log.info("shopify_entrega_ignorada", { topico });
  const gravada = await pedidos.marcarEntregue(shop, entrega.externoId, entrega.entregueEm);
  log.info("shopify_entrega", { shop, gravada });
}
