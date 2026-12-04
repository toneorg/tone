// Sessão do painel (RF-801, ADR 0005): o Lojista e o Admin tone entram pelo Supabase Auth e o painel
// manda o access token como `Authorization: Bearer <jwt>`. Aqui só se confere a assinatura e se tira
// o usuário (`sub`); quem ele é na Loja (`usuarios_loja`, `admins_tone`) é a rota que decide.
//
// Projetos Supabase novos assinam com chave assimétrica (ES256/RS256), publicada no JWKS de
// `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`; o Supabase local e projetos antigos usam HS256 com o
// JWT secret. Os dois são aceitos, cada um com a sua configuração.
import { Jwt } from "hono/utils/jwt";
import { z } from "zod";

type HonoJsonWebKey = NonNullable<Parameters<typeof Jwt.verifyWithJwks>[1]["keys"]>[number];

/** Id do usuário (`auth.users.id`) de um access token válido, ou `null`. Não lança. */
export type VerificadorDeSessao = (token: string) => Promise<string | null>;

export type ConfigSessao = {
  /** URL do projeto Supabase (ex.: `https://xyz.supabase.co`): JWKS e emissor. */
  url?: string;
  /** JWT secret (HS256), para o Supabase local e chaves legadas. */
  segredo?: string;
  /** `fetch` trocável nos testes. */
  buscar?: typeof fetch;
  agora?: () => number;
  /**
   * O JWKS do Supabase não veio (HTTP fora de 2xx ou rede). Sem ele, toda sessão vira 401; quem chama
   * registra, porque aqui o verificador só devolve `null`.
   */
  aoFalharJwks?: (motivo: { status: number } | { rede: string }) => void;
};

/** Por quanto tempo as chaves públicas valem antes de buscar de novo (o Supabase gira sem pressa). */
const VALIDADE_JWKS_MS = 10 * 60_000;
/** Chave desconhecida (`kid` novo) força nova busca, no máximo uma vez por este intervalo. */
const INTERVALO_MINIMO_MS = 60_000;

const Claims = z.object({ sub: z.uuid(), role: z.literal("authenticated") });

function cacheDoJwks(url: string, buscar: typeof fetch, agora: () => number, aoFalhar: ConfigSessao["aoFalharJwks"]) {
  let chaves: HonoJsonWebKey[] = [];
  let buscadoEm = Number.NEGATIVE_INFINITY;
  return async (kid: string | undefined): Promise<HonoJsonWebKey[]> => {
    const t = agora();
    const conhecida = chaves.some((k) => k.kid === kid);
    const vencido = t - buscadoEm > VALIDADE_JWKS_MS;
    if (vencido || (!conhecida && t - buscadoEm > INTERVALO_MINIMO_MS)) {
      buscadoEm = t;
      let r: Response;
      try {
        r = await buscar(`${url}/auth/v1/.well-known/jwks.json`, { signal: AbortSignal.timeout(3000) });
      } catch (e) {
        aoFalhar?.({ rede: e instanceof Error ? e.name : "desconhecido" });
        throw e;
      }
      if (r.ok) chaves = ((await r.json()) as { keys?: HonoJsonWebKey[] }).keys ?? [];
      else aoFalhar?.({ status: r.status });
    }
    return chaves;
  };
}

export function verificadorSupabase(cfg: ConfigSessao): VerificadorDeSessao {
  const url = cfg.url?.replace(/\/+$/, "");
  const verificacao = { aud: "authenticated", ...(url ? { iss: `${url}/auth/v1` } : {}) };
  const jwks = url ? cacheDoJwks(url, cfg.buscar ?? fetch, cfg.agora ?? Date.now, cfg.aoFalharJwks) : undefined;

  return async (token) => {
    try {
      const { alg, kid } = Jwt.decode(token).header;
      let payload: unknown;
      if (alg === "HS256") {
        if (!cfg.segredo) return null;
        payload = await Jwt.verify(token, cfg.segredo, { alg: "HS256", ...verificacao });
      } else {
        if (!jwks) return null;
        const keys = await jwks(kid);
        payload = await Jwt.verifyWithJwks(token, {
          keys,
          allowedAlgorithms: ["ES256", "RS256"],
          verification: verificacao,
        });
      }
      const claims = Claims.safeParse(payload);
      return claims.success ? claims.data.sub : null;
    } catch {
      return null;
    }
  };
}
