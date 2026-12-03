// Token da Admin API de uma Loja Shopify (issue #21). O access token vence em 1 h e o refresh token em
// 90 dias; `tokenValido` é o único caminho para quem chama a Admin API depois da instalação: devolve o
// token em claro, renovando antes quando falta pouco para vencer.
//
// Renovações concorrentes (duas máquinas no deploy, a reconciliação e outra rota ao mesmo tempo): a
// renovação roda com a linha de `lojas_shopify` travada (`for update`) e confere de novo depois da
// trava, então só uma chama a Shopify. A renovação tem prazo de 4 s (abaixo do `statement_timeout` de
// 5 s); quem espera a trava desiste em 2 s (`lock_timeout`), relê sem trava e, se o par ainda não
// serve, lança como falha passageira. Se a Shopify renovar e o banco não gravar, o refresh antigo
// ainda vale (a Shopify só o aposenta quando o novo é usado; ver `renovarTokens`) e a próxima chamada
// renova de novo.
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

export type ColunasDoPar = {
  token_cifrado: string;
  token_expira_em: Date | null;
  refresh_cifrado: string;
  refresh_expira_em: Date | null;
  reautorizar_desde: null;
};

/** Os campos de `lojas_shopify` que gravam um par de tokens, já cifrados (e limpam a reautorização). */
export function colunasDoPar(par: ParDeTokens, chave: Buffer): ColunasDoPar {
  return {
    token_cifrado: cifrar(par.token, chave),
    token_expira_em: par.expiraEm,
    refresh_cifrado: cifrar(par.refresh, chave),
    refresh_expira_em: par.refreshExpiraEm,
    reautorizar_desde: null,
  };
}

/** Colunas de `lojas_shopify` sem token nenhum: desinstalação e `shop/redact`. */
export const SEM_TOKENS = {
  token_cifrado: "",
  token_expira_em: null,
  refresh_cifrado: "",
  refresh_expira_em: null,
  reautorizar_desde: null,
  escopos: [] as string[],
} satisfies ColunasDoPar & { escopos: string[] };

type Linha = {
  tokenCifrado: string;
  tokenExpiraEm: Date | null;
  refreshCifrado: string;
  refreshExpiraEm: Date | null;
  reautorizar: boolean;
};

const colunasLidas = (q: Sql | Transacao) => q`
  token_cifrado as "tokenCifrado", token_expira_em as "tokenExpiraEm",
  refresh_cifrado as "refreshCifrado", refresh_expira_em as "refreshExpiraEm",
  reautorizar_desde is not null as reautorizar`;

const ler = (q: Sql | Transacao, shop: string) => q<Linha[]>`
  select ${colunasLidas(q)} from public.lojas_shopify
  where shop = ${shop} and desinstalado_em is null and token_cifrado <> ''`;

const lerTravando = (tx: Transacao, shop: string) => tx<Linha[]>`
  select ${colunasLidas(tx)} from public.lojas_shopify
  where shop = ${shop} and desinstalado_em is null and token_cifrado <> ''
  for update`;

/** Trava ocupada por outra renovação além do `lock_timeout`. */
const TRAVA_OCUPADA = "55P03";

type Desfecho =
  | { token: string | null; log?: undefined }
  | { token: string; log: "renovado" }
  | { token: null; log: "reautorizar"; motivo: string };

/**
 * Token da Admin API da Loja `shop`, renovado se preciso. `null` se o app não está instalado ou a Loja
 * precisa reautorizar. Lança em falha passageira da Shopify ou do banco (quem chama tenta depois).
 */
export async function tokenValido(deps: DepsTokens, shop: string): Promise<string | null> {
  const agora = deps.agora?.() ?? new Date();
  const serve = (l: Linha) =>
    l.tokenExpiraEm !== null && l.tokenExpiraEm.getTime() - agora.getTime() > MARGEM_DE_RENOVACAO_MS;
  const daLinha = (l: Linha | undefined) =>
    !l || l.reautorizar ? null : serve(l) ? decifrar(l.tokenCifrado, deps.chaveToken) : undefined;

  const [atual] = await ler(deps.sql, shop);
  const jaServe = daLinha(atual);
  if (jaServe !== undefined) return jaServe;

  let desfecho: Desfecho;
  try {
    desfecho = await deps.sql.begin((tx) => renovarComTrava(deps, tx, shop, agora, daLinha));
  } catch (e) {
    if ((e as { code?: unknown }).code !== TRAVA_OCUPADA) throw e;
    // Outra renovação demorou: se ela já gravou, usa; senão, falha passageira (quem chama tenta depois).
    const [depois] = await ler(deps.sql, shop);
    const token = daLinha(depois);
    if (token === undefined) throw e;
    return token;
  }
  // Log só depois do commit: não registra um estado que não ficou gravado.
  if (desfecho.log === "renovado") deps.log.info("shopify_token_renovado", { shop });
  if (desfecho.log === "reautorizar") deps.log.erro("shopify_reautorizar", { shop, motivo: desfecho.motivo });
  return desfecho.token;
}

async function renovarComTrava(
  deps: DepsTokens,
  tx: Transacao,
  shop: string,
  agora: Date,
  daLinha: (l: Linha | undefined) => string | null | undefined,
): Promise<Desfecho> {
  await tx`set local lock_timeout = '2s'`;
  const [linha] = await lerTravando(tx, shop);
  // Sumiu, precisa reautorizar ou outra chamada renovou enquanto esta esperava a trava.
  const jaServe = daLinha(linha);
  if (jaServe !== undefined || !linha) return { token: jaServe ?? null };

  const reautorizar = async (motivo: string): Promise<Desfecho> => {
    await tx`update public.lojas_shopify set reautorizar_desde = now() where shop = ${shop}`;
    return { token: null, log: "reautorizar", motivo };
  };
  if (linha.refreshCifrado === "" || linha.refreshExpiraEm === null) return reautorizar("sem_refresh");
  if (linha.refreshExpiraEm <= agora) return reautorizar("refresh_vencido");

  let par: ParDeTokens;
  try {
    const refresh = decifrar(linha.refreshCifrado, deps.chaveToken);
    par = await renovarTokens(deps.buscar ?? fetch, shop, deps.app, refresh, agora);
  } catch (e) {
    if (e instanceof RefreshRecusado) return reautorizar("refresh_recusado");
    throw e;
  }
  await tx`update public.lojas_shopify set ${tx(colunasDoPar(par, deps.chaveToken))} where shop = ${shop}`;
  return { token: par.token, log: "renovado" };
}
