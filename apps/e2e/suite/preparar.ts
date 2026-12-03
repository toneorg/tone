// globalSetup: sobe a pilha de verdade antes dos testes e derruba no fim.
//  1. banco descartável no Postgres de `URL_BANCO_TESTES`, com compat-supabase.sql e as migrations
//     aplicadas pelo bundle do release_command (`node apps/api/dist/migrar.js`);
//  2. a Loja da suíte e o catálogo (suite/semente.ts);
//  3. a API buildada (`node apps/api/dist/main.js`, em produção: exige o loader e o Widget no build),
//     com a URL pública da API e do Widget em `API_URL` e o log em `logs/api.log`.
import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { createWriteStream, existsSync, mkdirSync, type WriteStream } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { API_LOCAL, API_URL, conectar, PORTA_API, URL_SERVIDOR_BANCO, VAR_URL_BANCO } from "./ambiente.ts";
import { semear } from "./semente.ts";

const raiz = join(import.meta.dirname, "..", "..", "..");
const dist = join(raiz, "apps", "api", "dist");
const logs = join(import.meta.dirname, "..", "logs");

async function criarBanco(): Promise<{ nome: string; url: string }> {
  const nome = `tone_e2e_${process.pid}`;
  const servidor = conectar(URL_SERVIDOR_BANCO);
  try {
    await servidor.unsafe(`create database ${nome}`);
  } catch (e) {
    const fora = ["ECONNREFUSED", "ENOTFOUND"].includes((e as { code?: string }).code ?? "");
    if (!fora) throw e;
    throw new Error("Postgres fora do ar. Rode `pnpm db:start` ou defina URL_BANCO_TESTES.", { cause: e });
  } finally {
    await servidor.end();
  }
  const url = new URL(URL_SERVIDOR_BANCO);
  url.pathname = `/${nome}`;
  return { nome, url: url.toString() };
}

async function apagarBanco(nome: string): Promise<void> {
  const servidor = conectar(URL_SERVIDOR_BANCO);
  await servidor.unsafe(`drop database if exists ${nome} with (force)`);
  await servidor.end();
}

async function prepararBanco(url: string): Promise<void> {
  const sql = conectar(url);
  try {
    await sql.unsafe(await readFile(join(raiz, "supabase", "testes", "compat-supabase.sql"), "utf8"));
    const migrar = spawnSync(process.execPath, [join(dist, "migrar.js")], {
      env: { ...process.env, DATABASE_URL: url },
      encoding: "utf8",
    });
    if (migrar.status !== 0) throw new Error(`migrations falharam:\n${migrar.stderr}`);
    await semear(sql);
  } finally {
    await sql.end();
  }
}

/** Outra API (uma execução morta, um `dev`) na mesma porta faria a suíte rodar contra outro banco. */
async function portaLivre(): Promise<void> {
  const ocupada = await fetch(`${API_LOCAL}/health`).then(
    () => true,
    () => false,
  );
  if (ocupada) throw new Error(`a porta ${PORTA_API} já responde: pare o que está nela ou defina E2E_PORTA_API`);
}

async function esperarApi(api: ChildProcess): Promise<void> {
  for (let i = 0; i < 60; i++) {
    if (api.exitCode !== null) break;
    try {
      const r = await fetch(`${API_LOCAL}/health`);
      if (r.ok) return;
    } catch {
      // ainda subindo
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`a API não respondeu /health (veja ${join(logs, "api.log")})`);
}

function subirApi(urlBanco: string, log: WriteStream): ChildProcess {
  const api = spawn(process.execPath, [join(dist, "main.js")], {
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(PORTA_API),
      DATABASE_URL: urlBanco,
      URL_API: API_URL,
      URL_WIDGET: `${API_URL}/w/`,
      // O Widget chama a API de outra origem (a da própria API, em produção outra CDN).
      ORIGENS_TONE: API_URL,
      // Todos os testes saem do mesmo IP ("sem-ip", sem o proxy do Fly).
      LIMITE_POR_MINUTO: "100000",
      SENTRY_DSN: "",
      SENTRY_DSN_NAVEGADOR: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  api.stdout?.pipe(log);
  api.stderr?.pipe(log);
  return api;
}

export default async function preparar() {
  if (!existsSync(join(dist, "main.js")) || !existsSync(join(dist, "widget", "index.html"))) {
    throw new Error("API sem build: pnpm --filter @tone/api build (ou pnpm --filter @tone/e2e e2e)");
  }
  await portaLivre();
  const banco = await criarBanco();
  mkdirSync(logs, { recursive: true });
  const log = createWriteStream(join(logs, "api.log"));
  let api: ChildProcess | undefined;
  const derrubar = async () => {
    if (api) await pararApi(api);
    log.end();
    await apagarBanco(banco.nome);
  };
  try {
    await prepararBanco(banco.url);
    api = subirApi(banco.url, log);
    await esperarApi(api);
  } catch (e) {
    await derrubar();
    throw e;
  }
  process.env[VAR_URL_BANCO] = banco.url;
  return derrubar;
}

/** SIGTERM (a API fecha em até ~15 s); se não sair em 20 s, SIGKILL. */
async function pararApi(api: ChildProcess): Promise<void> {
  if (api.exitCode !== null || api.signalCode !== null) return;
  const saiu = new Promise((resolve) => api.once("exit", resolve));
  api.kill("SIGTERM");
  const prazo = setTimeout(() => api.kill("SIGKILL"), 20_000);
  await saiu;
  clearTimeout(prazo);
}
