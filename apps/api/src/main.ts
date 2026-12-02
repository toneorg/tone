// Partida da API: lê a configuração, conecta no banco e sobe o servidor HTTP. No SIGTERM do Fly,
// para de aceitar conexões, termina as que estão abertas e fecha o banco.
import { serve } from "@hono/node-server";
import { criarApp } from "./app.ts";
import { bancoResponde, conectar } from "./banco.ts";
import { lerConfig } from "./config.ts";
import { criarLog } from "./log.ts";
import { comCache, repositorioLojas } from "./lojas/repositorio.ts";
import { dadosRuntime } from "./runtime/dados.ts";
import { agendarRetencao } from "./runtime/retencao.ts";
import { LimiteDeRequisicoes } from "./seguranca/limite.ts";
import { iniciarSentry } from "./sentry.ts";

const config = lerConfig();
const log = criarLog();
const sentry = config.sentryDsn
  ? iniciarSentry({ dsn: config.sentryDsn, ambiente: config.ambiente, versao: config.versao })
  : undefined;
const sql = conectar(config.urlBanco, { max: config.maxConexoes });

const dados = dadosRuntime(sql);
const retencao = agendarRetencao(dados, log);

const app = criarApp({
  log,
  versao: config.versao,
  bancoResponde: () => bancoResponde(sql),
  dados,
  lojas: comCache(repositorioLojas(sql), 60_000),
  limite: {
    porIp: new LimiteDeRequisicoes(config.limitePorMinuto * 5, 60_000),
    porLoja: new LimiteDeRequisicoes(config.limitePorMinuto, 60_000),
  },
  origensTone: config.origensTone,
  relatarErro: sentry?.relatarErro,
});

const servidor = serve({ fetch: app.fetch, port: config.porta, hostname: "0.0.0.0" }, ({ port }) =>
  log.info("api_no_ar", { porta: port, versao: config.versao, sentry: Boolean(sentry) }),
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
  await pararServidor();
  await sql.end({ timeout: 5 });
  await sentry?.fechar();
  process.exit(0);
}
process.once("SIGTERM", () => void encerrar("SIGTERM"));
process.once("SIGINT", () => void encerrar("SIGINT"));
