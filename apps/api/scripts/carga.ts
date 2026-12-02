// Teste de carga leve de `POST /v1/lojas/{loja}/recomendacoes` (issue #15, RNF-02: p95 ≤ 300 ms).
// Cria uma Loja descartável (Linha de 40 Tons, outra Linha e uma Linha da Biblioteca de âncoras com 40
// Tons), sobe a API nesta máquina e dispara Recomendações por Âncora, Quiz e Perfil, com Sem tom no
// meio. No fim apaga o que criou e imprime p50/p95/p99.
//
//   pnpm --filter @tone/api carga                          # Supabase local (pnpm db:start)
//   DATABASE_URL=postgres://... pnpm --filter @tone/api carga -- --total 3000 --concorrencia 20
import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { serve } from "@hono/node-server";
import { criarApp } from "../src/app.ts";
import { conectar } from "../src/banco.ts";
import { repositorioLojas } from "../src/lojas/repositorio.ts";
import { dadosRuntime } from "../src/runtime/dados.ts";
import { LimiteDeRequisicoes } from "../src/seguranca/limite.ts";

const { values: args } = parseArgs({
  args: process.argv.slice(2).filter((a) => a !== "--"),
  options: {
    total: { type: "string", default: "2000" },
    concorrencia: { type: "string", default: "10" },
    aquecimento: { type: "string", default: "100" },
  },
});
const TOTAL = Number(args.total);
const CONCORRENCIA = Number(args.concorrencia);
const AQUECIMENTO = Number(args.aquecimento);

const url = process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54432/postgres";
const sql = conectar(url, { max: 10 });
const slug = `carga-${Date.now()}`;

async function semear() {
  const [loja] = await sql<{ id: string }[]>`
    insert into public.lojas (slug, nome, plataforma, status) values (${slug}, 'Carga', 'outra', 'ativa') returning id`;
  const [marca] = await sql<
    { id: string }[]
  >`insert into public.marcas (nome) values (${`Marca ${slug}`}) returning id`;
  const linhas = await sql<{ id: string; nome: string }[]>`
    insert into public.linhas (marca_id, nome, loja_id, ativa) values
      (${marca?.id ?? ""}, 'Principal', ${loja?.id ?? ""}, true),
      (${marca?.id ?? ""}, 'Escura', ${loja?.id ?? ""}, true),
      (${marca?.id ?? ""}, ${`Biblioteca ${slug}`}, null, true)
    returning id, nome`;
  const [principal, escura, biblioteca] = linhas;
  if (!loja || !principal || !escura || !biblioteca) throw new Error("semente falhou");
  const subtons = ["frio", "neutro", "quente", "oliva"];
  const tons = (linha: string, n: number, lDe: number, lAte: number) =>
    Array.from({ length: n }, (_, i) => ({
      linha_id: linha,
      codigo: `${100 + i}`,
      posicao: i,
      subtom: subtons[i % 4],
      lab_l: lDe + ((lAte - lDe) * i) / (n - 1),
      lab_a: 8 + (i % 5),
      lab_b: 18 + (i % 7),
      cor_origem: "swatch",
      cor_confianca: 0.6,
    }));
  const tonsPrincipal = await sql<{ id: string }[]>`
    insert into public.tons ${sql(tons(principal.id, 40, 85, 45))} returning id`;
  await sql`insert into public.tons ${sql(tons(escura.id, 12, 40, 20))}`;
  const ancoras = await sql<{ id: string }[]>`
    insert into public.tons ${sql(tons(biblioteca.id, 40, 88, 15))} returning id`;
  const [produto] = await sql<{ id: string }[]>`
    insert into public.produtos_loja (loja_id, externo_id, handle, linha_id)
    values (${loja.id}, 'p', 'principal', ${principal.id}) returning id`;
  await sql`insert into public.variantes_loja ${sql(
    tonsPrincipal.map((t, i) => ({
      loja_id: loja.id,
      externo_id: `v${i}`,
      produto_id: produto?.id ?? "",
      tom_id: t.id,
      em_estoque: i % 6 !== 0,
    })),
  )}`;
  return {
    lojaId: loja.id,
    linha: principal.id,
    ancoras: ancoras.map((a) => a.id),
    biblioteca: biblioteca.id,
    marca: marca?.id,
  };
}

async function limpar(s: { lojaId: string; biblioteca: string; marca?: string }) {
  await sql`delete from public.lojas where id = ${s.lojaId}`;
  await sql`delete from public.linhas where id = ${s.biblioteca}`;
  await sql`delete from public.marcas where id = ${s.marca ?? ""}`;
}

const percentil = (ordenados: number[], p: number) =>
  ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)] ?? Number.NaN;

const semente = await semear();
const app = criarApp({
  log: { info: () => {}, erro: (msg, c) => console.error(msg, c) },
  versao: "carga",
  bancoResponde: async () => true,
  dados: dadosRuntime(sql),
  lojas: repositorioLojas(sql),
  limite: { porIp: new LimiteDeRequisicoes(1e9, 60_000), porLoja: new LimiteDeRequisicoes(1e9, 60_000) },
  origensTone: [],
  loader: { codigo: "" },
});
const servidor = serve({ fetch: app.fetch, port: 0, hostname: "127.0.0.1" });
await new Promise((resolve) => servidor.once("listening", resolve));
const endereco = servidor.address();
const porta = typeof endereco === "object" && endereco ? endereco.port : 0;
const rota = `http://127.0.0.1:${porta}/v1/lojas/${slug}/recomendacoes`;

// 500 Visitantes: repetições exercitam a cobrança por dia e o Perfil salvo.
const visitantes = Array.from({ length: 500 }, () => randomUUID());
const respostas = { sol: "bronzeia", joias: "douradas", basesFicam: "alaranjadas" };
function corpo(n: number) {
  const visitante = visitantes[n % visitantes.length];
  const sorte = n % 10;
  // 60% Âncora (inclusive as escuras demais, que dão Sem tom e procuram outra Linha), 25% Quiz, 15% Perfil.
  const entrada =
    sorte < 6
      ? { tipo: "ancora", tom: semente.ancoras[(n * 7) % semente.ancoras.length] }
      : sorte < 8 || n < visitantes.length
        ? { tipo: "quiz", respostas }
        : { tipo: "perfil" };
  return JSON.stringify({ visitante, linha: semente.linha, consentimento: n % 4 !== 0, entrada });
}

const tempos: number[] = [];
const status = new Map<number, number>();
let proximo = 0;
async function trabalhador(limite: number, medir: boolean) {
  while (proximo < limite) {
    const n = proximo++;
    const inicio = performance.now();
    const r = await fetch(rota, { method: "POST", body: corpo(n), headers: { "Content-Type": "application/json" } });
    await r.arrayBuffer();
    if (!medir) continue;
    tempos.push(performance.now() - inicio);
    status.set(r.status, (status.get(r.status) ?? 0) + 1);
  }
}

try {
  await Promise.all(Array.from({ length: CONCORRENCIA }, () => trabalhador(AQUECIMENTO, false)));
  proximo = 0;
  const inicio = performance.now();
  await Promise.all(Array.from({ length: CONCORRENCIA }, () => trabalhador(TOTAL, true)));
  const segundos = (performance.now() - inicio) / 1000;
  tempos.sort((a, b) => a - b);
  const ms = (x: number) => `${x.toFixed(1)} ms`;
  console.log(
    `POST recomendacoes: ${tempos.length} requisições, concorrência ${CONCORRENCIA}, ${segundos.toFixed(1)} s`,
  );
  console.log(
    `  vazão ${(tempos.length / segundos).toFixed(0)} req/s; status ${JSON.stringify(Object.fromEntries(status))}`,
  );
  console.log(
    `  p50 ${ms(percentil(tempos, 50))} · p95 ${ms(percentil(tempos, 95))} · p99 ${ms(percentil(tempos, 99))} · máx ${ms(tempos.at(-1) ?? 0)}`,
  );
  const p95 = percentil(tempos, 95);
  process.exitCode = p95 <= 300 && !status.has(500) ? 0 : 1;
} finally {
  servidor.close();
  await limpar(semente);
  await sql.end();
}
