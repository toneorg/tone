// Conexão com o Postgres (driver `postgres`). A API conecta como dona das tabelas, que ignora o RLS
// (migration *_base.sql); as consultas do painel vão abrir transações como `authenticated`.
import postgres from "postgres";

export type Sql = postgres.Sql;
/** Conexão dentro de `sql.begin`: mesmas consultas, sem `begin`/`end`. */
export type Transacao = postgres.TransactionSql;

const HOSTS_LOCAIS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function conectar(url: string, opcoes: { max?: number } = {}): Sql {
  const local = HOSTS_LOCAIS.has(new URL(url).hostname);
  return postgres(url, {
    max: opcoes.max ?? 5,
    idle_timeout: 20,
    connect_timeout: 5,
    // Funciona também atrás do pooler do Supabase em modo transação (porta 6543).
    prepare: false,
    // Fora da máquina local, só TLS com certificado verificado. A CA do Supabase entra por
    // NODE_EXTRA_CA_CERTS (fly.toml).
    ssl: local ? false : { rejectUnauthorized: true },
    connection: { application_name: "tone-api", statement_timeout: 5000 },
    onnotice: () => {},
  });
}

/** Valor como parâmetro jsonb (o driver serializa; `JSON.stringify` + `::jsonb` gravaria uma string JSON). */
export const json = (q: Sql | Transacao, valor: unknown) => q.json(valor as Parameters<Sql["json"]>[0]);

/** A linha de uma Loja que a rota já autorizou; faltar é erro de programa (a Loja sumiu no meio). */
export function exigirLinha<T>(linhas: readonly T[]): T {
  const [linha] = linhas;
  if (linha === undefined) throw new Error("loja_autorizada_sumiu");
  return linha;
}

/** `true` se o banco responde em até `limiteMs`. Não lança. */
export async function bancoResponde(sql: Sql, limiteMs = 2000): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const tempoEsgotado = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), limiteMs);
  });
  try {
    return await Promise.race([sql`select 1`.then(() => true), tempoEsgotado]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
