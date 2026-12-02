// `release_command` do Fly (`node migrar.js`) e `pnpm --filter @tone/api migrar` em desenvolvimento.
// Na imagem, as migrations ficam ao lado do bundle (build.mjs); no repo, em supabase/migrations.
import { existsSync } from "node:fs";
import { join } from "node:path";
import { conectar } from "./banco.ts";
import { lerConfig } from "./config.ts";
import { aplicarMigrations } from "./migrations.ts";

const naImagem = join(import.meta.dirname, "migrations");
const pasta = existsSync(naImagem) ? naImagem : join(import.meta.dirname, "..", "..", "..", "supabase", "migrations");

const sql = conectar(lerConfig().urlBanco, { max: 1 });
try {
  const aplicadas = await aplicarMigrations(sql, pasta);
  console.log(aplicadas.length ? `migrations aplicadas: ${aplicadas.join(", ")}` : "migrations em dia");
} finally {
  await sql.end({ timeout: 5 });
}
