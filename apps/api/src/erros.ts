// Respostas de erro: sempre `{ erro, request_id }` (packages/contracts, RespostaErro), nunca a
// mensagem interna, a pilha ou o SQL. O detalhe fica no log e no Sentry, ligado pelo request_id.
import type { CodigoErro, RespostaErro } from "@tone/contracts";
import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { AmbienteApi } from "./tipos.ts";

export function responderErro(c: Context<AmbienteApi>, codigo: CodigoErro, status: ContentfulStatusCode) {
  const corpo: RespostaErro = { erro: codigo, request_id: c.get("requestId") };
  return c.json(corpo, status);
}

/** Código do erro para um status 4xx vindo de uma HTTPException (validação, corpo grande…). */
export function codigoDoStatus(status: number): CodigoErro {
  switch (status) {
    case 401:
      return "nao_autorizado";
    case 403:
      return "proibido";
    case 404:
      return "nao_encontrado";
    case 413:
      return "corpo_grande_demais";
    case 429:
      return "limite_de_requisicoes";
    default:
      return "requisicao_invalida";
  }
}
