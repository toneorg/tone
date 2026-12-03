// Cifra do token da Shopify (RNF-10): AES-256-GCM com chave de 32 bytes fora do banco (segredo do Fly
// `SHOPIFY_CHAVE_TOKEN`, em base64). Formato guardado: `v1.<iv>.<tag>.<cifrado>`, cada parte em
// base64url. O `v1` deixa trocar o esquema (ou a chave) sem adivinhar o formato das linhas antigas.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSAO = "v1";

/** Lê a chave em base64; falha se não tiver 32 bytes. */
export function lerChave(base64: string): Buffer {
  const chave = Buffer.from(base64, "base64");
  if (chave.length !== 32) throw new Error("a chave do token precisa ter 32 bytes (base64)");
  return chave;
}

export function cifrar(texto: string, chave: Buffer): string {
  const iv = randomBytes(12);
  const cifra = createCipheriv("aes-256-gcm", chave, iv);
  const cifrado = Buffer.concat([cifra.update(texto, "utf8"), cifra.final()]);
  const partes = [iv, cifra.getAuthTag(), cifrado].map((p) => p.toString("base64url"));
  return [VERSAO, ...partes].join(".");
}

/** Lança se o formato for outro, a chave estiver errada ou o texto tiver sido mexido. */
export function decifrar(guardado: string, chave: Buffer): string {
  const [versao, iv, tag, cifrado, ...resto] = guardado.split(".");
  if (versao !== VERSAO || !iv || !tag || cifrado === undefined || resto.length > 0) {
    throw new Error("token cifrado em formato desconhecido");
  }
  const decifra = createDecipheriv("aes-256-gcm", chave, Buffer.from(iv, "base64url"));
  decifra.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decifra.update(Buffer.from(cifrado, "base64url")), decifra.final()]).toString("utf8");
}
