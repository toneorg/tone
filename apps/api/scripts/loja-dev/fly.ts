// SQL no banco de produção por dentro da máquina do Fly: empacota `remoto.ts`, sobe com o SQL por
// `flyctl ssh sftp put`, roda com `node` e apaga os dois. O `DATABASE_URL` fica só na máquina.
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

export type ResultadoSql = {
  /** Linhas inseridas, atualizadas ou apagadas pela transação. */
  gravadas: number;
  resultado: Record<string, unknown>[];
};

export const APP = process.env.FLY_APP ?? "tone-api";
const FLYCTL = process.env.FLYCTL ?? join(homedir(), ".fly", "bin", "flyctl");
const PREFIXO = "TONE_SQL ";

function flyctl(args: string[]): string {
  const r = spawnSync(FLYCTL, [...args, "-a", APP], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.error) throw new Error(`flyctl não rodou (${FLYCTL}): ${r.error.message}`);
  if (r.status !== 0) throw new Error(`flyctl ${args.slice(0, 2).join(" ")} falhou:\n${r.stderr || r.stdout}`);
  return r.stdout;
}

/** Lê a linha `TONE_SQL {...}` que o `remoto.ts` imprime no meio da saída do `flyctl ssh console`. */
export function lerSaidaRemota(saida: string): ResultadoSql {
  const linha = saida.split(/\r?\n/).find((l) => l.startsWith(PREFIXO));
  if (!linha) throw new Error(`a máquina não devolveu o resultado do SQL:\n${saida}`);
  return JSON.parse(linha.slice(PREFIXO.length)) as ResultadoSql;
}

/** Executa `texto` numa transação no banco do app Fly e devolve o que cada instrução fez. */
export async function executarNoFly(texto: string): Promise<ResultadoSql> {
  const local = mkdtempSync(join(tmpdir(), "tone-loja-dev-"));
  const id = randomUUID();
  const remoto = { js: `/tmp/tone-${id}.mjs`, sql: `/tmp/tone-${id}.sql` };
  try {
    await build({
      entryPoints: [join(import.meta.dirname, "remoto.ts")],
      outfile: join(local, "remoto.mjs"),
      bundle: true,
      platform: "node",
      format: "esm",
      target: "node24",
      logLevel: "warning",
    });
    writeFileSync(join(local, "dados.sql"), texto);
    flyctl(["ssh", "sftp", "put", join(local, "remoto.mjs"), remoto.js]);
    flyctl(["ssh", "sftp", "put", join(local, "dados.sql"), remoto.sql]);
    try {
      return lerSaidaRemota(flyctl(["ssh", "console", "-C", `node ${remoto.js} ${remoto.sql}`]));
    } finally {
      flyctl(["ssh", "console", "-C", `rm -f ${remoto.js} ${remoto.sql}`]);
    }
  } finally {
    rmSync(local, { recursive: true, force: true });
  }
}
