// O app Hono da API: middlewares comuns, tratamento de erro e rotas. Sem I/O próprio: banco, log e
// Sentry chegam por `deps`, para os testes montarem o app com o que quiserem.
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { routePath } from "hono/route";
import { secureHeaders } from "hono/secure-headers";
import { codigoDoStatus, responderErro } from "./erros.ts";
import type { Campos, Log } from "./log.ts";
import { type DepsDevolucoes, rotasDevolucoes } from "./rotas/devolucoes.ts";
import { type DepsFontes, rotasFontes } from "./rotas/fontes.ts";
import { type DepsGuarda, guardaDaLoja } from "./rotas/guarda-loja.ts";
import { type DepsLoader, rotasLoader } from "./rotas/loader.ts";
import { type DepsPainel, rotasPainel } from "./rotas/painel.ts";
import { rotasRuntime } from "./rotas/runtime.ts";
import { rotasSaude } from "./rotas/saude.ts";
import { type DepsShopify, rotasShopify } from "./rotas/shopify.ts";
import { type DepsWidget, rotasWidget } from "./rotas/widget.ts";
import type { DadosAcerto } from "./runtime/acerto.ts";
import type { DadosRuntime } from "./runtime/dados.ts";
import { ErroShopify } from "./shopify/admin.ts";
import type { AmbienteApi, ContextoDaRequisicao } from "./tipos.ts";

export type Deps = DepsGuarda & {
  log: Log;
  versao: string;
  bancoResponde: () => Promise<boolean>;
  /** Consultas e escritas do runtime público. */
  dados: DadosRuntime;
  /** Pergunta de acerto; sem ela, `acerto/*` responde 404. */
  acertos?: DadosAcerto;
  /** Bundle e URLs públicas para `/l/{loja}.js`. */
  loader: DepsLoader["loader"];
  /** Build do Widget e config da página para `/w/`; sem ele, `/w/` responde 404. */
  widget?: DepsWidget["widget"];
  /** App Shopify (OAuth e webhooks); sem ele, `/shopify/*` responde 404. */
  shopify?: DepsShopify["shopify"];
  /** Devoluções por tom (token de API da Loja ou sessão do painel); sem ele, `/v1/devolucoes` responde 404. */
  devolucoes?: DepsDevolucoes["devolucoes"];
  /** Rotas do painel (sessão do Supabase Auth); sem ele, `/v1/painel/*` responde 404. */
  painel?: DepsPainel["painel"];
  /** Fontes do Google pela API (`fonte_google` da Aparência); sem ele, `/fontes/*` responde 404. */
  fontes?: DepsFontes;
  /** Manda o erro para o Sentry, quando configurado. */
  relatarErro?: (erro: unknown, contexto: ContextoDaRequisicao) => void;
};

/** Maior corpo aceito. Os do runtime público (eventos em lote, Recomendação) são bem menores. */
const MAX_CORPO = 256 * 1024;

function contextoDaRequisicao(c: Context<AmbienteApi>): ContextoDaRequisicao {
  return {
    requestId: c.get("requestId"),
    metodo: c.req.method,
    caminho: c.req.path,
    // O padrão da rota que respondeu (`/v1/painel/aparencia`, `/l/:arquivo`): agrupa sem ids.
    rota: routePath(c, -1) || undefined,
    loja: (c.get("loja") ?? c.get("lojaAutorizada"))?.slug,
  };
}

function camposDoLog({ requestId, ...resto }: ContextoDaRequisicao): Campos {
  return { request_id: requestId, ...resto };
}

export function criarApp(deps: Deps) {
  const app = new Hono<AmbienteApi>();

  app.use(requestId());
  app.use(async (c, next) => {
    const inicio = performance.now();
    await next();
    deps.log.info("requisicao", {
      ...camposDoLog(contextoDaRequisicao(c)),
      status: c.res.status,
      ms: Math.round(performance.now() - inicio),
    });
  });
  // `/l/{loja}.js` é carregado por <script> na página da Loja: o recurso precisa valer entre origens.
  // O Widget (`/w/`) é emoldurado pela Loja: sem X-Frame-Options; quem decide é o CSP
  // `frame-ancestors` da rota, com os domínios da Loja.
  const cabecalhos = secureHeaders({ crossOriginResourcePolicy: "cross-origin" });
  const cabecalhosDoWidget = secureHeaders({ crossOriginResourcePolicy: "cross-origin", xFrameOptions: false });
  app.use((c, next) => (c.req.path.startsWith("/w/") ? cabecalhosDoWidget(c, next) : cabecalhos(c, next)));
  app.use(bodyLimit({ maxSize: MAX_CORPO, onError: (c) => responderErro(c, "corpo_grande_demais", 413) }));

  app.onError((erro, c) => {
    if (erro instanceof HTTPException && erro.status < 500) {
      return responderErro(c, codigoDoStatus(erro.status), erro.status);
    }
    const contexto = contextoDaRequisicao(c);
    // Sem a mensagem: a do Postgres repete o valor recebido (ex.: um id de Visitante). O SQLSTATE basta.
    deps.log.erro("erro_nao_tratado", {
      ...camposDoLog(contexto),
      tipo: erro instanceof Error ? erro.name : typeof erro,
      codigo: (erro as { code?: unknown }).code?.toString(),
      ...(erro instanceof ErroShopify ? { mensagem: erro.message } : {}),
    });
    deps.relatarErro?.(erro, contexto);
    return responderErro(c, "erro_interno", 500);
  });
  app.notFound((c) => responderErro(c, "nao_encontrado", 404));

  app.route("/", rotasSaude(deps));
  app.route("/", rotasLoader(deps));
  if (deps.fontes) app.route("/", rotasFontes(deps.fontes));
  app.route("/", rotasWidget({ lojas: deps.lojas, widget: deps.widget ?? { arquivos: null } }));
  if (deps.shopify) app.route("/", rotasShopify({ log: deps.log, shopify: deps.shopify }));
  if (deps.devolucoes) app.route("/v1/devolucoes", rotasDevolucoes({ devolucoes: deps.devolucoes }));
  if (deps.painel) app.route("/v1/painel", rotasPainel({ painel: deps.painel }));

  // Runtime público (docs/arquitetura.md): toda rota nova com a Loja na URL passa pela guarda.
  app.use("/v1/lojas/:loja/*", guardaDaLoja(deps));
  app.route("/v1/lojas/:loja", rotasRuntime(deps));

  return app;
}
