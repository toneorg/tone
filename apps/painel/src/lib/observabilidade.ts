// Sentry do painel (projeto tone-painel da org tone-ik, "Prevent Storing of IP Addresses" ligado),
// usado pelo servidor (`instrumentation.ts`) e pelo navegador (`instrumentation-client.ts`). Liga só
// na Vercel (produção e preview); em desenvolvimento o erro fica no terminal e no console.
//
// Sem dado pessoal (AGENTS.md): nada de usuário, cookie, cabeçalho, corpo ou query string (o link de
// entrada leva `token_hash` na URL). O e-mail de quem entrou nunca vai; a Loja vai pelo slug.
import type { BrowserOptions, ErrorEvent, EventHint } from "@sentry/nextjs";

/** DSN público do projeto tone-painel: pode ficar no código, como o do navegador no `fly.toml`. */
export const DSN_PAINEL =
  "https://dede0c34a99db0344b6c6d08af5de76c@o4512521756737536.ingest.us.sentry.io/4512545433649152";

/** `production`, `preview` ou `development` (fora da Vercel), fixado no build por `next.config.ts`. */
export const AMBIENTE = process.env.NEXT_PUBLIC_AMBIENTE ?? "development";
/** Commit do deploy (Vercel), para o Sentry dizer em qual versão o erro apareceu. */
export const VERSAO = process.env.NEXT_PUBLIC_VERSAO ?? "dev";
export const SENTRY_LIGADO = AMBIENTE === "production" || AMBIENTE === "preview";

const semQuery = (url: string) => url.split(/[?#]/)[0] ?? url;

/** Tira do evento o que pode identificar alguém, antes de sair da máquina. */
export function limparEvento(evento: ErrorEvent, _dica?: EventHint): ErrorEvent {
  delete evento.user;
  if (evento.request) {
    evento.request = { method: evento.request.method, url: evento.request.url && semQuery(evento.request.url) };
  }
  for (const b of evento.breadcrumbs ?? []) {
    if (typeof b.data?.url === "string") b.data.url = semQuery(b.data.url);
    if (typeof b.data?.from === "string") b.data.from = semQuery(b.data.from);
    if (typeof b.data?.to === "string") b.data.to = semQuery(b.data.to);
  }
  return evento;
}

/** Opções iguais no servidor e no navegador. */
export const OPCOES_SENTRY: BrowserOptions = {
  dsn: DSN_PAINEL,
  enabled: SENTRY_LIGADO,
  environment: AMBIENTE,
  release: VERSAO,
  // Só erros e logs: sem rastreamento de desempenho por enquanto (a latência da API está no log dela).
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
  beforeSend: limparEvento,
};
