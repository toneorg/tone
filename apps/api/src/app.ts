// O app Hono da API: middlewares comuns, tratamento de erro e rotas. Sem I/O próprio: banco, log e
// Sentry chegam por `deps`, para os testes montarem o app com o que quiserem.
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { codigoDoStatus, responderErro } from "./erros.ts";
import type { Campos, Log } from "./log.ts";
import { type DepsGuarda, guardaDaLoja } from "./rotas/guarda-loja.ts";
import { type DepsLoader, rotasLoader } from "./rotas/loader.ts";
import { rotasRuntime } from "./rotas/runtime.ts";
import { rotasSaude } from "./rotas/saude.ts";
import type { DadosRuntime } from "./runtime/dados.ts";
import type { AmbienteApi, ContextoDaRequisicao } from "./tipos.ts";

export type Deps = DepsGuarda & {
  log: Log;
  versao: string;
  bancoResponde: () => Promise<boolean>;
  /** Consultas e escritas do runtime público. */
  dados: DadosRuntime;
  /** Bundle e URLs públicas para `/l/{loja}.js`. */
  loader: DepsLoader["loader"];
  /** Manda o erro para o Sentry, quando configurado. */
  relatarErro?: (erro: unknown, contexto: ContextoDaRequisicao) => void;
};

/** Maior corpo aceito. Os do runtime público (eventos em lote, Recomendação) são bem menores. */
const MAX_CORPO = 256 * 1024;

function contextoDaRequisicao(c: Context<AmbienteApi>): ContextoDaRequisicao {
  return { requestId: c.get("requestId"), metodo: c.req.method, caminho: c.req.path, loja: c.get("loja")?.slug };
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
  app.use(secureHeaders({ crossOriginResourcePolicy: "cross-origin" }));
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
    });
    deps.relatarErro?.(erro, contexto);
    return responderErro(c, "erro_interno", 500);
  });
  app.notFound((c) => responderErro(c, "nao_encontrado", 404));

  app.route("/", rotasSaude(deps));
  app.route("/", rotasLoader(deps));

  // Runtime público (docs/arquitetura.md): toda rota nova com a Loja na URL passa pela guarda.
  app.use("/v1/lojas/:loja/*", guardaDaLoja(deps));
  app.route("/v1/lojas/:loja", rotasRuntime(deps));

  return app;
}
