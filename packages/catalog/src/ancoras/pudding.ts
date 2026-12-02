// pnpm ancoras:conferir — confere a semente com o The Pudding (`foundation-names/allShades.csv`,
// swatches da Ulta e da Sephora dos EUA, jan/2021) onde a mesma Linha existe, e grava o relatório em
// data/ancoras/conferencia/pudding.md. As duas cores saem de imagem (nenhuma é medida): a diferença
// mostra o quanto a foto e a loja pesam, não qual está certa (ADR 0004).
// O `makeup-shades/shades.csv` (2018) não tem nome nem código de Tom: não dá para parear Tom a Tom.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deltaE2000, hexParaLab, type Lab } from "@tone/engine";
import { LINHAS_PARA_COLETAR } from "./fontes.ts";
import { lerSemente, PASTA_PADRAO } from "./pasta.ts";
import { arredondar, HEX, type LinhaDaSemente } from "./semente.ts";

/** Commit fixo do repositório de dados do The Pudding: o relatório não muda se o CSV mudar. */
export const COMMIT_PUDDING = "381c59b1f076e68d29c79542e5b3658713f63828";
export const URL_PUDDING = `https://raw.githubusercontent.com/the-pudding/data/${COMMIT_PUDDING}/foundation-names/allShades.csv`;

export interface TomDoPudding {
  marca: string;
  produto: string;
  nome: string;
  codigo: string;
  hex: string;
}

/** Uma Linha da semente e o produto do Pudding que é a mesma base, com a chave que pareia os Tons. */
export interface Par {
  slug: string;
  marca: string;
  produto: string;
  /** Chave do Tom do lado do Pudding e do lado da semente; Tons com a mesma chave são o mesmo. */
  chavePudding: (t: TomDoPudding) => string;
  chaveSemente: (codigo: string) => string;
}

const normal = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase().replace(/\s+/g, " ").trim();
const primeiraPalavra = (s: string) => normal(s).split(" ")[0] ?? "";
const numero = (s: string) => /\d+/.exec(s)?.[0]?.replace(/^0+(?=\d)/, "") ?? "";

export const PARES: Par[] = [
  {
    slug: "mac-studio-fix-fluid",
    marca: "MAC",
    produto: "Studio Fix Fluid SPF 15 Foundation",
    chavePudding: (t) => normal(t.codigo),
    chaveSemente: normal,
  },
  {
    slug: "maybelline-fit-me-matte",
    marca: "Maybelline",
    produto: "Fit Me Matte + Poreless Liquid Foundation",
    chavePudding: (t) => normal(t.codigo),
    chaveSemente: normal,
  },
  {
    // Correspondência exploratória pelos nomes; a formulação/versão entre mercados não está confirmada.
    slug: "maybelline-superstay-active-wear",
    marca: "Maybelline",
    produto: "Super Stay Full Coverage Foundation",
    chavePudding: (t) => normal(t.nome),
    chaveSemente: normal,
  },
  {
    slug: "revlon-colorstay-mista-oleosa",
    marca: "Revlon",
    produto: "ColorStay Makeup For Combo/Oily Skin",
    chavePudding: (t) => normal(t.codigo),
    chaveSemente: normal,
  },
  {
    slug: "estee-lauder-double-wear",
    marca: "Estée Lauder",
    produto: "Double Wear Stay-in-Place Makeup",
    chavePudding: (t) => normal(t.codigo),
    chaveSemente: primeiraPalavra,
  },
  {
    // Na Ulta o código vem sem a letra ("220", e "Buff C" no nome); na Época, "220C".
    // Mesmo número com outra letra não é o mesmo Tom entre os mercados.
    slug: "lancome-teint-idole-ultra-wear",
    marca: "Lancôme",
    produto: "Teint Idole Ultra Wear 24H Long Wear Foundation",
    chavePudding: (t) => {
      const letra = /\b([CNW])$/.exec(normal(t.nome))?.[1];
      return letra ? `${numero(t.codigo)}${letra}` : "";
    },
    chaveSemente: (codigo) => normal(codigo).replace(/\s+/g, ""),
  },
  {
    slug: "too-faced-born-this-way",
    marca: "Too Faced",
    produto: "Born This Way Foundation",
    chavePudding: (t) => normal(t.nome),
    chaveSemente: normal,
  },
];

/** Lê o CSV (vírgula, aspas duplas com aspas dobradas dentro). */
export function lerCsv(texto: string): Record<string, string>[] {
  const linhas: string[][] = [];
  let campo = "";
  let linha: string[] = [];
  let aspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"' && texto[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") {
      linha.push(campo);
      campo = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo);
      linhas.push(linha);
      linha = [];
      campo = "";
    } else campo += c;
  }
  if (campo || linha.length) linhas.push([...linha, campo]);
  const [cabecalho = [], ...corpo] = linhas;
  return corpo
    .filter((l) => l.length === cabecalho.length)
    .map((l) => Object.fromEntries(cabecalho.map((nome, i) => [nome, l[i] ?? ""])));
}

export function tonsDoPudding(csv: string): TomDoPudding[] {
  return lerCsv(csv).flatMap((r) => {
    const hex = (r.hex ?? "").toLowerCase();
    if (!HEX.test(hex)) return [];
    const nome = r.name === "NA" ? "" : (r.name ?? "");
    const codigo = r.specific === "NA" ? "" : (r.specific ?? "");
    return [{ marca: r.brand ?? "", produto: r.product ?? "", nome, codigo, hex }];
  });
}

export interface TomConferido {
  codigo: string;
  hexSemente: string;
  hexPudding: string;
  deltaE: number;
  /** L* da semente menos L* do Pudding: positivo = a semente mais clara. */
  deltaL: number;
}

export interface Conferencia {
  par: Par;
  tonsNaSemente: number;
  tonsNoPudding: number;
  pareados: TomConferido[];
  /** Códigos da semente sem par no Pudding. */
  semPar: string[];
}

export function conferir(linha: LinhaDaSemente, par: Par, pudding: TomDoPudding[]): Conferencia {
  const doProduto = pudding.filter((t) => t.marca === par.marca && t.produto === par.produto);
  const porChave = new Map<string, TomDoPudding>();
  for (const t of doProduto) {
    const chave = par.chavePudding(t);
    if (chave && !porChave.has(chave)) porChave.set(chave, t);
  }
  const pareados: TomConferido[] = [];
  const semPar: string[] = [];
  for (const tom of linha.tons) {
    const outro = porChave.get(par.chaveSemente(tom.codigo));
    if (!outro) {
      semPar.push(tom.codigo);
      continue;
    }
    const daSemente: Lab = tom.cor.lab;
    const doPudding = hexParaLab(outro.hex);
    pareados.push({
      codigo: tom.codigo,
      hexSemente: tom.cor.hex,
      hexPudding: outro.hex,
      deltaE: arredondar(deltaE2000(daSemente, doPudding), 1),
      deltaL: arredondar(daSemente.l - doPudding.l, 1),
    });
  }
  return { par, tonsNaSemente: linha.tons.length, tonsNoPudding: doProduto.length, pareados, semPar };
}

const mediana = (v: number[]) => {
  const o = [...v].sort((x, y) => x - y);
  const m = o.length >> 1;
  return o.length === 0 ? Number.NaN : o.length % 2 ? (o[m] ?? 0) : ((o[m - 1] ?? 0) + (o[m] ?? 0)) / 2;
};
const fmt = (v: number) => (Number.isNaN(v) ? "—" : v.toFixed(1).replace(".", ","));

/** Resumo de uma Linha: pareados, mediana e máximo de ΔE2000, mediana de ΔL*. */
export function resumoDaConferencia(c: Conferencia) {
  const de = c.pareados.map((p) => p.deltaE);
  return {
    pareados: c.pareados.length,
    medianaDeltaE: mediana(de),
    maximoDeltaE: de.length ? Math.max(...de) : Number.NaN,
    medianaDeltaL: mediana(c.pareados.map((p) => p.deltaL)),
    acimaDe6: de.filter((d) => d > 6).length,
  };
}

export function relatorio(conferencias: Conferencia[]): string {
  const tabela = conferencias.map((c) => {
    const r = resumoDaConferencia(c);
    return `| ${c.par.slug} | ${c.par.produto} | ${c.tonsNaSemente} | ${c.tonsNoPudding} | ${r.pareados} | ${fmt(r.medianaDeltaE)} | ${fmt(r.maximoDeltaE)} | ${fmt(r.medianaDeltaL)} | ${r.acimaDe6} |`;
  });
  const detalhes = conferencias.map((c) => {
    const linhas = [...c.pareados]
      .sort((x, y) => y.deltaE - x.deltaE)
      .map((p) => `| ${p.codigo} | ${p.hexSemente} | ${p.hexPudding} | ${fmt(p.deltaE)} | ${fmt(p.deltaL)} |`);
    const sem = c.semPar.length ? `\nSem par no Pudding: ${c.semPar.join(", ")}.\n` : "";
    return `### ${c.par.slug}\n\n| Tom | Semente | Pudding | ΔE2000 | ΔL* |\n|---|---|---|---|---|\n${linhas.join("\n")}\n${sem}`;
  });
  return `# Conferência da Biblioteca de âncoras com o The Pudding

Gerado por \`pnpm ancoras:conferir\` (não edite à mão). Pudding: \`foundation-names/allShades.csv\`
no commit \`${COMMIT_PUDDING.slice(0, 7)}\` (swatches da Ulta e da Sephora dos EUA, jan/2021).
As duas cores são tiradas de imagem; nenhuma é medição. ΔL* positivo = a semente mais clara.
O ΔE de 3–6 da ADR 0004 é uma hipótese inicial, não uma margem validada por estes dados.
Os pareamentos são correspondências de código/nome, não equivalências físicas verificadas entre
mercados ou reformulações. Divergências altas pedem Curadoria de cor e limitam a confiança.

| Linha | Produto no Pudding | Tons na semente | Tons no Pudding | Pareados | ΔE2000 mediana | ΔE2000 máx. | ΔL* mediana | ΔE > 6 |
|---|---|---|---|---|---|---|---|---|
${tabela.join("\n")}

Linhas da semente sem a mesma base no Pudding: ${semProduto().join(", ")}.

## Por Tom

${detalhes.join("\n")}`;
}

/** As Linhas coletadas que não têm a mesma base no Pudding (marcas brasileiras, outras versões). */
const semProduto = (): string[] => {
  const pareadas = new Set(PARES.map((p) => p.slug));
  return LINHAS_PARA_COLETAR.filter((l) => !pareadas.has(l.slug)).map((l) => `${l.marca} ${l.nome}`);
};

export const ARQUIVO_RELATORIO = join(PASTA_PADRAO, "conferencia", "pudding.md");

async function principal(): Promise<void> {
  const res = await fetch(URL_PUDDING);
  if (!res.ok) throw new Error(`The Pudding respondeu ${res.status}`);
  const pudding = tonsDoPudding(await res.text());
  const { linhas } = lerSemente(PASTA_PADRAO);
  const conferencias = PARES.flatMap((par) => {
    const linha = linhas.find((l) => l.slug === par.slug);
    return linha ? [conferir(linha, par, pudding)] : [];
  });
  mkdirSync(dirname(ARQUIVO_RELATORIO), { recursive: true });
  writeFileSync(ARQUIVO_RELATORIO, relatorio(conferencias));
  for (const c of conferencias) {
    const r = resumoDaConferencia(c);
    console.error(
      `${c.par.slug}: ${r.pareados}/${c.tonsNaSemente} pareados, ΔE2000 mediana ${fmt(r.medianaDeltaE)}, máx ${fmt(r.maximoDeltaE)}, ΔL* mediana ${fmt(r.medianaDeltaL)}`,
    );
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  principal().catch((erro: unknown) => {
    console.error(erro instanceof Error ? erro.message : erro);
    process.exitCode = 1;
  });
}
