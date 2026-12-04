// Partida da API: lê a configuração, conecta no banco e sobe o servidor HTTP. No SIGTERM do Fly,
// para de aceitar conexões, termina as que estão abertas e fecha o banco.
import { serve } from "@hono/node-server";
import { repositorioCatalogo } from "./admin/catalogo.ts";
import { repositorioCuradoria } from "./admin/curadoria.ts";
import { repositorioImportacao } from "./admin/gravar-importacao.ts";
import { repositorioLojasDoAdmin } from "./admin/lojas.ts";
import { criarApp } from "./app.ts";
import { bancoResponde, conectar } from "./banco.ts";
import { lerConfig } from "./config.ts";
import { repositorioDevolucoes } from "./devolucoes/repositorio.ts";
import { caminhosDoLoader, lerLoader } from "./loader.ts";
import { criarLog, vaiParaOSentry } from "./log.ts";
import { repositorioAcesso } from "./lojas/acesso.ts";
import { repositorioAparencia } from "./lojas/aparencia.ts";
import { authAdminDoSupabase } from "./lojas/auth-admin.ts";
import { repositorioEquipe } from "./lojas/equipe.ts";
import { repositorioInstalacao } from "./lojas/instalacao.ts";
import { comCache, repositorioLojas } from "./lojas/repositorio.ts";
import { repositorioTonsEAncoras } from "./lojas/tons-e-ancoras.ts";
import { repositorioUso } from "./lojas/uso.ts";
import { repositorioResultados } from "./resultados/repositorio.ts";
import { dadosAcerto } from "./runtime/acerto.ts";
import { dadosRuntime } from "./runtime/dados.ts";
import { agendarRetencao } from "./runtime/retencao.ts";
import { LimiteDeRequisicoes } from "./seguranca/limite.ts";
import { verificadorSupabase } from "./seguranca/sessao.ts";
import { iniciarSentry } from "./sentry.ts";
import { repositorioInstalacoes } from "./shopify/instalacoes.ts";
import { repositorioPedidosShopify } from "./shopify/pedidos.ts";
import { repositorioPrivacidade } from "./shopify/privacidade.ts";
import { agendarReconciliacao } from "./shopify/reconciliacao.ts";
import { tokenValido } from "./shopify/tokens.ts";
import { lerWidget, pastasDoWidget } from "./widget.ts";

const config = lerConfig();
const sentry = config.sentryDsn
  ? iniciarSentry({ dsn: config.sentryDsn, ambiente: config.ambiente, versao: config.versao })
  : undefined;
const log = criarLog(
  undefined,
  sentry
    ? (nivel, msg, campos) => {
        if (vaiParaOSentry(nivel, msg, campos)) sentry.espelharLog(nivel, msg, campos);
      }
    : undefined,
);
const sql = conectar(config.urlBanco, { max: config.maxConexoes });

const dados = dadosRuntime(sql);
const retencao = agendarRetencao(dados, log);

// Sem o bundle do loader, produção não sobe (o build da API sempre o gera); em desenvolvimento a API
// sobe e `/l/{loja}.js` só embute a config.
const codigoDoLoader = lerLoader(caminhosDoLoader(config.arquivoLoader));
if (codigoDoLoader === null) {
  if (config.ambiente === "production") throw new Error("loader.js não encontrado");
  log.erro("loader_ausente", { dica: "pnpm --filter @tone/loader build" });
}

// O Widget em `/w/` (issue #19): o build da API sempre o inclui, então produção também não sobe sem ele.
const arquivosDoWidget = lerWidget(pastasDoWidget(config.pastaWidget));
if (arquivosDoWidget === null) {
  if (config.ambiente === "production") throw new Error("Widget (index.html) não encontrado");
  log.erro("widget_ausente", { dica: "pnpm --filter @tone/widget build" });
}

// O app Shopify (issue #21) precisa da URL pública: o redirect do OAuth e a URL do loader são absolutos.
function appShopify() {
  if (!config.shopify) return undefined;
  if (!config.urlApi) throw new Error("URL_API é obrigatória com o app Shopify");
  return {
    ...config.shopify,
    urlApi: config.urlApi,
    instalacoes: repositorioInstalacoes(sql),
    pedidos: repositorioPedidosShopify(sql),
    privacidade: repositorioPrivacidade(sql),
  };
}
const shopify = appShopify();
// Pedidos das últimas 48 h pela Admin API, uma vez por dia (issue #22): cobre webhook perdido.
const reconciliacao = shopify
  ? agendarReconciliacao({
      pedidos: shopify.pedidos,
      tokens: { sql, chaveToken: shopify.chaveToken, app: shopify },
      log,
    })
  : undefined;

const acesso = repositorioAcesso(sql);
const lojas = comCache(repositorioLojas(sql), 60_000);
const sessao = config.supabaseAuth
  ? verificadorSupabase({
      ...config.supabaseAuth,
      // Sem as chaves públicas, ninguém entra no painel: vale alerta, não só um 401 a mais.
      aoFalharJwks: (motivo) => log.erro("sessao_jwks_falhou", motivo),
    })
  : undefined;

const app = criarApp({
  log,
  versao: config.versao,
  bancoResponde: () => bancoResponde(sql),
  dados,
  acertos: dadosAcerto(sql),
  loader: {
    codigo: codigoDoLoader ?? "",
    urlApi: config.urlApi,
    urlWidget: config.urlWidget,
    erros: config.errosNavegador,
    limite: new LimiteDeRequisicoes(config.limitePorMinuto * 5, 60_000),
  },
  widget: {
    arquivos: arquivosDoWidget,
    urlApi: config.urlApi,
    erros: config.errosNavegador,
    limite: new LimiteDeRequisicoes(config.limitePorMinuto * 5, 60_000),
  },
  fontes: config.urlApi ? { urlApi: config.urlApi } : undefined,
  lojas,
  limite: {
    porIp: new LimiteDeRequisicoes(config.limitePorMinuto * 5, 60_000),
    porLoja: new LimiteDeRequisicoes(config.limitePorMinuto, 60_000),
  },
  origensTone: config.origensTone,
  shopify,
  // Devoluções por tom (issue #26): token de API da Loja sempre; sessão do painel com o Supabase Auth.
  devolucoes: {
    repositorio: repositorioDevolucoes(sql),
    acesso,
    sessao,
    limite: new LimiteDeRequisicoes(config.limitePorMinuto, 60_000),
  },
  // Painel (issue #27): Lojas do usuário e equipe; convite só com a chave secreta do Supabase.
  painel: sessao
    ? {
        sessao,
        acesso,
        equipe: repositorioEquipe(sql),
        resultados: repositorioResultados(sql, repositorioDevolucoes(sql)),
        tonsEAncoras: repositorioTonsEAncoras(sql),
        aparencia: repositorioAparencia(sql),
        instalacao: repositorioInstalacao(sql),
        uso: repositorioUso(sql),
        urlApi: config.urlApi,
        aoSalvarAparencia: (slug) => lojas.esquecer(slug),
        auth: config.authAdmin ? authAdminDoSupabase(config.authAdmin) : undefined,
        limite: new LimiteDeRequisicoes(config.limitePorMinuto * 5, 60_000),
        // Cada convite pode criar conta e mandar e-mail: 20 por hora por usuário.
        limiteConvite: new LimiteDeRequisicoes(20, 60 * 60_000),
        // Ferramenta do Admin tone (issue #31): Lojas, config do script, importação e mapeamento.
        admin: {
          lojas: repositorioLojasDoAdmin(sql),
          catalogo: repositorioCatalogo(sql),
          importacao: repositorioImportacao(sql),
          tokenShopify: shopify
            ? (shop: string) => tokenValido({ sql, chaveToken: shopify.chaveToken, app: shopify, log }, shop)
            : undefined,
          urlApi: config.urlApi,
          aoSalvarConfig: (slug) => lojas.esquecer(slug),
          // Curadoria de cor e Biblioteca de âncoras (issue #32).
          curadoria: repositorioCuradoria(sql),
        },
        log,
      }
    : undefined,
  relatarErro: sentry?.relatarErro,
});

const servidor = serve({ fetch: app.fetch, port: config.porta, hostname: "0.0.0.0" }, ({ port }) =>
  log.info("api_no_ar", {
    porta: port,
    versao: config.versao,
    sentry: Boolean(sentry),
    sentry_navegador: Boolean(config.errosNavegador),
    shopify: Boolean(shopify),
    sessao_painel: Boolean(config.supabaseAuth),
    convite_equipe: Boolean(config.authAdmin),
  }),
);

/** Espera as requisições em andamento por até 10 s (o Fly mata em 15 s, `kill_timeout`). */
async function pararServidor() {
  const parado = new Promise<void>((resolve) => servidor.close(() => resolve()));
  if ("closeIdleConnections" in servidor) servidor.closeIdleConnections();
  await Promise.race([parado, new Promise((resolve) => setTimeout(resolve, 10_000).unref())]);
}

async function encerrar(sinal: string) {
  log.info("encerrando", { sinal });
  retencao.parar();
  reconciliacao?.parar();
  await pararServidor();
  await sql.end({ timeout: 5 });
  await sentry?.fechar();
  process.exit(0);
}
process.once("SIGTERM", () => void encerrar("SIGTERM"));
process.once("SIGINT", () => void encerrar("SIGINT"));
