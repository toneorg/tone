// Sentry (RNF-15), só quando SENTRY_DSN está definido (projeto tone-api da org tone-ik). Sem dados
// pessoais: nada de IP, cabeçalho, corpo ou query string; o erro vai com request_id, rota e Loja.
// Os logs estruturados (`log.ts`) que importam vão também para o Sentry Logs, que guarda por mais
// tempo que o buffer do `fly logs`: os campos deles já seguem a mesma regra (nada pessoal).
import * as Sentry from "@sentry/node";
import type { Campos } from "./log.ts";
import type { ContextoDaRequisicao } from "./tipos.ts";

/** Padrão da rota no Hono (`/v1/painel/aparencia`, `/l/:arquivo`): sem ids, serve de tag. */
const ROTA = /^[A-Za-z0-9/:_.*{}+?-]{1,120}$/;

export function iniciarSentry(opcoes: { dsn: string; ambiente: string; versao: string }) {
  Sentry.init({
    dsn: opcoes.dsn,
    environment: opcoes.ambiente,
    release: opcoes.versao,
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
    },
    beforeSend(evento, dica) {
      // Lista permitida: integrações podem anexar SQL, causas, breadcrumbs e variáveis.
      // Remover só request/user não impede esses valores de saírem na exceção.
      const codigo = (dica.originalException as { code?: unknown } | undefined)?.code;
      const sqlstate = typeof codigo === "string" && /^[0-9A-Z]{5}$/.test(codigo) ? codigo : undefined;
      const tipos = new Set(["Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "PostgresError"]);
      const tags: Record<string, string> = {};
      if (sqlstate) tags.sqlstate = sqlstate;
      const requestId = evento.tags?.request_id;
      if (typeof requestId === "string" && /^[0-9a-f-]{36}$/i.test(requestId)) tags.request_id = requestId;
      const metodo = evento.tags?.metodo;
      if (typeof metodo === "string" && /^(GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD)$/.test(metodo)) tags.metodo = metodo;
      // A rota pode conter identificadores: preserve apenas a família técnica.
      const caminho = evento.tags?.caminho;
      if (typeof caminho === "string") {
        tags.caminho =
          caminho === "/health" ? caminho : caminho.startsWith("/v1/lojas/") ? "/v1/lojas/:loja/*" : "outra";
      }
      const rota = evento.tags?.rota;
      if (typeof rota === "string" && ROTA.test(rota)) tags.rota = rota;
      const loja = evento.tags?.loja;
      if (typeof loja === "string" && /^[a-z0-9-]{1,80}$/.test(loja)) tags.loja = loja;
      return {
        type: undefined,
        event_id: evento.event_id,
        timestamp: evento.timestamp,
        platform: "node",
        level: "error",
        environment: opcoes.ambiente,
        release: opcoes.versao,
        tags,
        exception: {
          values: evento.exception?.values?.map((excecao) => ({
            type: tipos.has(excecao.type ?? "") ? excecao.type : "Error",
            value: "Erro interno da API",
            stacktrace: {
              frames: excecao.stacktrace?.frames?.map((quadro) => ({
                // O bundle roda nestes dois arquivos fixos, sem caminhos enviados pela Cliente.
                filename: /^\/app\/(main|migrar)\.js$/.test(quadro.filename ?? "") ? quadro.filename : undefined,
                lineno: quadro.lineno,
                colno: quadro.colno,
              })),
            },
          })),
        },
      };
    },
  });
  return {
    relatarErro(erro: unknown, contexto: ContextoDaRequisicao) {
      Sentry.captureException(erro, {
        tags: {
          request_id: contexto.requestId,
          metodo: contexto.metodo,
          caminho: contexto.caminho,
          rota: contexto.rota,
          loja: contexto.loja,
        },
      });
    },
    /** Uma linha do log estruturado no Sentry Logs, com os mesmos campos. */
    espelharLog(nivel: "info" | "erro", msg: string, campos: Campos = {}) {
      const atributos = Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== undefined && v !== null));
      if (nivel === "erro") Sentry.logger.error(msg, atributos);
      else Sentry.logger.info(msg, atributos);
    },
    fechar: () => Sentry.close(2000),
  };
}
