// Erros do navegador (loader e Widget) para o Sentry, sem o SDK: um POST de envelope
// (https://develop.sentry.dev/sdk/data-model/envelopes/), no formato de evento que a API já manda
// (apps/api/src/sentry.ts), com amostra, no máximo `MAX_POR_PAGINA` por página, e nunca lança.
// Sem dados pessoais: nem id de Visitante, nem URL da página, nem IP (`infer_ip: "never"`), nem
// cor ou Perfil. A mensagem sai com aspas, cores, uuids e números longos trocados por `…`, e os
// quadros da pilha só com arquivos da própria tone. Sem zod: entra no loader (15 KB gzip).

/** Vem da API: `SENTRY_DSN_NAVEGADOR` e `SENTRY_AMOSTRA_NAVEGADOR`. Sem ela, nada é enviado. */
export interface ConfigDeErros {
  /** DSN público do projeto Sentry do navegador (org tone-hq, região US). */
  dsn: string;
  /** Fração dos erros enviada, de 0 a 1. */
  amostra: number;
  /** Commit da API que serviu o script (o mesmo build do Widget). */
  versao: string;
  ambiente: string;
}

export type OrigemDoErro = "loader" | "widget";

export interface ContextoDoRelato {
  origem: OrigemDoErro;
  /** Slug da Loja (público, já vai na URL do script). */
  loja?: string;
  /** Origens dos arquivos da tone: só quadros da pilha nelas vão ao Sentry. */
  proprias: string[];
}

/** Se `x` tem a forma de `ConfigDeErros` (vinda de JSON da página, sem zod). */
export function ehConfigDeErros(x: unknown): x is ConfigDeErros {
  const e = x as Partial<ConfigDeErros> | null;
  return (
    typeof e === "object" &&
    e !== null &&
    typeof e.dsn === "string" &&
    typeof e.amostra === "number" &&
    typeof e.versao === "string" &&
    typeof e.ambiente === "string"
  );
}

/** Um erro e onde ele foi pego (ex.: `iniciar`, `protegido`, `window.error`). */
export type Relator = (erro: unknown, onde: string) => void;

export const MAX_POR_PAGINA = 5;
const MAX_QUADROS = 20;
const MAX_MENSAGEM = 200;

/** `https://{chave}@{host}/{projeto}` → URL do envelope, ou `null` se o DSN não tem essa forma. */
export function destinoDoDsn(dsn: string): string | null {
  const m = /^https:\/\/([0-9a-f]{32})@([a-z0-9.-]+)\/(\d+)$/.exec(dsn);
  return m ? `https://${m[2]}/api/${m[3]}/envelope/?sentry_key=${m[1]}&sentry_version=7` : null;
}

/** A mensagem sem valores (URLs, e-mails, aspas, cores, uuids, números): só a forma do erro sobra. */
export function limparMensagem(mensagem: string): string {
  return mensagem
    .replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, "…")
    .replace(/\S+@\S+/g, "…")
    .replace(/(["'`]).*?\1/g, "$1…$1")
    .replace(/#[0-9a-f]{3,8}\b/gi, "#…")
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "…")
    .replace(/\d{4,}/g, "…")
    .slice(0, MAX_MENSAGEM);
}

type Quadro = { filename: string; lineno: number; colno: number };

/** Quadros da pilha (do mais antigo ao mais novo, como o Sentry quer), só arquivos da tone, sem query. */
export function quadrosDaPilha(pilha: string, proprias: string[]): Quadro[] {
  const quadros: Quadro[] = [];
  for (const linha of pilha.split("\n")) {
    const m = /(https?:\/\/[^\s()]+?):(\d+):(\d+)\)?\s*$/.exec(linha);
    if (!m) continue;
    const arquivo = (m[1] as string).split(/[?#]/)[0] as string;
    if (!proprias.some((o) => arquivo.startsWith(`${o}/`))) continue;
    quadros.push({ filename: arquivo, lineno: Number(m[2]), colno: Number(m[3]) });
    if (quadros.length === MAX_QUADROS) break;
  }
  return quadros.reverse();
}

const hex = (n: number) => Array.from({ length: n }, () => Math.floor(Math.random() * 16).toString(16)).join("");

/** O corpo do envelope: cabeçalho, cabeçalho do item e o evento, um por linha. */
export function montarEnvelope(erro: unknown, onde: string, config: ConfigDeErros, ctx: ContextoDoRelato): string {
  const e = erro instanceof Error ? erro : null;
  const tipo = e && /^\w{1,40}$/.test(e.name) ? e.name : "Error";
  const frames = e?.stack ? quadrosDaPilha(e.stack, ctx.proprias) : [];
  const tags: Record<string, string> = { origem: ctx.origem, onde: onde.slice(0, 40) };
  if (ctx.loja) tags.loja = ctx.loja;
  const evento = {
    event_id: hex(32),
    timestamp: Date.now() / 1000,
    platform: "javascript",
    level: "error",
    release: config.versao,
    environment: config.ambiente,
    sdk: { name: "tone.navegador", version: "1", settings: { infer_ip: "never" } },
    tags,
    exception: {
      values: [
        {
          type: tipo,
          value: e ? limparMensagem(e.message) : "valor lançado sem ser Error",
          mechanism: { type: "generic", handled: true },
          ...(frames.length ? { stacktrace: { frames } } : {}),
        },
      ],
    },
  };
  const cabecalho = { event_id: evento.event_id, sent_at: new Date().toISOString(), dsn: config.dsn };
  return `${JSON.stringify(cabecalho)}\n${JSON.stringify({ type: "event" })}\n${JSON.stringify(evento)}`;
}

/**
 * O relator da página: sem config ou com DSN fora da forma, não faz nada. Cada erro passa pela
 * amostra; os enviados param em `MAX_POR_PAGINA`. `text/plain` sem credenciais nem Referer: sem
 * preflight e sem a URL da Loja.
 */
export function criarRelator(
  config: ConfigDeErros | undefined,
  ctx: ContextoDoRelato,
  sortear: () => number = Math.random,
): Relator {
  const destino = config ? destinoDoDsn(config.dsn) : null;
  if (!config || !destino) return () => {};
  let enviados = 0;
  return (erro, onde) => {
    try {
      if (enviados >= MAX_POR_PAGINA || !(sortear() < config.amostra)) return;
      enviados++;
      fetch(destino, {
        method: "POST",
        body: montarEnvelope(erro, onde, config, ctx),
        keepalive: true,
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }).catch(() => {});
    } catch {
      // relatar nunca quebra a página
    }
  };
}
