#!/usr/bin/env node
// Testes do banco: roda as asserções SQL de supabase/testes/NN_*.sql (cada arquivo numa transação
// que termina em rollback).
//
//   pnpm db:test                                  # Supabase local (pnpm db:start), porta 54432
//   DATABASE_URL=postgres://... pnpm db:test      # qualquer Postgres 15+ (o CI usa um container)
//
// No Supabase local, as migrations vêm do `supabase start`/`db reset` e o script só confere se estão
// em dia. Num Postgres puro, cria um banco descartável, aplica supabase/testes/compat-supabase.sql
// (papéis e `auth.uid()`) e todas as migrations, roda os testes e apaga o banco.
// Precisa do `psql` no PATH.
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import { join } from "node:path";

const raiz = join(import.meta.dirname, "..", "..");
const pastaMigrations = join(raiz, "supabase", "migrations");
const pastaTestes = join(raiz, "supabase", "testes");
const urlInformada = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54432/postgres";

function psql(url, args) {
  const r = spawnSync("psql", [url, "-X", "-q", "-v", "ON_ERROR_STOP=1", ...args], { encoding: "utf8" });
  if (r.error) throw new Error(`psql não encontrado ou falhou ao iniciar: ${r.error.message}`);
  return { ok: r.status === 0, saida: r.stdout.trim(), erro: r.stderr.trim() };
}

function consulta(url, sql) {
  const r = psql(url, ["-tAc", sql]);
  if (!r.ok) throw new Error(r.erro);
  return r.saida;
}

function aplicar(url, arquivo) {
  const r = psql(url, ["--single-transaction", "-f", arquivo]);
  if (!r.ok) throw new Error(`falhou ao aplicar ${arquivo}:\n${r.erro}`);
}

const migrations = readdirSync(pastaMigrations)
  .filter((f) => /^\d{14}_.+\.sql$/.test(f))
  .sort();

function conferirSupabase(url) {
  const aplicadas = consulta(
    url,
    "select coalesce(string_agg(version, ',' order by version), '') from supabase_migrations.schema_migrations",
  );
  const esperadas = migrations.map((m) => m.slice(0, 14)).join(",");
  if (aplicadas !== esperadas) {
    throw new Error("as migrations do banco local não batem com supabase/migrations: rode `pnpm db:reset`");
  }
}

function criarBancoDescartavel() {
  const nome = `tone_testes_${process.pid}`;
  consulta(urlInformada, `create database ${nome}`);
  const url = new URL(urlInformada);
  url.pathname = `/${nome}`;
  return { nome, url: url.toString() };
}

function rodarTestes(url) {
  const testes = readdirSync(pastaTestes)
    .filter((f) => /^\d{2}_.+\.sql$/.test(f))
    .sort();
  let falhas = 0;
  for (const t of testes) {
    const r = psql(url, ["-f", join(pastaTestes, t)]);
    if (r.ok) {
      console.log(`✓ ${t}`);
    } else {
      falhas++;
      console.error(`✗ ${t}\n${r.erro}`);
    }
  }
  console.log(`${testes.length - falhas}/${testes.length} arquivos de teste passaram`);
  return falhas;
}

let falhas = 1;
let descartavel = null;
try {
  if (consulta(urlInformada, "select to_regnamespace('supabase_migrations') is not null") === "t") {
    conferirSupabase(urlInformada);
    falhas = rodarTestes(urlInformada);
  } else {
    descartavel = criarBancoDescartavel();
    console.log(`Postgres sem Supabase: banco descartável ${descartavel.nome}`);
    aplicar(descartavel.url, join(pastaTestes, "compat-supabase.sql"));
    for (const m of migrations) aplicar(descartavel.url, join(pastaMigrations, m));
    console.log(`${migrations.length} migrations aplicadas`);
    falhas = rodarTestes(descartavel.url);
  }
} catch (e) {
  console.error(`✗ preparar o banco: ${e.message}`);
} finally {
  if (descartavel) consulta(urlInformada, `drop database if exists ${descartavel.nome} with (force)`);
}
process.exit(falhas ? 1 : 0);
