// pnpm ancoras:coletar [--so <slug>,<slug>] [--pasta data/ancoras]
// Coleta as Linhas de fontes.ts com o importador e a extração de cor do pacote, pelo fetch educado
// (um pedido por vez por host, robots.txt respeitado), e grava um JSON por Linha mais o índice.
// Tons que já estão na semente com coleta manual continuam lá quando a coleta automática não os traz.
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { chavePorTexto, type LeitorDeCodigo } from "../codigo.ts";
import { prepararLinha } from "../curadoria.ts";
import { type Buscar, fetchEducado } from "../http/educado.ts";
import { importar } from "../importar.ts";
import { semAcento } from "../texto.ts";
import type { LinhaPublicada, TomPublicado } from "../tipos.ts";
import { type FonteDaLinha, LINHAS_PARA_COLETAR, type LinhaParaColetar } from "./fontes.ts";
import { escreverIndice, json, lerLinha, PASTA_PADRAO } from "./pasta.ts";
import { type FonteDaSemente, type LinhaDaSemente, linhaDaSemente, reordenar, type TomSemCor } from "./semente.ts";

type Chave = (codigo: string) => string;

/** Junta as Linhas de várias fontes numa só, pelo código do Tom; o primeiro que aparece manda. */
export function juntarLinhas(linhas: LinhaPublicada[], chave: Chave = chavePorTexto): LinhaPublicada {
  const [primeira, ...resto] = linhas;
  if (!primeira) throw new Error("nenhuma Linha para juntar");
  const porCodigo = new Map<string, TomPublicado>();
  for (const linha of [primeira, ...resto]) {
    for (const tom of linha.tons) {
      const k = chave(tom.codigo);
      const existente = porCodigo.get(k);
      if (!existente) {
        porCodigo.set(k, { ...tom, imagens: [...tom.imagens], variantes: [...tom.variantes] });
        continue;
      }
      existente.ean ??= tom.ean;
      existente.hexPublicado ??= tom.hexPublicado;
      for (const i of tom.imagens) if (!existente.imagens.some((j) => j.url === i.url)) existente.imagens.push(i);
      existente.variantes.push(...tom.variantes);
    }
  }
  return {
    ...primeira,
    produtoExternoIds: [...new Set(linhas.flatMap((l) => l.produtoExternoIds))],
    tons: [...porCodigo.values()],
  };
}

/** Profundidade pela ordem em que a loja lista os Tons, sem Subtom. */
const leitorPelaOrdem = (tons: TomPublicado[]): LeitorDeCodigo => {
  const ordem = tons.map((t) => t.codigo);
  return (codigo) => {
    const i = ordem.indexOf(codigo);
    return { chave: i >= 0 ? i : null, subtom: null };
  };
};

/** Pelo número da marca, quando o alvo informa; um nome fora da lista fica sem Profundidade. */
const leitorPeloNumero =
  (numeros: Readonly<Record<string, number>>): LeitorDeCodigo =>
  (codigo) => {
    const achado = Object.entries(numeros).find(([nome]) => semAcento(nome) === semAcento(codigo));
    return { chave: achado ? achado[1] : null, subtom: null };
  };

function leitorDoAlvo(alvo: LinhaParaColetar, tons: TomPublicado[]): LeitorDeCodigo | undefined {
  if (alvo.numeroDaMarca) return leitorPeloNumero(alvo.numeroDaMarca);
  if (alvo.profundidadePelaOrdemDaMarca) return leitorPelaOrdem(tons);
  return undefined;
}

/**
 * Os Tons coletados à mão na versão anterior que a coleta nova não trouxe (pela mesma chave que juntou
 * as fontes), de volta na Linha, com as fontes manuais que eles citam.
 */
export function manterManuais(
  nova: LinhaDaSemente,
  anterior: LinhaDaSemente | null,
  chave: Chave = chavePorTexto,
): LinhaDaSemente {
  const codigos = new Set(nova.tons.map((t) => chave(t.codigo)));
  const manuais = (anterior?.tons ?? []).filter((t) => t.fonte.coleta === "manual" && !codigos.has(chave(t.codigo)));
  if (manuais.length === 0) return nova;
  const lojas = new Set(manuais.map((t) => t.fonte.loja));
  const fontesManuais = (anterior?.fontes ?? []).filter((f) => f.coleta === "manual" && lojas.has(f.loja));
  return reordenar({ ...nova, fontes: [...nova.fontes, ...fontesManuais], tons: [...nova.tons, ...manuais] });
}

async function coletarLinha(
  alvo: LinhaParaColetar,
  buscar: Buscar,
): Promise<{ linha: LinhaDaSemente; semCor: TomSemCor[]; avisos: string[] }> {
  const coletadoEm = new Date().toISOString();
  const lidas: LinhaPublicada[] = [];
  const avisos: string[] = [];
  const lidasDe: FonteDaLinha[] = [];
  // Uma fonte que recusa (429, robots.txt) não derruba a Linha se outra trouxer os Tons: o aviso diz
  // qual faltou, e só as fontes lidas entram na semente.
  for (const fonte of alvo.fontes) {
    try {
      const importacao = await importar({ ...fonte, buscar });
      avisos.push(...importacao.avisos);
      if (importacao.linhas.length !== 1) throw new Error(`deu ${importacao.linhas.length} Linhas, esperada 1`);
      lidas.push(...importacao.linhas);
      lidasDe.push(fonte);
    } catch (erro) {
      avisos.push(`${fonte.url} falhou: ${(erro as Error).message}`);
    }
  }
  if (lidas.length === 0) throw new Error(`nenhuma fonte respondeu (${avisos.join("; ")})`);
  const todas = juntarLinhas(lidas, alvo.chave);
  const so = alvo.soCodigos ? new RegExp(alvo.soCodigos, "i") : null;
  const juntas = { ...todas, tons: todas.tons.filter((t) => !so || so.test(t.codigo)) };
  // A marca de fontes.ts escolhe o leitor de código (a loja às vezes escreve diferente).
  const preparada = await prepararLinha(
    { ...juntas, marca: alvo.marca },
    { cor: { buscar }, leitor: leitorDoAlvo(alvo, juntas.tons) },
  );
  const fontes: FonteDaSemente[] = lidasDe.map((f) => ({
    loja: f.loja,
    url: f.url,
    plataforma: juntas.plataforma,
    coleta: "automatica",
    coletadoEm,
  }));
  const lojaDoTom = (url: string) =>
    lidasDe.find((f) => new URL(f.url).origin === new URL(url).origin)?.loja ?? new URL(url).host;
  const { linha, semCor } = linhaDaSemente(
    { slug: alvo.slug, marca: alvo.marca, nome: alvo.nome, notas: alvo.notas ?? [], fontes },
    preparada,
    lojaDoTom,
    coletadoEm,
  );
  return { linha, semCor, avisos };
}

async function principal(): Promise<void> {
  const { values } = parseArgs({
    args: process.argv.slice(2).filter((a) => a !== "--"),
    options: { so: { type: "string" }, pasta: { type: "string" } },
  });
  const pasta = values.pasta ? resolve(values.pasta) : PASTA_PADRAO;
  const so = values.so ? new Set(values.so.split(",")) : null;
  const alvos = LINHAS_PARA_COLETAR.filter((l) => !so || so.has(l.slug));
  if (so && alvos.length !== so.size) throw new Error(`--so: slug desconhecido em ${values.so}`);
  const buscar = fetchEducado();
  for (const alvo of alvos) {
    try {
      const arquivo = join(pasta, `${alvo.slug}.json`);
      const { linha, semCor, avisos } = await coletarLinha(alvo, buscar);
      const final = manterManuais(linha, lerLinha(arquivo), alvo.chave);
      writeFileSync(arquivo, json(final));
      const suspeitos = final.tons.filter((t) => t.suspeitas.length > 0).map((t) => t.codigo);
      console.error(
        `${alvo.slug}: ${final.tons.length} Tons` +
          (suspeitos.length ? `, suspeitos ${suspeitos.join(" ")}` : "") +
          (semCor.length ? `, sem cor ${semCor.map((t) => `${t.codigo} (${t.url})`).join(" ")}` : "") +
          avisos.map((a) => `\n  aviso: ${a}`).join(""),
      );
    } catch (erro) {
      console.error(`${alvo.slug}: falhou: ${(erro as Error).message}`);
      process.exitCode = 1;
    }
  }
  escreverIndice(pasta);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro: unknown) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  });
}
