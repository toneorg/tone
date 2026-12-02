// Normalização do código de Tom: (Profundidade 0–1 dentro da Linha, Subtom).
// Convenções por marca em docs/pesquisa/dados-de-cor.md; [I] = inferido, a conferir na Curadoria de cor.
// Mapa de Subtom proposto: F/R/C → frio; N → neutro; Q/A/W/V → quente; oliva só por curadoria.
// Cada marca lê só as suas letras; o leitor genérico não lê F (ver LETRAS_GENERICAS).
import type { Subtom } from "@tone/engine";
import { semAcento } from "./texto.ts";

/** O que o código diz de um Tom: uma chave que ordena por profundidade e, às vezes, o Subtom. */
export interface CodigoLido {
  /** Maior = mais escuro. Nula quando o código não diz a profundidade. */
  chave: number | null;
  subtom: Subtom | null;
}

export type LeitorDeCodigo = (codigo: string) => CodigoLido;

type LetrasDeSubtom = Readonly<Record<string, Subtom>>;

/**
 * Letras sem dono: o mapa proposto (docs/pesquisa/dados-de-cor.md) sem o F, que é "frio" na Vult e
 * faixa "Fair" na Océane e na Bruna Tavares. Uma marca desconhecida com F fica sem Subtom.
 */
const LETRAS_GENERICAS: LetrasDeSubtom = {
  R: "frio",
  C: "frio",
  N: "neutro",
  Q: "quente",
  A: "quente",
  W: "quente",
  V: "quente",
};

const NADA: CodigoLido = { chave: null, subtom: null };
const numero = (s: string | undefined): number | null => (s === undefined ? null : Number(s));

/**
 * Um leitor pelo padrão da marca: o grupo 1 é o número, o grupo 2 a letra, lida pelo mapa da marca.
 * Sem casar o padrão, usa o leitor `senao`.
 */
const porPadrao =
  (padrao: RegExp, letras: LetrasDeSubtom, senao: LeitorDeCodigo = () => NADA): LeitorDeCodigo =>
  (codigo) => {
    const m = padrao.exec(codigo);
    if (!m?.[1]) return senao(codigo);
    return { chave: Number(m[1].replace(",", ".")), subtom: letras[m[2]?.toUpperCase() ?? ""] ?? null };
  };

/**
 * Primeiro número do código e, se colada nele, a letra do Subtom ("130N", "MM04A", "Cor 07"). O
 * número vai inteiro: "24Ww" não vira 2.
 */
export const leitorGenerico: LeitorDeCodigo = porPadrao(
  /(?<!\d|\d[.,])(\d+(?:[.,]\d+)?)(?!\d|[.,]\d)\s*([A-Za-z])?(?![A-Za-z])/,
  LETRAS_GENERICAS,
);

/** Só a profundidade: o primeiro número ("D1-Claro", "05", "01 - Magnólia", "Cor 12", Océane "210L"). */
const soNumero: LeitorDeCodigo = (codigo) => ({ chave: numero(/\d+/.exec(codigo)?.[0]), subtom: null });

/** Vult: 110F, 225N, 270Q (F frio, N neutro, Q quente [I]); na Época também "V180", só profundidade. */
const vult = porPadrao(/(\d{2,3})\s*([FNQ])?\b/i, { F: "frio", N: "neutro", Q: "quente" });

/** Mari Maria: MM01N… (N neutro, R rosado → frio, A amarelado e V quente-avermelhado → quente; O indefinido [I]). */
const mariMaria = porPadrao(
  /MM\s*(\d+)\s*([NRAVO])?/i,
  { N: "neutro", R: "frio", A: "quente", V: "quente" },
  leitorGenerico,
);

/**
 * Faixas de profundidade por letra, da mais clara à mais escura: Fair, Light, Medium, Tan, Deep [I].
 * Na Océane (110F, 210L, 300M, 420T, 500D) o número já ordena e a letra confirma; na Bruna Tavares
 * (F30, L10) a letra vem antes e manda. Nas duas a letra é faixa, não Subtom.
 */
const FAIXAS = ["F", "L", "M", "T", "D"];

const brunaTavares: LeitorDeCodigo = (codigo) => {
  const m = /\b([FLMTD])\s*(\d+)\b/i.exec(codigo);
  if (!m?.[1]) return soNumero(codigo);
  return { chave: FAIXAS.indexOf(m[1].toUpperCase()) * 1000 + Number(m[2]), subtom: null };
};

/**
 * MAC: NC15, NW20, N4.5, C3.5. NC (dourado) → quente, NW (rosado) → frio, N → neutro [I]; C fica para a
 * Curadoria de cor (a MAC o descreve ora como frio, ora como oliva). N e C de um dígito (N4, C3.5) estão
 * noutra escala que NC e NW (NC5…NC65): sem Profundidade pelo código.
 */
const MAC_SUBTOM: LetrasDeSubtom = { NC: "quente", NW: "frio", N: "neutro" };
const mac: LeitorDeCodigo = (codigo) => {
  const m = /\b(NC|NW|N|C)\s*(\d+(?:[.,]\d+)?)/i.exec(codigo);
  if (!m?.[1] || !m[2]) return NADA;
  const prefixo = m[1].toUpperCase();
  const numero = Number(m[2].replace(",", "."));
  const outraEscala = (prefixo === "N" || prefixo === "C") && numero < 10;
  return { chave: outraEscala ? null : numero, subtom: MAC_SUBTOM[prefixo] ?? null };
};

/** Dior: "2 Warm Peach", "0 Neutral", "2 Cool Rosy" (Neutral → neutro, Cool → frio, Warm → quente, Olive → oliva). */
const PALAVRAS_DIOR: ReadonlyArray<[RegExp, Subtom]> = [
  [/olive/, "oliva"],
  [/warm/, "quente"],
  [/cool/, "frio"],
  [/neutral/, "neutro"],
];
const dior: LeitorDeCodigo = (codigo) => {
  const m = /(\d+(?:[.,]\d+)?)\s*([A-Za-z]+)?(?:\s+([A-Za-z]+))?/.exec(codigo);
  if (!m?.[1]) return NADA;
  const palavras = `${m[2] ?? ""} ${m[3] ?? ""}`.toLowerCase();
  const subtom = PALAVRAS_DIOR.find(([palavra]) => palavra.test(palavras))?.[1] ?? null;
  return { chave: Number(m[1].replace(",", ".")), subtom };
};

/** Tirtir: 17C, 21N, 23W (C frio, N neutro, W quente); a letra repetida ("24Ww") é a mesma. */
const tirtir = porPadrao(/(\d{2})\s*([CNW])/i, { C: "frio", N: "neutro", W: "quente" });

/** Fran by Franciny Ehlke: C-01…C-04, M-01…, E-01… (claro, médio, escuro [I]); só profundidade. */
const FAIXAS_FRAN = ["C", "M", "E"];
const fran: LeitorDeCodigo = (codigo) => {
  const m = /\b([CME])\s*-?\s*(\d+)\b/i.exec(codigo);
  if (!m?.[1] || !m[2]) return NADA;
  return { chave: FAIXAS_FRAN.indexOf(m[1].toUpperCase()) * 100 + Number(m[2]), subtom: null };
};

/** Leitor por marca, pelo nome normalizado. Sem marca conhecida, o genérico. */
export const LEITORES: ReadonlyArray<[RegExp, LeitorDeCodigo]> = [
  [/\bvult\b/, vult],
  [/\bmari ?maria\b/, mariMaria],
  [/\bbruna tavares\b|\bbt skin\b/, brunaTavares],
  [/\bdailus\b/, soNumero],
  [/\beudora\b|\bniina\b/, soNumero],
  [/\bboca ?rosa\b/, soNumero],
  [/\boceane\b/, soNumero],
  [/\bvizzela\b/, soNumero],
  [/\bm\.?a\.?c\b/, mac],
  [/\bdior\b/, dior],
  [/\btirtir\b/, tirtir],
  [/\bfran\b|\bfranciny\b/, fran],
];

/** O leitor da marca da Linha (pela marca ou, sem ela, pelo nome da Linha). */
export function leitorDaMarca(marca: string | null, nomeDaLinha = ""): LeitorDeCodigo {
  const texto = semAcento(`${marca ?? ""} ${nomeDaLinha}`);
  return LEITORES.find(([padrao]) => padrao.test(texto))?.[1] ?? leitorGenerico;
}

/** O que a normalização acrescenta a um Tom. */
export interface CodigoNormalizado {
  /** 0 = o mais claro da Linha, 1 = o mais escuro; Tons de mesma chave têm a mesma. Nula sem chave. */
  profundidade: number | null;
  subtom: Subtom | null;
}

/** Profundidade de cada Tom como posição da sua chave entre as chaves distintas da Linha. */
export function normalizarCodigos<T extends { codigo: string }>(
  tons: T[],
  leitor: LeitorDeCodigo,
): (T & CodigoNormalizado)[] {
  const lidos = tons.map((tom) => ({ tom, ...leitor(tom.codigo) }));
  const chaves = [...new Set(lidos.flatMap((l) => (l.chave === null ? [] : [l.chave])))].sort((x, y) => x - y);
  const posicao = new Map(chaves.map((c, i) => [c, chaves.length > 1 ? i / (chaves.length - 1) : 0]));
  return lidos.map(({ tom, chave, subtom }) => ({
    ...tom,
    profundidade: chave === null ? null : Math.round((posicao.get(chave) ?? 0) * 1000) / 1000,
    subtom,
  }));
}

/** Chave para juntar o mesmo Tom entre fontes: o código sem espaço e em maiúsculas ("NC 15" = "nc15"). */
export const chavePorTexto = (codigo: string): string => codigo.replace(/\s+/g, "").toUpperCase();

/** Chave só pelo número do código, sem zeros à esquerda: "MM01N" e "01" são o mesmo Tom. */
export const chavePorNumero = (codigo: string): string => /\d+/.exec(codigo)?.[0]?.replace(/^0+(?=\d)/, "") ?? "";
