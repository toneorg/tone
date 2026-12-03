// HMAC da Shopify (RNF-10), com o segredo do app (client secret):
// - webhooks: base64 do HMAC-SHA256 do corpo cru, no cabeçalho X-Shopify-Hmac-Sha256. Copiado de
//   toneorg/widget@542cd9e:server/security/hmac.ts.
// - OAuth (instalação e callback): hex do HMAC-SHA256 da query sem `hmac`, chaves em ordem, `k=v`
//   unidos por `&`.
import { createHmac, timingSafeEqual } from "node:crypto";

export function assinarCorpo(corpoCru: string, segredo: string): string {
  return createHmac("sha256", segredo).update(corpoCru, "utf8").digest("base64");
}

/** Compara em tempo constante. Assinatura ausente ou de outro tamanho é recusada. */
function iguais(esperada: string, recebida: string | null | undefined): boolean {
  if (!recebida) return false;
  const a = Buffer.from(esperada);
  const b = Buffer.from(recebida);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function corpoAssinado(corpoCru: string, assinatura: string | null | undefined, segredo: string): boolean {
  return iguais(assinarCorpo(corpoCru, segredo), assinatura);
}

function mensagemDaConsulta(params: URLSearchParams, codificar: boolean): string {
  const resto = [...params]
    .filter(([k]) => k !== "hmac" && k !== "signature")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return codificar ? new URLSearchParams(resto).toString() : resto.map(([k, v]) => `${k}=${v}`).join("&");
}

/** `codificar`: valores como na URL (`=` do `host` em base64 vira `%3D`), como fazem as bibliotecas da Shopify. */
export function assinarConsulta(params: URLSearchParams, segredo: string, codificar = false): string {
  return createHmac("sha256", segredo).update(mensagemDaConsulta(params, codificar), "utf8").digest("hex");
}

/**
 * A query veio da Shopify: `hmac` confere com o resto dos parâmetros. Aceita a mensagem com os
 * valores decodificados (o exemplo da documentação) ou codificados como na URL (as bibliotecas
 * oficiais): os dois só diferem quando um valor tem caractere reservado.
 */
export function consultaAssinada(params: URLSearchParams, segredo: string): boolean {
  const hmac = params.get("hmac");
  return iguais(assinarConsulta(params, segredo), hmac) || iguais(assinarConsulta(params, segredo, true), hmac);
}
