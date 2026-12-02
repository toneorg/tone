// Aplica as migrations de supabase/migrations no banco. Roda no `release_command` do Fly, antes de
// a versão nova receber tráfego. Registra o que aplicou em `supabase_migrations.schema_migrations`,
// a mesma tabela do Supabase CLI, para `supabase migration list` e `db push` enxergarem o mesmo estado.
// Adaptado de toneorg/extension@3169641:apps/server/src/db/migrate.ts (um arquivo por transação,
// serializado por advisory lock entre deploys).
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Sql } from "./banco.ts";

const NOME = /^(\d{14})_(.+)\.sql$/;
/** Chave do advisory lock das migrations (qualquer número fixo, só precisa ser o mesmo em todo deploy). */
const TRAVA = 746_663_708;

export type Migration = { versao: string; nome: string; arquivo: string };

export async function listarMigrations(pasta: string): Promise<Migration[]> {
  const arquivos = (await readdir(pasta)).filter((f) => NOME.test(f)).sort();
  return arquivos.map((arquivo) => {
    const [, versao = "", nome = ""] = NOME.exec(arquivo) ?? [];
    return { versao, nome, arquivo: join(pasta, arquivo) };
  });
}

/** Aplica as migrations ainda não registradas, em ordem. Devolve as versões aplicadas agora. */
export async function aplicarMigrations(sql: Sql, pasta: string): Promise<string[]> {
  await sql.unsafe(`
    create schema if not exists supabase_migrations;
    create table if not exists supabase_migrations.schema_migrations (version text primary key);
    alter table supabase_migrations.schema_migrations add column if not exists statements text[];
    alter table supabase_migrations.schema_migrations add column if not exists name text;
  `);
  const aplicadas: string[] = [];
  for (const m of await listarMigrations(pasta)) {
    const conteudo = await readFile(m.arquivo, "utf8");
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(${TRAVA})`;
      const [ja] = await tx`select 1 from supabase_migrations.schema_migrations where version = ${m.versao}`;
      if (ja) return;
      await tx.unsafe(conteudo);
      await tx`insert into supabase_migrations.schema_migrations (version, name) values (${m.versao}, ${m.nome})`;
      aplicadas.push(m.versao);
    });
  }
  return aplicadas;
}
