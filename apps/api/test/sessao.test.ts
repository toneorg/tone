// Sessão do painel (issue #26): access token do Supabase assinado com chave assimétrica (JWKS) ou HS256.
import { Jwt } from "hono/utils/jwt";
import { describe, expect, it } from "vitest";
import { verificadorSupabase } from "../src/seguranca/sessao.ts";

const URL_SUPABASE = "https://projeto.supabase.co";
const USUARIO = "6f1c1a52-3a0e-4b39-9f2a-1d1d6f3c0001";

async function parDeChaves(kid: string) {
  const par = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const publica = { ...(await crypto.subtle.exportKey("jwk", par.publicKey)), kid, alg: "ES256", use: "sig" };
  const privada = { ...(await crypto.subtle.exportKey("jwk", par.privateKey)), kid, alg: "ES256" };
  return { publica, privada };
}

const claims = (extra: Record<string, unknown> = {}) => ({
  sub: USUARIO,
  role: "authenticated",
  aud: "authenticated",
  iss: `${URL_SUPABASE}/auth/v1`,
  exp: Math.floor(Date.now() / 1000) + 600,
  ...extra,
});

describe("verificadorSupabase", () => {
  it("aceita ES256 do JWKS do projeto, com cache, e busca de novo quando a chave gira", async () => {
    const k1 = await parDeChaves("k1");
    const k2 = await parDeChaves("k2");
    let publicadas = [k1.publica];
    let buscas = 0;
    let agora = 0;
    const buscar = (async (url: string) => {
      expect(url).toBe(`${URL_SUPABASE}/auth/v1/.well-known/jwks.json`);
      buscas++;
      return new Response(JSON.stringify({ keys: publicadas }));
    }) as typeof fetch;
    const verificar = verificadorSupabase({ url: `${URL_SUPABASE}/`, buscar, agora: () => agora });

    const t1 = await Jwt.sign(claims(), k1.privada, "ES256");
    expect(await verificar(t1)).toBe(USUARIO);
    expect(await verificar(t1)).toBe(USUARIO);
    expect(buscas).toBe(1);

    publicadas = [k1.publica, k2.publica];
    agora = 2 * 60_000;
    expect(await verificar(await Jwt.sign(claims(), k2.privada, "ES256"))).toBe(USUARIO);
    expect(buscas).toBe(2);

    expect(
      await verificar(await Jwt.sign(claims({ iss: "https://outro.supabase.co/auth/v1" }), k1.privada, "ES256")),
    ).toBeNull();
  });

  it("avisa quando o JWKS não vem (HTTP ou rede), sem lançar", async () => {
    const k = await parDeChaves("k");
    const token = await Jwt.sign(claims(), k.privada, "ES256");
    const falhas: unknown[] = [];
    const fora = (async () => new Response("indisponível", { status: 503 })) as unknown as typeof fetch;
    expect(
      await verificadorSupabase({ url: URL_SUPABASE, buscar: fora, aoFalharJwks: (m) => falhas.push(m) })(token),
    ).toBeNull();
    const semRede = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as typeof fetch;
    expect(
      await verificadorSupabase({ url: URL_SUPABASE, buscar: semRede, aoFalharJwks: (m) => falhas.push(m) })(token),
    ).toBeNull();
    expect(falhas).toEqual([{ status: 503 }, { rede: "TypeError" }]);
  });

  it("não aceita HS256 sem segredo nem assimétrico sem URL", async () => {
    const k = await parDeChaves("k");
    expect(
      await verificadorSupabase({ url: URL_SUPABASE })(await Jwt.sign(claims(), "s".repeat(40), "HS256")),
    ).toBeNull();
    expect(
      await verificadorSupabase({ segredo: "s".repeat(40) })(await Jwt.sign(claims(), k.privada, "ES256")),
    ).toBeNull();
  });
});
