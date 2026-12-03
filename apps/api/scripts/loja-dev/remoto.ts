// Roda dentro da máquina do Fly (`tone-api`), onde está o `DATABASE_URL` do banco de produção: executa
// um arquivo SQL numa transação e imprime, numa linha com o prefixo `TONE_SQL `, quantas linhas a
// transação gravou e as linhas da última instrução. O `loja-dev.ts` empacota este arquivo com esbuild,
// sobe por `flyctl ssh sftp` e chama com `node`. O segredo nunca sai da máquina.
import { readFileSync } from "node:fs";
import postgres from "postgres";

type Resultado = postgres.RowList<postgres.Row[]>;

const arquivo = process.argv[2];
const url = process.env.DATABASE_URL;
if (!arquivo || !url) {
  console.error("uso: node remoto.mjs <arquivo.sql> (com DATABASE_URL no ambiente)");
  process.exit(2);
}

const sql = postgres(url, {
  max: 1,
  prepare: false,
  // A CA do Supabase entra por NODE_EXTRA_CA_CERTS (fly.toml).
  ssl: { rejectUnauthorized: true },
  connection: { application_name: "tone-loja-dev", statement_timeout: 60_000 },
  onnotice: () => {},
});

try {
  const saida = await sql.begin(async (tx) => {
    const bruto = await tx.unsafe(readFileSync(arquivo, "utf8")).simple();
    // Várias instruções dão uma lista de resultados; uma só dá o próprio resultado.
    const lista = bruto as unknown as Resultado[];
    const ultimo = lista.length > 0 && lista.every(Array.isArray) ? (lista.at(-1) ?? []) : bruto;
    // O driver não separa a contagem de cada instrução de um lote simples; a estatística da própria
    // transação soma o que foi inserido, atualizado e apagado em todas as tabelas.
    const [stats] = await tx<{ gravadas: number }[]>`
      select coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::int as gravadas from pg_stat_xact_user_tables`;
    return { gravadas: stats?.gravadas ?? 0, resultado: [...ultimo] };
  });
  console.log(`TONE_SQL ${JSON.stringify(saida)}`);
} catch (erro) {
  console.error(`✗ ${(erro as Error).message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
