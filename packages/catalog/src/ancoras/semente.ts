// A semente versionada da Biblioteca de âncoras (issue #12): um JSON por Linha em data/ancoras e um
// índice. Cada Tom carrega de onde veio (loja, URL, data, coleta automática ou manual) e a Cor de
// referência com origem e confiança (ADR 0004). Este módulo diz o formato, monta a Linha a partir da
// importação e confere a semente; a coleta fica em coletar.ts e a carga no banco em sql.ts.
import { ORIGENS_DA_COR as ORIGENS_DO_MOTOR, SUBTONS, type Subtom } from "@tone/engine";
import { foraDaOrdem, TOLERANCIA_L } from "../cor/coerencia.ts";
import type { LinhaParaCuradoria, TomParaCuradoria } from "../curadoria.ts";
import type { Plataforma } from "../tipos.ts";

/** Como o dado chegou: pelo importador ou à mão, de uma página pública anotada. */
export const COLETAS = ["automatica", "manual"] as const;
export type Coleta = (typeof COLETAS)[number];

/** As origens da coluna `tons.cor_origem`, menos `medicao` (nada foi medido no MVP, ADR 0004). */
export const ORIGENS_DA_COR = ORIGENS_DO_MOTOR.filter((origem) => origem !== "medicao");
export type OrigemDaCorNaSemente = (typeof ORIGENS_DA_COR)[number];

export interface CorDaSemente {
  hex: string;
  lab: { l: number; a: number; b: number };
  origem: OrigemDaCorNaSemente;
  /** 0..1, como a extração devolveu. */
  confianca: number;
  /** A imagem de onde a cor saiu; nula quando veio do catálogo. */
  swatchUrl: string | null;
  /** A imagem é só o swatch (e não a foto do produto); nulo quando veio do catálogo. */
  soSwatch: boolean | null;
}

export interface FonteDoTom {
  loja: string;
  /** A página do Tom na loja (com `?skuId=` na VTEX). */
  url: string;
  coleta: Coleta;
  /** ISO 8601. */
  coletadoEm: string;
}

/** Por que o Admin tone deve olhar o Tom antes de confiar nele. */
export const SUSPEITAS = ["sem_profundidade", "l_fora_da_ordem", "cor_repetida"] as const;
export type SuspeitaDaSemente = (typeof SUSPEITAS)[number];

export interface TomDaSemente {
  codigo: string;
  nome: string;
  ean: string | null;
  /** Ordem na Linha, do mais claro ao mais escuro pelo código (empates pela ordem do código). */
  posicao: number;
  profundidade: number | null;
  subtom: Subtom | null;
  cor: CorDaSemente;
  fonte: FonteDoTom;
  suspeitas: SuspeitaDaSemente[];
}

export interface FonteDaSemente {
  loja: string;
  url: string;
  plataforma: Plataforma | "manual";
  coleta: Coleta;
  coletadoEm: string;
}

export interface LinhaDaSemente {
  slug: string;
  marca: string;
  nome: string;
  /** Convenções e fontes que a Curadoria de cor precisa saber (Subtom pelo código [I], ordem). */
  notas: string[];
  fontes: FonteDaSemente[];
  tons: TomDaSemente[];
}

export interface EntradaDoIndice {
  slug: string;
  marca: string;
  nome: string;
  arquivo: string;
  tons: number;
  comEan: number;
  suspeitos: number;
  coleta: Coleta;
  lojas: string[];
  coletadoEm: string;
}

export interface IndiceDaSemente {
  /** Sobe quando o formato dos arquivos muda. */
  formato: 1;
  linhas: EntradaDoIndice[];
}

export const FORMATO = 1;
export const ARQUIVO_INDICE = "indice.json";

export const arredondar = (v: number, casas = 2): number => Math.round(v * 10 ** casas) / 10 ** casas;

/** Do mais claro ao mais escuro: pela Profundidade (sem ela, no fim) e, nos empates, pelo código (110C antes de 110W). */
const porProfundidade = (
  x: Pick<TomDaSemente, "profundidade" | "codigo">,
  y: Pick<TomDaSemente, "profundidade" | "codigo">,
) =>
  (x.profundidade ?? Number.POSITIVE_INFINITY) - (y.profundidade ?? Number.POSITIVE_INFINITY) ||
  x.codigo.localeCompare(y.codigo, "pt-BR", { numeric: true });

function corDaSemente(tom: TomParaCuradoria): CorDaSemente | null {
  if (!tom.cor) return null;
  const { lab, hex, origem, confianca, swatchUrl, soSwatch } = tom.cor;
  return {
    hex,
    lab: { l: arredondar(lab.l), a: arredondar(lab.a), b: arredondar(lab.b) },
    origem,
    confianca,
    swatchUrl,
    soSwatch,
  };
}

export interface TomSemCor {
  codigo: string;
  url: string;
}

/**
 * A Linha da semente a partir da Linha preparada para a Curadoria de cor. Tons sem cor ficam de fora
 * e voltam em `semCor`, para a coleta manual: a semente não guarda Tom sem origem.
 */
export function linhaDaSemente(
  alvo: Pick<LinhaDaSemente, "slug" | "marca" | "nome" | "notas" | "fontes">,
  linha: LinhaParaCuradoria,
  lojaDoTom: (url: string) => string,
  coletadoEm: string,
): { linha: LinhaDaSemente; semCor: TomSemCor[] } {
  const semCor: TomSemCor[] = [];
  const tons: TomDaSemente[] = [];
  for (const tom of linha.tons) {
    const url = tom.variantes[0]?.url ?? linha.url;
    const cor = corDaSemente(tom);
    if (!cor) {
      semCor.push({ codigo: tom.codigo, url });
      continue;
    }
    tons.push({
      codigo: tom.codigo,
      nome: tom.nome,
      ean: tom.ean,
      posicao: 0,
      profundidade: tom.profundidade,
      subtom: tom.subtom,
      cor,
      fonte: { loja: lojaDoTom(url), url, coleta: "automatica", coletadoEm },
      // A conferência de L* é refeita em `reordenar`, com a Linha inteira.
      suspeitas: tom.profundidade === null ? ["sem_profundidade"] : [],
    });
  }
  return { linha: reordenar({ ...alvo, tons }), semCor };
}

/** Posição pela Profundidade e suspeitas refeitas na Linha inteira (depois de juntar ou editar Tons). */
export function reordenar(linha: LinhaDaSemente): LinhaDaSemente {
  const tons = [...linha.tons].sort(porProfundidade).map((t, posicao) => ({
    ...t,
    posicao,
    suspeitas: t.profundidade === null ? (["sem_profundidade"] as SuspeitaDaSemente[]) : [],
  }));
  const fora = tonsForaDaOrdem({ ...linha, tons });
  const repetidas = coresRepetidas(tons);
  for (const t of tons) {
    if (fora.has(t.codigo)) t.suspeitas.push("l_fora_da_ordem");
    if (repetidas.has(t.codigo)) t.suspeitas.push("cor_repetida");
  }
  return { ...linha, tons };
}

/**
 * Tons com a mesma cor (hex) ou a mesma imagem de outro Tom da Linha: a loja às vezes repete a foto
 * de um Tom em outro, e duas fotos diferentes quase nunca dão o mesmo hex.
 */
export function coresRepetidas(tons: Pick<TomDaSemente, "codigo" | "cor">[]): Set<string> {
  const repetidos = new Set<string>();
  const porChave = new Map<string, string>();
  for (const t of tons) {
    for (const chave of [`hex:${t.cor.hex}`, t.cor.swatchUrl ? `img:${t.cor.swatchUrl.replace(/[?#].*$/, "")}` : ""]) {
      if (!chave) continue;
      const outro = porChave.get(chave);
      if (outro && outro !== t.codigo) {
        repetidos.add(outro);
        repetidos.add(t.codigo);
      } else porChave.set(chave, t.codigo);
    }
  }
  return repetidos;
}

export function entradaDoIndice(linha: LinhaDaSemente): EntradaDoIndice {
  const datas = linha.fontes.map((f) => f.coletadoEm).sort();
  return {
    slug: linha.slug,
    marca: linha.marca,
    nome: linha.nome,
    arquivo: `${linha.slug}.json`,
    tons: linha.tons.length,
    comEan: linha.tons.filter((t) => t.ean !== null).length,
    suspeitos: linha.tons.filter((t) => t.suspeitas.length > 0).length,
    coleta: linha.tons.some((t) => t.fonte.coleta === "manual") ? "manual" : "automatica",
    lojas: [...new Set(linha.fontes.map((f) => f.loja))],
    coletadoEm: datas[datas.length - 1] ?? "",
  };
}

export const indiceDe = (linhas: LinhaDaSemente[]): IndiceDaSemente => ({
  formato: FORMATO,
  linhas: linhas.map(entradaDoIndice),
});

// ── Conferência ────────────────────────────────────────────────────────────

export const HEX = /^#[0-9a-f]{6}$/;
const EAN = /^\d{8,14}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const um = (valores: readonly string[]) => (v: unknown) => typeof v === "string" && valores.includes(v);
const ehSubtom = um(SUBTONS);
const ehOrigem = um(ORIGENS_DA_COR);
const ehColeta = um(COLETAS);
const ehSuspeita = um(SUSPEITAS);

const ehData = (s: unknown): boolean => typeof s === "string" && !Number.isNaN(Date.parse(s));
const ehUrl = (s: unknown): boolean => typeof s === "string" && /^https:\/\/\S+$/.test(s);
const entre = (v: unknown, min: number, max: number): boolean =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

function problemasDoTom(t: TomDaSemente, i: number): string[] {
  const p: string[] = [];
  const onde = `Tom ${t.codigo ?? i}`;
  if (typeof t.codigo !== "string" || !t.codigo.trim()) p.push(`${onde}: sem código`);
  if (typeof t.nome !== "string" || !t.nome.trim()) p.push(`${onde}: sem nome`);
  if (t.ean !== null && !EAN.test(t.ean)) p.push(`${onde}: EAN inválido (${t.ean})`);
  if (t.posicao !== i) p.push(`${onde}: posição ${t.posicao}, esperada ${i}`);
  if (t.profundidade !== null && !entre(t.profundidade, 0, 1)) p.push(`${onde}: Profundidade fora de 0–1`);
  if (t.subtom !== null && !ehSubtom(t.subtom)) p.push(`${onde}: Subtom inválido (${t.subtom})`);
  if (t.profundidade === null && !t.suspeitas?.includes("sem_profundidade"))
    p.push(`${onde}: sem Profundidade e sem a suspeita sem_profundidade`);
  for (const s of t.suspeitas ?? []) if (!ehSuspeita(s)) p.push(`${onde}: suspeita desconhecida (${s})`);

  const { cor, fonte } = t;
  if (!cor) p.push(`${onde}: sem Cor de referência`);
  else {
    if (!ehOrigem(cor.origem)) p.push(`${onde}: cor sem origem válida (${cor.origem})`);
    if (!HEX.test(cor.hex)) p.push(`${onde}: hex inválido (${cor.hex})`);
    if (!entre(cor.lab?.l, 0, 100) || !entre(cor.lab?.a, -128, 128) || !entre(cor.lab?.b, -128, 128))
      p.push(`${onde}: Lab inválido`);
    if (!entre(cor.confianca, 0, 1)) p.push(`${onde}: confiança fora de 0–1`);
    if (cor.origem === "swatch" && !ehUrl(cor.swatchUrl)) p.push(`${onde}: cor de swatch sem URL da imagem`);
  }
  if (!fonte) p.push(`${onde}: sem fonte`);
  else {
    if (!fonte.loja?.trim()) p.push(`${onde}: fonte sem loja`);
    if (!ehUrl(fonte.url)) p.push(`${onde}: fonte sem URL`);
    if (!ehColeta(fonte.coleta)) p.push(`${onde}: coleta inválida (${fonte.coleta})`);
    if (!ehData(fonte.coletadoEm)) p.push(`${onde}: sem data de coleta`);
  }
  return p;
}

/** Tons cujo L* não acompanha a Profundidade (conferência de RF-903, mesma tolerância da Curadoria). */
export function tonsForaDaOrdem(linha: LinhaDaSemente, tolerancia = TOLERANCIA_L): Set<string> {
  const conferiveis = linha.tons.flatMap(({ codigo, profundidade, cor }) =>
    profundidade !== null && cor ? [{ codigo, profundidade, l: cor.lab.l }] : [],
  );
  return foraDaOrdem(conferiveis, tolerancia);
}

/** O que está errado numa Linha da semente; vazio quando está tudo certo. */
export function problemasDaLinha(linha: LinhaDaSemente): string[] {
  const p: string[] = [];
  if (!SLUG.test(linha.slug ?? "")) p.push(`slug inválido (${linha.slug})`);
  if (!linha.marca?.trim()) p.push("sem marca");
  if (!linha.nome?.trim()) p.push("sem nome");
  if (!Array.isArray(linha.notas)) p.push("sem notas (lista, pode ser vazia)");
  if (!Array.isArray(linha.fontes) || linha.fontes.length === 0) p.push("sem fontes");
  for (const f of linha.fontes ?? []) {
    if (!ehUrl(f.url) || !f.loja?.trim() || !ehColeta(f.coleta) || !ehData(f.coletadoEm))
      p.push(`fonte incompleta (${f.url})`);
  }
  if (!Array.isArray(linha.tons) || linha.tons.length < 2) p.push("menos de dois Tons");
  const tons = linha.tons ?? [];
  tons.forEach((t, i) => {
    p.push(...problemasDoTom(t, i));
  });
  tons.slice(1).forEach((t, i) => {
    const antes = tons[i];
    if (antes && porProfundidade(antes, t) > 0) p.push(`Tom ${t.codigo}: fora da ordem de Profundidade`);
  });
  const codigos = tons.map((t) => t.codigo);
  for (const c of new Set(codigos.filter((c, i) => codigos.indexOf(c) !== i))) p.push(`código repetido (${c})`);
  // Toda Linha fora da ordem precisa estar marcada: a conferência refeita aqui bate com a gravada.
  const fora = tonsForaDaOrdem(linha);
  for (const t of tons) {
    const marcado = t.suspeitas?.includes("l_fora_da_ordem") ?? false;
    if (fora.has(t.codigo) !== marcado)
      p.push(`Tom ${t.codigo}: l_fora_da_ordem ${marcado ? "marcado sem estar" : "fora da ordem sem estar marcado"}`);
  }
  const repetidas = coresRepetidas(tons.filter((t) => t.cor));
  for (const t of tons) {
    if (repetidas.has(t.codigo) !== (t.suspeitas?.includes("cor_repetida") ?? false))
      p.push(`Tom ${t.codigo}: cor_repetida não bate com a conferência`);
  }
  return p;
}

/** Problemas da semente inteira: cada Linha, o índice batendo com os arquivos, arquivo sobrando. */
export function problemasDaSemente({
  indice,
  linhas,
  foraDoIndice,
}: {
  indice: IndiceDaSemente;
  linhas: LinhaDaSemente[];
  foraDoIndice: string[];
}): string[] {
  const p: string[] = [];
  if (indice.formato !== FORMATO) p.push(`índice: formato ${indice.formato}, esperado ${FORMATO}`);
  for (const linha of linhas) for (const problema of problemasDaLinha(linha)) p.push(`${linha.slug}: ${problema}`);
  if (JSON.stringify(indice) !== JSON.stringify(indiceDe(linhas)))
    p.push("índice desatualizado: rode `pnpm ancoras:indice`");
  for (const arquivo of foraDoIndice) p.push(`${arquivo}: fora do índice`);
  return p;
}
