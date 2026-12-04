// Sentry no servidor do painel (Node e o runtime do proxy). Todo erro de página, rota ou Server Action
// que escapa chega em `onRequestError`, com o `digest` que a tela de erro mostra à pessoa.
import * as Sentry from "@sentry/nextjs";
import type { Instrumentation } from "next";
import { OPCOES_SENTRY } from "./lib/observabilidade.ts";

export function register() {
  Sentry.init(OPCOES_SENTRY);
}

export const onRequestError: Instrumentation.onRequestError = (erro, pedido, contexto) => {
  Sentry.withScope((escopo) => {
    const digest = (erro as { digest?: unknown }).digest;
    if (typeof digest === "string") escopo.setTag("digest", digest);
    escopo.setTag("rota", contexto.routePath);
    escopo.setTag("tipo_de_rota", contexto.routeType);
    Sentry.captureRequestError(erro, pedido, contexto);
  });
};
