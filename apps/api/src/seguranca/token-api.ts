// Token de API da Loja (issue #26): `tone_sk_` + 32 bytes aleatórios em base64url. O banco guarda só
// o SHA-256 (private.tokens_api); o token aparece uma vez, para quem o criou.
import { createHash, randomBytes } from "node:crypto";

export const PREFIXO_TOKEN = "tone_sk_";
const FORMATO = /^tone_sk_[A-Za-z0-9_-]{43}$/;

export const ehTokenDeApi = (valor: string) => FORMATO.test(valor);

export const hashDoToken = (token: string) => createHash("sha256").update(token).digest("hex");

export function gerarTokenDeApi(): { token: string; prefixo: string; hash: string } {
  const token = PREFIXO_TOKEN + randomBytes(32).toString("base64url");
  return { token, prefixo: token.slice(0, PREFIXO_TOKEN.length + 4), hash: hashDoToken(token) };
}
