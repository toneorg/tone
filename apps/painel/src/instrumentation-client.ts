// Sentry no navegador do painel: erros de render e de evento que o servidor não vê (como a tela de
// Aparência que quebrava só no navegador, #84). Sem replay e sem rastreamento.
import * as Sentry from "@sentry/nextjs";
import { OPCOES_SENTRY } from "./lib/observabilidade.ts";

Sentry.init(OPCOES_SENTRY);
