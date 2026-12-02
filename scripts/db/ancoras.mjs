#!/usr/bin/env node
// Carrega a Biblioteca de âncoras (supabase/semente/ancoras.sql, gerado por `pnpm ancoras:sql`) no
// banco, numa transação. Pode rodar de novo: atualiza os Tons que já estão lá.
//
//   pnpm db:ancoras                                # Supabase local (pnpm db:start / db:reset), porta 54432
//   DATABASE_URL=postgres://... pnpm db:ancoras    # outro Postgres com as migrations aplicadas
//
// Fica fora do `db reset` de propósito: os testes de isolamento contam as Linhas do banco.
// Precisa do `psql` no PATH.
import { spawnSync } from "node:child_process";
import { join } from "node:path";

const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54432/postgres";
const arquivo = join(import.meta.dirname, "..", "..", "supabase", "semente", "ancoras.sql");

const carga = spawnSync("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-f", arquivo], {
  encoding: "utf8",
});
if (carga.error) {
  console.error(`psql não encontrado ou falhou ao iniciar: ${carga.error.message}`);
  process.exit(1);
}
if (carga.status !== 0) {
  console.error(`✗ carregar ${arquivo}:\n${carga.stderr.trim()}`);
  process.exit(1);
}
const contagem = spawnSync(
  "psql",
  [
    url,
    "-X",
    "-tAc",
    "select count(distinct l.id) || ' Linhas, ' || count(t.id) || ' Tons' from public.linhas l join public.tons t on t.linha_id = l.id where l.loja_id is null",
  ],
  { encoding: "utf8" },
);
if (contagem.status !== 0) {
  console.error(`✗ contar a Biblioteca de âncoras:\n${contagem.stderr.trim()}`);
  process.exit(1);
}
console.log(`✓ Biblioteca de âncoras: ${contagem.stdout.trim()}`);
