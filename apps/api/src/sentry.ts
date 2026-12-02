// Sentry (RNF-15), só quando SENTRY_DSN está definido. Sem dados pessoais: nada de IP, cabeçalho,
// corpo ou query string; o erro vai com request_id, rota e Loja.
import * as Sentry from "@sentry/node";
import type { ContextoDaRequisicao } from "./tipos.ts";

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
    beforeSend(evento) {
      delete evento.request;
      delete evento.user;
      return evento;
    },
  });
  return {
    relatarErro(erro: unknown, contexto: ContextoDaRequisicao) {
      Sentry.captureException(erro, {
        tags: {
          request_id: contexto.requestId,
          metodo: contexto.metodo,
          caminho: contexto.caminho,
          loja: contexto.loja,
        },
      });
    },
    fechar: () => Sentry.close(2000),
  };
}
