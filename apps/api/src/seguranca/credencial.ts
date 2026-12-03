// Partes comuns das rotas autenticadas (Devoluções por tom, painel): a credencial do `Authorization`
// e a resposta 429 do limite de requisições.
import type { Context } from "hono";
import { responderErro } from "../erros.ts";
import type { AmbienteApi } from "../tipos.ts";
import type { LimiteDeRequisicoes } from "./limite.ts";

/** O token de `Authorization: Bearer <token>`, ou `undefined`. */
export function credencialBearer(c: Context<AmbienteApi>): string | undefined {
  return /^Bearer (\S+)$/.exec(c.req.header("authorization") ?? "")?.[1];
}

/** Conta uma requisição de `chave`; estourado, devolve o 429 com `Retry-After` pronto. */
export function passarNoLimite(c: Context<AmbienteApi>, limite: LimiteDeRequisicoes, chave: string) {
  if (limite.contar(chave)) return null;
  c.header("Retry-After", String(limite.segundosAteLiberar(chave)));
  return responderErro(c, "limite_de_requisicoes", 429);
}
