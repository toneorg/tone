// Configuração da API, lida do ambiente e validada uma vez na partida. Em produção os valores vêm
// do fly.toml ([env]) e dos segredos do Fly; em desenvolvimento, de apps/api/.env.
import { z } from "zod";

const vazioComoAusente = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

const listaDeOrigens = z.preprocess(
  (v) =>
    typeof v === "string"
      ? v
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      : v,
  z.array(z.url({ protocol: /^https?$/ }).transform((u) => new URL(u).origin)).default([]),
);

const Ambiente = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),
  /** Supabase: pooler em modo sessão (porta 5432). Local: `pnpm db:start` (porta 54432). */
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(50).default(5),
  /** Sem DSN, nada vai para o Sentry. */
  SENTRY_DSN: z.preprocess(vazioComoAusente, z.url().optional()),
  /** Commit em produção (build arg do deploy). */
  VERSAO: z.preprocess(vazioComoAusente, z.string().default("dev")),
  /** Origens da própria tone aceitas para qualquer Loja (ex.: a CDN do Widget), separadas por vírgula. */
  ORIGENS_TONE: listaDeOrigens,
  /** Requisições por minuto de um IP numa Loja no runtime público. */
  LIMITE_POR_MINUTO: z.coerce.number().int().min(1).default(120),
});

export type Config = {
  ambiente: "development" | "test" | "production";
  porta: number;
  urlBanco: string;
  maxConexoes: number;
  sentryDsn: string | undefined;
  versao: string;
  origensTone: string[];
  limitePorMinuto: number;
};

/** Lê e valida o ambiente. Falha com a lista de variáveis erradas, sem mostrar os valores. */
export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const r = Ambiente.safeParse(env);
  if (!r.success) {
    const campos = r.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Configuração inválida: ${campos}`);
  }
  const e = r.data;
  return {
    ambiente: e.NODE_ENV,
    porta: e.PORT,
    urlBanco: e.DATABASE_URL,
    maxConexoes: e.DATABASE_POOL_MAX,
    sentryDsn: e.SENTRY_DSN,
    versao: e.VERSAO,
    origensTone: e.ORIGENS_TONE,
    limitePorMinuto: e.LIMITE_POR_MINUTO,
  };
}
