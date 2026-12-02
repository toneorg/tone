// HMAC dos webhooks da Shopify (RNF-10): base64 do HMAC-SHA256 do corpo cru, no cabeçalho
// X-Shopify-Hmac-Sha256. Copiado de toneorg/widget@542cd9e:server/security/hmac.ts.
import { createHmac, timingSafeEqual } from "node:crypto";

export function assinarCorpo(corpoCru: string, segredo: string): string {
  return createHmac("sha256", segredo).update(corpoCru, "utf8").digest("base64");
}

/** Compara em tempo constante. Assinatura ausente ou de outro tamanho é recusada. */
export function corpoAssinado(corpoCru: string, assinatura: string | null | undefined, segredo: string): boolean {
  if (!assinatura) return false;
  const esperada = Buffer.from(assinarCorpo(corpoCru, segredo));
  const recebida = Buffer.from(assinatura);
  return esperada.length === recebida.length && timingSafeEqual(esperada, recebida);
}
