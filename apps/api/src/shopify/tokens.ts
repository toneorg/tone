// Token da Admin API de uma Loja Shopify (issue #21). O access token vence em 1 h e o refresh token em
// 90 dias; `tokenValido` é o único caminho para quem chama a Admin API depois da instalação: devolve o
// token em claro, renovando antes quando falta pouco para vencer.
//
// Renovações concorrentes (duas máquinas no deploy, a reconciliação e outra rota ao mesmo tempo): a
// renovação roda com a linha de `lojas_shopify` travada (`for update`) e confere de novo depois da
// trava, então só uma chama a Shopify e as outras leem o par novo. Se a Shopify renovar e o banco não
// gravar, o refresh antigo ainda vale (a Shopify só o aposenta quando o novo é usado) e a próxima
// chamada renova de novo.
//
// Refresh vencido ou recusado: marca `reautorizar_desde` e devolve `null`. A Loja continua no ar
// (webhooks, loader e runtime não dependem do token); só a Admin API para até o Lojista abrir o app
// de novo, e o OAuth limpa a marca.
import type { Sql, Transacao } from "../banco.ts";
import type { Log } from "../log.ts";
import { cifrar, decifrar } from "../seguranca/cifra.ts";
import { type AppShopify, type Buscar, type ParDeTokens, RefreshRecusado, renovarTokens } from "./admin.ts";

/** Renova quando faltar menos que isto para o access token vencer (cobre uma passada longa da reconciliação). */
export const MARGEM_DE_RENOVACAO_MS = 10 * 60 * 1000;

export type DepsTokens = {
  sql: Sql;
  chaveToken: Buffer;
  app: AppShopify;
  log: Log;
  buscar?: Buscar;
  agora?: () => Date;
};

export type ColunasDoPar = ReturnType<typeof colunasDoPar>;

/** Os campos de `lojas_shopify` que gravam um par de tokens, já cifrados (e limpam a reautorização). */
export function colunasDoPar(par: ParDeTokens, chave: Buffer) {
  return {
    token_cifrado: cifrar(par.token, chave),
    token_expira_em: par.expiraEm,
    refresh_cifrado: cifrar(par.refresh, chave),
    refresh_expira_em: par.refreshExpiraEm,
    reautorizar_desde: null,
  };
}

type Linha = {
  tokenCifrado: string;
  tokenExpiraEm: Date | null;
  refreshCifrado: string;
  refreshExpiraEm: Date | null;
  reautorizar: boolean;
};

const ler = (q: Sql | Transacao, shop: string, travar: boolean) => q<Linha[]>`
  select token_cifrado as "tokenCifrado", token_expira_em as "tokenExpiraEm",
    refresh_cifrado as "refreshCifrado", refresh_expira_em as "refreshExpiraEm",
    reautorizar_desde is not null as reautorizar
  from public.lojas_shopify
  where shop = ${shop} and desinstalado_em is null and token_cifrado <> ''
  ${travar ? q`for update` : q``}`;

/**
 * Token da Admin API da Loja `shop`, renovado se preciso. `null` se o app não está instalado ou a Loja
 * precisa reautorizar. Lança em falha passageira da Shopify ou do banco (quem chama tenta depois).
 */
export async function tokenValido(deps: DepsTokens, shop: string): Promise<string | null> {
  const agora = deps.agora?.() ?? new Date();
  const serve = (l: Linha) =>
    l.tokenExpiraEm !== null && l.tokenExpiraEm.getTime() - agora.getTime() > MARGEM_DE_RENOVACAO_MS;

  const [atual] = await ler(deps.sql, shop, false);
  if (!atual || atual.reautorizar) return null;
  if (serve(atual)) return decifrar(atual.tokenCifrado, deps.chaveToken);

  return deps.sql.begin(async (tx) => {
    const [linha] = await ler(tx, shop, true);
    if (!linha || linha.reautorizar) return null;
    // Outra chamada renovou enquanto esta esperava a trava.
    if (serve(linha)) return decifrar(linha.tokenCifrado, deps.chaveToken);

    const marcarReautorizar = async (motivo: string) => {
      await tx`update public.lojas_shopify set reautorizar_desde = now() where shop = ${shop}`;
      deps.log.erro("shopify_reautorizar", { shop, motivo });
      return null;
    };
    if (linha.refreshCifrado === "" || linha.refreshExpiraEm === null) return marcarReautorizar("sem_refresh");
    if (linha.refreshExpiraEm <= agora) return marcarReautorizar("refresh_vencido");

    let par: ParDeTokens;
    try {
      par = await renovarTokens(
        deps.buscar ?? fetch,
        shop,
        deps.app,
        decifrar(linha.refreshCifrado, deps.chaveToken),
        agora,
      );
    } catch (e) {
      if (e instanceof RefreshRecusado) return marcarReautorizar("refresh_recusado");
      throw e;
    }
    await tx`update public.lojas_shopify set ${tx(colunasDoPar(par, deps.chaveToken))} where shop = ${shop}`;
    deps.log.info("shopify_token_renovado", { shop });
    return par.token;
  });
}
