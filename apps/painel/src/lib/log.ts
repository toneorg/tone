// Log estruturado do servidor do painel: uma linha JSON por evento, no mesmo formato da API
// (`apps/api/src/log.ts`), que a Vercel mostra em Logs e o Sentry Logs guarda por mais tempo. Nunca
// registrar e-mail, token, corpo ou query string: só rota, Loja (slug), status, código e request_id.
import "server-only";
import * as Sentry from "@sentry/nextjs";

export type Campos = Record<string, string | number | boolean | null | undefined>;

function emitir(nivel: "info" | "erro", msg: string, campos: Campos = {}) {
  const linha = JSON.stringify({ em: new Date().toISOString(), nivel, msg, ...campos });
  if (nivel === "erro") console.error(linha);
  else console.log(linha);
  const atributos = Object.fromEntries(Object.entries(campos).filter(([, v]) => v !== undefined && v !== null));
  if (nivel === "erro") Sentry.logger.error(msg, atributos);
  else Sentry.logger.info(msg, atributos);
}

export const log = {
  info: (msg: string, campos?: Campos) => emitir("info", msg, campos),
  erro: (msg: string, campos?: Campos) => emitir("erro", msg, campos),
};
