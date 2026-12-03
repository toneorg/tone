// Reconciliação diária dos Pedidos da Shopify (RF-501, issue #22): webhook perdido (API fora do ar
// além das 48 h de reenvio da Shopify, loja que instalou o app no meio de um pedido) não pode sumir do
// Uplift. Uma vez por dia, para cada Loja instalada, lê pela Admin GraphQL os pedidos criados nas
// últimas 48 h e grava pelo mesmo `registrar` do webhook, que é idempotente. Também completa a data de
// entregue de quem a perdeu. Com uma máquina no Fly, um timer no processo basta (como a retenção).
import type { Log } from "../log.ts";
import { agendarDiario } from "../runtime/agenda.ts";
import { admin, type Buscar } from "./admin.ts";
import {
  type InstalacaoAtiva,
  type PedidoGraphql,
  pedidoDoGraphql,
  type RepositorioPedidosShopify,
} from "./pedidos.ts";
import { type DepsTokens, tokenValido } from "./tokens.ts";

/** A primeira passada espera a API subir e o deploy assentar. */
const PRIMEIRA_PASSADA_MS = 5 * 60 * 1000;
/** Pedidos criados nesta janela entram na reconciliação (o dobro do intervalo: uma passada perdida não abre buraco). */
export const JANELA_DA_RECONCILIACAO_MS = 48 * 60 * 60 * 1000;
/** Teto de páginas por Loja e passada (50 pedidos cada): protege a cota da Admin API. */
const MAX_PAGINAS = 40;

export const CONSULTA_PEDIDOS = `query($q: String!, $depois: String) {
  orders(first: 50, after: $depois, query: $q, sortKey: CREATED_AT) {
    pageInfo { hasNextPage endCursor }
    nodes {
      legacyResourceId createdAt currencyCode
      totalPriceSet { shopMoney { amount } }
      customer { legacyResourceId }
      customAttributes { key value }
      lineItems(first: 100) {
        nodes {
          quantity sku
          variant { legacyResourceId }
          originalUnitPriceSet { shopMoney { amount } }
          customAttributes { key value }
        }
      }
      fulfillments(first: 10) { deliveredAt }
    }
  }
}`;

type PaginaDePedidos = {
  orders: { pageInfo: { hasNextPage: boolean; endCursor: string | null }; nodes: PedidoGraphql[] };
};

export type DepsReconciliacao = {
  pedidos: RepositorioPedidosShopify;
  /** Token da Admin API por `tokenValido` (renova o que está para vencer). Mesmo `buscar`, `log` e `agora`. */
  tokens: Pick<DepsTokens, "sql" | "chaveToken" | "app">;
  buscar?: Buscar;
  log: Log;
  agora?: () => Date;
};

/** Pedidos de uma Loja criados desde `desde`, página a página. */
async function* pedidosDesde(buscar: Buscar, shop: string, token: string, desde: Date) {
  let depois: string | null = null;
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const d: PaginaDePedidos = await admin<PaginaDePedidos>(buscar, shop, token, CONSULTA_PEDIDOS, {
      q: `created_at:>='${desde.toISOString()}'`,
      depois,
    });
    yield* d.orders.nodes;
    if (!d.orders.pageInfo.hasNextPage) return;
    depois = d.orders.pageInfo.endCursor;
  }
}

/** `reautorizar`: a Loja perdeu o token (refresh vencido ou recusado) e ficou sem reconciliar. */
export type ResumoDaLoja = { lidos: number; novos: number; reautorizar?: true };

/** Reconcilia uma Loja. Lança se a Admin API falhar (quem chama segue para a próxima). */
export async function reconciliarLoja(deps: DepsReconciliacao, inst: InstalacaoAtiva): Promise<ResumoDaLoja> {
  const buscar = deps.buscar ?? fetch;
  const agora = deps.agora?.() ?? new Date();
  const resumo: ResumoDaLoja = { lidos: 0, novos: 0 };
  const token = await tokenValido({ ...deps.tokens, buscar, log: deps.log, agora: () => agora }, inst.shop);
  if (!token) return { ...resumo, reautorizar: true };
  const desde = new Date(agora.getTime() - JANELA_DA_RECONCILIACAO_MS);
  for await (const o of pedidosDesde(buscar, inst.shop, token, desde)) {
    resumo.lidos++;
    const r = await deps.pedidos.registrar(inst.shop, pedidoDoGraphql(o));
    if (r?.novo) resumo.novos++;
  }
  return resumo;
}

/** Uma passada por todas as Lojas instaladas. Não lança: falha vai para o log e a próxima passada tenta de novo. */
export async function passarReconciliacao(deps: DepsReconciliacao): Promise<void> {
  let instalacoes: InstalacaoAtiva[];
  try {
    instalacoes = await deps.pedidos.instalacoesAtivas();
  } catch (e) {
    deps.log.erro("reconciliacao_falhou", { codigo: (e as { code?: unknown }).code?.toString() });
    return;
  }
  for (const inst of instalacoes) {
    try {
      const r = await reconciliarLoja(deps, inst);
      // Pedido novo aqui é webhook perdido: o número no log mostra se a entrega da Shopify falha.
      deps.log.info("reconciliacao_pedidos", { shop: inst.shop, ...r });
    } catch (e) {
      deps.log.erro("reconciliacao_loja_falhou", {
        shop: inst.shop,
        tipo: e instanceof Error ? e.name : typeof e,
        // Mensagem nossa ou da Admin API (sem dado de cliente): diz se falta aprovação de dados protegidos.
        mensagem: e instanceof Error ? e.message.slice(0, 200) : undefined,
        codigo: (e as { code?: unknown }).code?.toString(),
      });
    }
  }
}

export function agendarReconciliacao(deps: DepsReconciliacao) {
  return agendarDiario(() => passarReconciliacao(deps), PRIMEIRA_PASSADA_MS);
}
