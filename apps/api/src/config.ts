// Configuração da API, lida do ambiente e validada uma vez na partida. Em produção os valores vêm
// do fly.toml ([env]) e dos segredos do Fly; em desenvolvimento, de apps/api/.env.
import { type ConfigDeErros, destinoDoDsn } from "@tone/contracts/erros";
import { z } from "zod";
import { lerChave } from "./seguranca/cifra.ts";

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
  /**
   * DSN público do projeto Sentry do navegador (loader e Widget, org tone-ik, região US). Vai
   * embutido em `/l/{loja}.js` e no `index.html` do Widget. Sem ele, o navegador não relata erros.
   */
  SENTRY_DSN_NAVEGADOR: z.preprocess(
    vazioComoAusente,
    z
      .string()
      .refine((v) => destinoDoDsn(v) !== null, "DSN do Sentry")
      .optional(),
  ),
  /** Fração dos erros do navegador enviada ao Sentry (o loader roda em toda página da Loja). */
  SENTRY_AMOSTRA_NAVEGADOR: z.coerce.number().min(0).max(1).default(0.1),
  /** Commit em produção (build arg do deploy). */
  VERSAO: z.preprocess(vazioComoAusente, z.string().default("dev")),
  /** Origens da própria tone aceitas para qualquer Loja (ex.: a CDN do Widget), separadas por vírgula. */
  ORIGENS_TONE: listaDeOrigens,
  /** Origem pública da API, embutida no loader (`/l/{loja}.js`). Sem ela, a da requisição. */
  URL_API: z.preprocess(vazioComoAusente, z.url({ protocol: /^https?$/ }).optional()),
  /** URL do Widget (iframe aberto pelo loader). Sem ela, `/l/{loja}.js` sai desligado. */
  URL_WIDGET: z.preprocess(vazioComoAusente, z.url({ protocol: /^https?$/ }).optional()),
  /** Caminho do bundle do loader; sem ele, `loader.js` ao lado do main ou `apps/loader/dist`. */
  LOADER_JS: z.preprocess(vazioComoAusente, z.string().optional()),
  /** Pasta do build do Widget (`index.html` + `assets/`); sem ela, `widget/` ao lado do main ou `apps/widget/dist`. */
  WIDGET_DIR: z.preprocess(vazioComoAusente, z.string().optional()),
  /** Requisições por minuto de um IP numa Loja no runtime público. */
  LIMITE_POR_MINUTO: z.coerce.number().int().min(1).default(120),
  /**
   * App Shopify (issue #21): client id (público, no fly.toml), client secret (segredo do Fly; também
   * assina os webhooks) e a chave AES-256 do token, 32 bytes em base64 (segredo do Fly). Sem os três,
   * as rotas `/shopify/*` ficam fora do ar.
   */
  SHOPIFY_CLIENT_ID: z.preprocess(vazioComoAusente, z.string().optional()),
  SHOPIFY_CLIENT_SECRET: z.preprocess(vazioComoAusente, z.string().optional()),
  SHOPIFY_CHAVE_TOKEN: z.preprocess(
    vazioComoAusente,
    z
      .string()
      .refine((v) => Buffer.from(v, "base64").length === 32, "32 bytes em base64")
      .transform(lerChave)
      .optional(),
  ),
  /**
   * Supabase Auth do painel (issue #26; ADR 0005): URL do projeto (JWKS das chaves assimétricas e
   * emissor) e, para o Supabase local ou chave legada, o JWT secret (HS256). Sem nenhum dos dois, as
   * rotas autenticadas só aceitam o token de API da Loja.
   */
  SUPABASE_URL: z.preprocess(vazioComoAusente, z.url({ protocol: /^https?$/ }).optional()),
  SUPABASE_JWT_SECRET: z.preprocess(vazioComoAusente, z.string().min(32).optional()),
  /**
   * Chave secreta do projeto Supabase (`sb_secret_…` ou a `service_role` legada; segredo do Fly):
   * cria a conta de quem é convidado para a equipe (issue #27). Sem ela (ou sem SUPABASE_URL),
   * convidar responde 503 e o resto do painel funciona.
   */
  SUPABASE_CHAVE_SECRETA: z.preprocess(vazioComoAusente, z.string().min(20).optional()),
  /** URL do painel, para o link do e-mail de convite (ex.: `https://painel.heytone.app`). */
  URL_PAINEL: z.preprocess(vazioComoAusente, z.url({ protocol: /^https?$/ }).optional()),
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
  urlApi: string | undefined;
  urlWidget: string | undefined;
  arquivoLoader: string | undefined;
  pastaWidget: string | undefined;
  /** Erros do navegador (loader e Widget); ausente = desligado. */
  errosNavegador: ConfigDeErros | undefined;
  /** App Shopify; ausente = rotas `/shopify/*` desligadas. */
  shopify: { clienteId: string; segredo: string; chaveToken: Buffer } | undefined;
  /** Sessão do painel (Supabase Auth); ausente = só token de API nas rotas autenticadas. */
  supabaseAuth: { url: string | undefined; segredo: string | undefined } | undefined;
  /** API de admin do Supabase Auth (convite de equipe); ausente = convite desligado. */
  authAdmin: { url: string; chave: string; urlPainel: string | undefined } | undefined;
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
    urlApi: e.URL_API,
    urlWidget: e.URL_WIDGET,
    arquivoLoader: e.LOADER_JS,
    pastaWidget: e.WIDGET_DIR,
    errosNavegador: e.SENTRY_DSN_NAVEGADOR
      ? { dsn: e.SENTRY_DSN_NAVEGADOR, amostra: e.SENTRY_AMOSTRA_NAVEGADOR, versao: e.VERSAO, ambiente: e.NODE_ENV }
      : undefined,
    shopify:
      e.SHOPIFY_CLIENT_ID && e.SHOPIFY_CLIENT_SECRET && e.SHOPIFY_CHAVE_TOKEN
        ? { clienteId: e.SHOPIFY_CLIENT_ID, segredo: e.SHOPIFY_CLIENT_SECRET, chaveToken: e.SHOPIFY_CHAVE_TOKEN }
        : undefined,
    supabaseAuth:
      e.SUPABASE_URL || e.SUPABASE_JWT_SECRET ? { url: e.SUPABASE_URL, segredo: e.SUPABASE_JWT_SECRET } : undefined,
    authAdmin:
      e.SUPABASE_URL && e.SUPABASE_CHAVE_SECRETA
        ? { url: e.SUPABASE_URL, chave: e.SUPABASE_CHAVE_SECRETA, urlPainel: e.URL_PAINEL }
        : undefined,
  };
}
