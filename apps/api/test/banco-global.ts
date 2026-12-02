// Banco dos testes da API: um banco descartável no Postgres de URL_BANCO_TESTES (padrão: o Supabase
// local de `pnpm db:start`), com compat-supabase.sql e as migrations aplicadas pelo mesmo código do
// release_command. Apagado no fim.
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { TestProject } from "vitest/node";
import { conectar } from "../src/banco.ts";
import { aplicarMigrations } from "../src/migrations.ts";

declare module "vitest" {
  export interface ProvidedContext {
    urlBanco: string;
  }
}

const raiz = join(import.meta.dirname, "..", "..", "..");
export const PASTA_MIGRATIONS = join(raiz, "supabase", "migrations");

export default async function preparar(projeto: TestProject) {
  const urlServidor = process.env.URL_BANCO_TESTES ?? "postgresql://postgres:postgres@127.0.0.1:54432/postgres";
  const nome = `tone_api_testes_${process.pid}`;
  const servidor = conectar(urlServidor, { max: 1 });
  try {
    await servidor.unsafe(`create database ${nome}`);
  } catch (e) {
    await servidor.end();
    throw new Error(`Postgres dos testes fora do ar (${(e as Error).message}). Rode \`pnpm db:start\`.`);
  }
  const url = new URL(urlServidor);
  url.pathname = `/${nome}`;
  const banco = conectar(url.toString(), { max: 1 });
  await banco.unsafe(await readFile(join(raiz, "supabase", "testes", "compat-supabase.sql"), "utf8"));
  await aplicarMigrations(banco, PASTA_MIGRATIONS);
  await banco.end();
  projeto.provide("urlBanco", url.toString());

  return async () => {
    await servidor.unsafe(`drop database if exists ${nome} with (force)`);
    await servidor.end();
  };
}
